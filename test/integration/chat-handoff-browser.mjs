import { dismissOnboarding } from './onboarding.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const [installPrefix, playwrightPrefix, chromiumPath, mode = 'complete'] = process.argv.slice(2);
assert(installPrefix, 'Pass the directory of the standalone DSH npm installation');
const repo=process.env.POWERPACK_TEST_BUNDLE ?? fileURLToPath(new URL('../../',import.meta.url)), cli=resolve(installPrefix);
const base=(await import('node:os')).tmpdir();
const req=createRequire(join(cli,'package.json'));
const host=async mod=>import(pathToFileURL(req.resolve(mod)).href);
const from=await host('@deepseek-ai/dsh/profile-boot'), {loadLayeredEnv}=await host('@deepseek-ai/dsh-app-boot'), {LlmAdapter}=await host('@deepseek-ai/dsh-llm');
const version=JSON.parse(await readFile(join(cli,'node_modules/@deepseek-ai/dsh/package.json'),'utf8')).version;
const home=await mkdtemp(join(base,'dsh-powerpack-r5-'));
process.env.DSH_HOME=join(home,'dsh');
process.env.DSH_TELEMETRY_DISABLED='1';
const profile='r4-fixture', profilePath=join(process.env.DSH_HOME,'profiles',profile), pack='@local/dsh-powerpack';
from.initializeProfileFromDefault(profile,'web');
const manifestPath=join(profilePath,'package.json'), manifest=JSON.parse(await readFile(manifestPath,'utf8')), link=join(profilePath,'node_modules',pack);
await mkdir(dirname(link),{recursive:true});await symlink(repo,link,'junction');
manifest.dsh.profile.bundles.push(pack);manifest.dependencies[pack]='link:'+repo;
await writeFile(manifestPath,JSON.stringify(manifest,null,2));
const overlay=join(home,'overlay.patch.yml');
await writeFile(overlay,'- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n');
const {ctx:root}=await from.runProfile({environment:loadLayeredEnv(profile),profile,patchFiles:[overlay],args:['--host','127.0.0.1','--port','0','--no-open']});
const provider='r4-local-fixture', model='fixture';
class Fixture extends LlmAdapter {
 async listModels(){return [{provider,id:model,name:'Fixture'}]}
 async *stream(){
  yield {type:'block-start',index:0,blockType:'text'};
  yield {type:'text-delta',index:0,text:'Understood.'};
  yield {type:'block-end',index:0,block:{type:'text',text:'Understood.'}};
  yield {type:'finish',reason:{kind:'stop'}};
 }
}
const until=async(fn,label)=>{const deadline=Date.now()+10000;while(!await fn()){if(Date.now()>deadline)throw Error(label);await sleep(35);}};
root.llm.registerAdapter([provider],new Fixture());
await root.agentDefaultModel.saveSelection({provider,model});
const cwd=join(home,'project');await mkdir(cwd);const workspace=await root.workspaceRegistry.create(cwd);
const native=root.get('sessionController'), id=randomUUID();
await native.create({sessionId:id,workspaceId:workspace.id,agentPreset:'pp-chat'});
await native.rename({sessionId:id,title:'R2 handoff acceptance'});
const source=root.agents.get(id);
const {createUserMessage}=await host('@deepseek-ai/dsh-llm');
assert.ok(['complete', 'partial'].includes(mode));
const partial = mode === 'partial';
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMwaj/1HwAE9QKDQZwlIAAAAABJRU5ErkJggg==';
const image = partial && await root.get('attachments').saveImage({
 data: Buffer.from(png, 'base64'), mediaType: 'image/png', name: 'handoff-private-fixture.png',
});
const first = [{ type: 'text', text: 'Draft a brief release note.' }, ...(image ? [{ type: 'image', attachment: image }] : [])];
const restriction = 'Important: do not deploy anything.';
const turns = [first,
 [{ type: 'text', text: partial ? 'Long log opens here.\\n' + '測😀'.repeat(2200) + '\\n' + restriction : restriction }],
 [{ type: 'text', text: 'Proceed with the proposal.' }],
];
for(const [i,content] of turns.entries()){
 source.followup(createUserMessage({content,source:{kind:'user',rpcId:randomUUID()}}));
 await until(()=>source.session.ownEvents().filter(e=>e.type==='assistant/message').length>=i+1&&source.status!=='running','source fixture did not settle');
}
const url0='http://127.0.0.1:'+root.webServer.port+'/';
const urls=[]; if(!root.connection.authenticatedUrl)root.emit(root.webServer,'webserver/entry-url',url0,urls);
const url=root.connection.authenticatedUrl?.(url0)??urls.find(x=>x.open)?.url??url0;
const {chromium}=createRequire(join(resolve(playwrightPrefix),'package.json'))('playwright-core');
const browser=await chromium.launch({executablePath:chromiumPath});
try{
 const page=await browser.newPage({locale:'en-US'});
 page.setDefaultTimeout(process.platform === 'win32' ? 30000 : 9500);
 await page.goto(url, { timeout: 90000 });
 await page.locator('.pp-mode-dock').waitFor({ timeout: 60000 });
 const project=page.getByRole('treeitem',{name:/^project$/}).first();
 const row=page.locator('[data-row-key="session:'+id+'"]');
 for(let i=0;i<4;i++){
  await dismissOnboarding(page);
  try {
   if(await project.getAttribute('aria-expanded',{timeout:6000})==='false')await project.click({timeout:6000});
   await row.click({timeout:6000});
   break;
  } catch(error) {
   if(i===3||!await dismissOnboarding(page))throw error;
  }
 }
 await page.getByRole('button',{name:'Continue in Work',exact:true}).click();
 const composer=page.locator('[data-composer-card] [contenteditable="true"]');
 await until(async()=> (await composer.innerText()).includes('Important: do not deploy anything.'),'middle user instruction missing from real draft');
 const actual=await composer.innerText();
 const attachmentToast = page.locator('.pp-handoff-toast');
 const notice = 'Images and attachments weren’t transferred.';
 if (partial) {
   await until(async () => (await attachmentToast.textContent()) === notice, 'missing attachment handoff toast');
   assert.equal(await attachmentToast.getAttribute('role'), 'status');
 } else {
   assert.equal(await attachmentToast.textContent(), '');
 }
 assert(actual.indexOf('do not deploy')<actual.indexOf('Proceed with'));
 if (partial) {
   // The Han fixture selects the localized draft, including both omission reasons.
   assert.match(actual, /^⚠️ 注意：.*图片\/附件.*超长内容/);
   assert.match(actual, /此处原有图片或附件未带入[\s\S]*Long log opens here[\s\S]*此处省略超长内容/);
   assert.ok(Buffer.byteLength(actual) <= 8192);
   assert.doesNotMatch(actual, /handoff-private-fixture|iVBORw0K/);
 }

 const workId=await page.locator('[data-conversation-content]:visible').getAttribute('data-conversation-session');
 assert.notEqual(workId,id);
 assert(!root.agents.get(workId).session.ownEvents().some(x=>x.type==='user/message'));
 console.log('PASS real DSH ' + version + ': correct and unsent ' + mode + ' handoff draft.');
 const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('powerpack.chatHandoffs.v2')));
 assert.ok(saved?.rows?.some(row => row.sessionId === workId && row.receiptId), 'missing owner-scoped recovery reference');
 assert.doesNotMatch(JSON.stringify(saved), /Important: do not deploy|handoff-private-fixture|iVBORw0K/);
 await page.reload();
 const work=page.locator('[data-row-key="session:'+workId+'"]');
 if(await project.getAttribute('aria-expanded')==='false')await project.click();
 await work.click();
 await page.getByRole('button',{name:'Handoff preview',exact:true}).click();
 await page.getByRole('button',{name:'Restore preview',exact:true}).click();
 await page.locator('pre').filter({hasText:'Important: do not deploy anything.'}).waitFor();
 assert.equal(await attachmentToast.textContent(), '', 'restoring the preview does not re-show the toast');
 assert(!root.agents.get(workId).session.ownEvents().some(x=>x.type==='user/message'));
 console.log('PASS real DSH ' + version + ': same-tab refresh restores ' + mode + ' preview on explicit click, never sends.');
} finally {
 await browser.close();
 try { await root.fiber.dispose(); }
 finally { await rm(home,{recursive:true,force:true}); }
}
