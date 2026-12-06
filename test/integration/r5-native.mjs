import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const [installPrefix, playwrightPrefix, chromiumPath] = process.argv.slice(2);
assert(installPrefix, 'Pass the directory of the standalone DSH npm installation');
const repo=process.env.POWERPACK_TEST_BUNDLE ?? fileURLToPath(new URL('../../',import.meta.url)), cli=resolve(installPrefix);
const base=(await import('node:os')).tmpdir();
const req=createRequire(join(cli,'package.json'));
const host=async mod=>import(pathToFileURL(req.resolve(mod)).href);
const from=await host('@deepseek-ai/dsh/profile-boot'), {loadLayeredEnv}=await host('@deepseek-ai/dsh-app-boot'), {LlmAdapter}=await host('@deepseek-ai/dsh-llm');
const version=JSON.parse(await readFile(join(cli,'node_modules/@deepseek-ai/dsh/package.json'),'utf8')).version;
const tag=version.startsWith('0.2.0')?'rc2':'rc5';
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
const texts=[], gates=new Map();
const fixtureMarkers = /SIDE-A|SIDE-B|HOLD-DOT|SECOND-DOT|THIRD-DOT|RC5-A|RC5-B|BROWSER-STOP-(?:OLD|NEXT)/;
const workerEntered=Promise.withResolvers(), releaseWorker=Promise.withResolvers();
let dotId,workerId;
function* tool(name,args){
 const id=randomUUID(),body=JSON.stringify(args);
 yield {type:'block-start',index:0,blockType:'tool-call'};
 yield {type:'tool-call-delta',index:0,id,name,argumentsDelta:body};
 yield {type:'block-end',index:0,block:{type:'tool-call',id,name,arguments:body}};
 yield {type:'finish',reason:{kind:'tool-calls'}};
}
class Fixture extends LlmAdapter {
 async listModels(){ return [{provider,id:model,name:'Local synthetic fixture'},{provider,id:'second',name:'Second fixture'}]; }
 async *stream({messages,signal}) {
  const us=messages.filter(m=>m.role==='user').flatMap(x=>x.content).filter(b=>b.type==='text').map(b=>b.text);
  const scenario=us.findLast(t=>/^(START-WORKER|WORKER-HOLD|MODIFY-WORKER)$/.test(t));
  const ownResults=messages.slice(messages.findLastIndex(m=>m.role==='user'&&m.content.some(b=>b.type==='text'&&b.text===scenario))+1).filter(m=>m.role==='tool');
  if(scenario==='START-WORKER'&&!ownResults.length){
   yield* tool('subagent_scout',{description:'[pp-task:scout] Controlled background fixture',prompt:'WORKER-HOLD',...(tag==='rc2'&&{run_in_background:true})});return;
  }
  if(scenario==='WORKER-HOLD'){
   workerEntered.resolve();
   await releaseWorker.promise;
  }

  const last=us.findLast(t=>fixtureMarkers.test(t))??us.at(-1)??'';
  texts.push(last);
  const match=last.match(fixtureMarkers)?.[0]??'LOCAL';
  const answer=scenario==='START-WORKER'?'Worker received':scenario==='MODIFY-WORKER'?'Change received while worker runs':scenario==='WORKER-HOLD'?'Synthetic result from worker':'Fixture reply for '+match;
  if(match==='HOLD-DOT') {
   yield {type:'block-start',index:1,blockType:'reasoning'};
   yield {type:'reasoning-delta',index:1,text:'fixture trace not intended for Assistant display'};
   yield {type:'block-end',index:1,block:{type:'reasoning',text:'fixture trace not intended for Assistant display'}};
   if(gates.has('DOT-FIRST-TEXT')) await Promise.race([gates.get('DOT-FIRST-TEXT').promise,sleep(9000,undefined,{signal})]);
  }
  yield {type:'block-start',index:0,blockType:'text'};
  yield {type:'text-delta',index:0,text:answer};
  if(gates.has(match)) await Promise.race([gates.get(match).promise,sleep(12000,undefined,{signal})]);
  yield {type:'block-end',index:0,block:{type:'text',text:answer}};
  yield {type:'usage',usage:{inputTokens:1100,outputTokens:200,totalTokens:1300,cacheReadTokens:550}};
  yield {type:'finish',reason:{kind:'stop'}};
 }
}
const gate=name=>{const p=Promise.withResolvers();gates.set(name,p);return p.resolve};
const adapter=root.llm.registerAdapter([provider],new Fixture());
await root.agentDefaultModel.saveSelection({provider,model});
const cwd=join(home,'project');await mkdir(cwd);const workspace=await root.workspaceRegistry.create(cwd);
const create=async(title)=>{
 const preset='pp-build', result=await root.agents.create({sessionId:randomUUID(), meta:{cwd,workspaceId:workspace.id,title,agentPreset:preset},agentOptions:{provider,model},setup:ctx=>root.agentPresets.mount(ctx,preset).then(()=>undefined)});
 // Persist a harmless completed synthetic turn so the host lists both sessions.
 const a=result.agent; a.session.append('turn/start',{turn:0});a.session.append('turn/end',{turn:0,reason:{kind:'completed'}});
 return result;
};
const A=await create('验收 A'),B=await create('验收 B');
const foreignCwd=join(home,'different-project');await mkdir(foreignCwd);
const foreignWorkspace=await root.workspaceRegistry.create(foreignCwd);
const foreign=await root.agents.create({
 sessionId:randomUUID(),meta:{cwd:foreignCwd,workspaceId:foreignWorkspace.id,agentPreset:'pp-build'},
 agentOptions:{provider,model},setup:ctx=>root.agentPresets.mount(ctx,'pp-build').then(()=>undefined),
});

const nativeOwner=root.connection.createPeer?.({principal:{kind:'owner'}});
const peer=nativeOwner??root.connection.operator;
if(!nativeOwner){
 await root.get('settings').mutate('powerpack',[{op:'set',path:['features','allowLegacyLocalSideChat'],value:true}]);
}
const gateway=root.get('typertGateway');
let abort=AbortSignal.timeout(75000);
const rpc=(method,request,p=peer)=>gateway.dispatchRpc('powerpack/'+method,{args:request===undefined?{}:{request}},abort,p);
const call=async(method,request)=>{const x=await rpc(method,request);assert(x.ok,JSON.stringify(x.error));return x.value};
const dot=await call('dotSession',{workspaceId:workspace.id});dotId=dot.dotSessionId;
assert.deepEqual(await call('dotSession',{action:'handoff',sessionId:foreign.agent.session.id}),
 {accepted:false,reason:'workspace-mismatch'});
assert.deepEqual(await call('dotSession',{action:'handoff',sessionId:A.agent.session.id}),
 {accepted:true,dotSessionId:dotId});
assert.equal((await call('dotSession',{})).cwd,cwd);
console.log('PASS native handoff: canonical workspace mismatch blocked; same workspace accepts the same Dot');

if (playwrightPrefix) {
 const { chromium } = createRequire(join(resolve(playwrightPrefix), 'package.json'))('playwright-core');
 const baseUrl = `http://127.0.0.1:${root.webServer.port}`;
 const urls = [];
 if (!root.connection.authenticatedUrl) root.emit(root.webServer, 'webserver/entry-url', baseUrl, urls);
 const url = new URL(root.connection.authenticatedUrl?.(baseUrl) ?? urls.find(item => item.open)?.url ?? baseUrl);
 const browser = await chromium.launch({ executablePath: chromiumPath });
 const holdModel = gate('HOLD-DOT');
 const showFirstText = gate('DOT-FIRST-TEXT');
 const holdSide = gate('SIDE-B');
 const endOldTurn = gate('BROWSER-STOP-OLD'), endNextTurn = gate('BROWSER-STOP-NEXT');
 const allowDotStop = Promise.withResolvers(), staleDotStop = Promise.withResolvers();
 const allowAskAck = Promise.withResolvers();
 const allowFirstSend = Promise.withResolvers();
 const firstSend = Promise.withResolvers();
 const askAccepted = Promise.withResolvers();
 const firstRead = Promise.withResolvers();
 const stops = [], sends = [], lookups = [], pageErrors = [];
 const dotStops = [];
 let webStatus, targetId;
 function rpcCall(request) {
  const path = new URL(request.url()).pathname;
  if (request.method() !== 'POST' || !path.startsWith('/api')) return {};
  const body = request.postDataJSON() ?? {};
  return { method: body.method ?? path.slice('/api/'.length), fields: (body.payload ?? body)?.args?.request };
 }
 let page;
 const within = (promise, label) => Promise.race([promise, sleep(15000, undefined, { ref: false }).then(() => {
  throw new Error('Timed out: ' + label);
 })]);
 const until = async (fn, label) => {
  const timeout = AbortSignal.timeout(14000);
  while (!await fn()) {
   if (timeout.aborted) throw new Error('Timed out: ' + label);
   await sleep(40);
  }
 };
 try {
  const nativeSessions = root.get('sessionController');
  targetId = randomUUID();
  await nativeSessions.create({ sessionId: targetId, workspaceId: workspace.id, agentPreset: 'pp-build' });
  await nativeSessions.rename({ sessionId: targetId, title: 'Browser acceptance' });
  const mainSession = root.agents.get(targetId).session;
  mainSession.append('turn/start', { turn: 0 });
  mainSession.append('turn/end', { turn: 0, reason: { kind: 'completed' } });
  page = await browser.newPage({ locale: 'en-US' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => pageErrors.push(error.message));
  let idleRefreshes = 0;
  page.on('response', async response => {
   const { method } = rpcCall(response.request());
   if (['powerpack/sidechatResolve', 'powerpack/sidechatPoll'].includes(method) && response.ok()) idleRefreshes++;
   if (method !== 'powerpack/status') return;
   const result = (await response.json().catch(() => ({}))).result;
   webStatus = { ok: result?.ok, sideChat: result?.value?.capabilities?.sideChat,
    chatHandoff: result?.value?.capabilities?.chatHandoff, auth: result?.value?.sideChatAuth?.mode,
    sessions: result?.value?.sessions?.map(row => row.id), error: result?.error?.code };
  });
  await page.route(/\/api(?:\/|$)/, async route => {
   const request = route.request();
   const { method, fields } = rpcCall(request);
   if (method === 'powerpack/sidechatAsk' && fields?.prompt === 'SIDE-B') {
    const response = await route.fetch();
    askAccepted.resolve((await response.json()).result.value);
    await allowAskAck.promise;
    return route.fulfill({ response });
   }
   if (method === 'powerpack/sidechatStop') stops.push(fields);
   if (method === 'powerpack/dotSession' && fields?.action === 'stopTurn') {
    dotStops.push(fields);
    if (dotStops.length === 1) {
     await allowDotStop.promise;
     const response = await route.fetch();
     staleDotStop.resolve((await response.json()).result.value);
     return route.fulfill({ response });
    }
   }
   if (method === 'powerpack/dotSession' && fields?.action === 'sendFenced') {
    sends.push(fields);
    if (fields.text === 'BROWSER-DOT-A') {
     firstSend.resolve(fields);
     await allowFirstSend.promise;
     // Release the one original request after the browser has timed out.
     // This call belongs to the test transport, never to the client retry path.
     await fetch(request.url(), { method: 'POST', headers: await request.allHeaders(), body: request.postData() });
     return route.abort().catch(() => {});
    }
   }
   if (method === 'powerpack/dotSession' && fields?.action === 'deliveryStatus') {
    lookups.push(fields);
    const response = await route.fetch();
    firstRead.resolve((await response.json()).result.value);
    return route.fulfill({ response });
   }
   return route.continue();
  });
  await page.goto(url.href);
  const dotButton = page.getByRole('button', { name: /^Assistant$/ });
  const project = page.getByRole('treeitem', { name: /^project$/ }).first();
  const sideTarget = page.locator(`[data-row-key="session:${targetId}"]`);
  const onboarding = page.getByRole('dialog').getByRole('button', { name: /^(Continue|Configure later|Close)$/ }).first();
  for (let attempt = 0; attempt < 3; attempt++) {
   try {
    if (await project.getAttribute('aria-expanded', { timeout: 3500 }) === 'false') await project.click({ timeout: 3500 });
    await sideTarget.click({ timeout: 3500 });
    break;
   }
   catch (error) { if (!await onboarding.isVisible()) throw error; await onboarding.click(); }
  }
  const composer = page.locator('[data-composer-card] [contenteditable="true"]');
  await page.locator(`[data-conversation-session="${targetId}"]`).waitFor();
  const { createUserMessage } = await host('@deepseek-ai/dsh-llm');
  const seed = (id, text) => root.agents.get(id).followup(createUserMessage({
   content: [{ type: 'text', text }], source: { kind: 'user', rpcId: randomUUID() },
  }));
  const chat = page.locator(`[data-conversation-session="${dotId}"]`);
  const launcher = page.getByRole('button', { name: 'SideChat', exact: true });
  await launcher.waitFor({ state: 'visible' });
  assert.equal(await launcher.getAttribute('aria-disabled'), 'false');
  const isCircle = el => {
   const { width, height } = el.getBoundingClientRect();
   const style = getComputedStyle(el);
   return width >= 36 && Math.abs(width - height) < 1 && style.borderTopLeftRadius === '50%'
    && (!CSS.supports('corner-shape', 'round') || ['round', 'superellipse(1)'].includes(style.getPropertyValue('corner-top-left-shape')));
  };
  assert(await launcher.evaluate(isCircle), 'SideChat has a visible circular trigger without hover');
  const wingMounted = await launcher.evaluate(el => el.classList.contains('pp-edge'));
  await launcher.click();
  const drawer = page.getByRole('dialog', { name: 'SideChat' });
  if (wingMounted) {
   const collapse = page.getByRole('button', { name: 'Collapse SideChat' });
   assert(await collapse.evaluate(isCircle), 'SideChat close arrow also uses a true circle');
   await collapse.click();
   await drawer.waitFor({ state: 'hidden' });
   await launcher.click();
  }
  const sideInput = drawer.getByRole('textbox');
  await until(() => sideInput.isEnabled(), 'SideChat textarea is enabled');
  const contextButton = drawer.getByRole('button', { name: 'Context budget', exact: true });
  const gauge = drawer.locator('.pp-gauge');
  const quick = drawer.locator('.pp-quick');
  await quick.waitFor();
  await gauge.waitFor({state:'hidden'});
  await contextButton.click();
  await gauge.waitFor();
  await page.keyboard.press('Escape');
  await gauge.waitFor({state:'hidden'});
  assert(await drawer.isVisible(), 'first Escape closes the waterline, not SideChat');
  assert(await contextButton.evaluate(el=>el===document.activeElement));
  assert.equal(await drawer.locator('.pp-header .pp-wing-bound').textContent(), 'Browser acceptance');
  if (process.env.PP_UI_PREVIEW_DIR)
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'03-SideChat-空白.png'),animations:'disabled'});
  await sideInput.focus();
  assert(await sideInput.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'),
   'SideChat shows the existing focus ring on its textarea');
  await sideInput.fill('SIDE-A');
  await sideInput.press('Enter');
  await drawer.getByText('Fixture reply for SIDE-A', { exact: true }).waitFor();
  assert.equal(await quick.count(),0,'quick prompts do not occupy the composer after the first message');
  const reply = drawer.getByText('Fixture reply for SIDE-A', { exact: true });
  const moreActions = drawer.getByRole('button', { name:'More reply actions', exact:true });
  const insertMain = drawer.getByRole('button', { name:'Insert into main chat', exact:true });
  const copyReply = drawer.getByRole('button', { name:'Copy', exact:true });
  const handoff = drawer.getByRole('button', { name:'Hand off to Assistant', exact:true });
  await insertMain.waitFor();
  assert(await copyReply.isVisible());
  assert.equal(await handoff.count(), 0);
  await moreActions.click();
  await handoff.waitFor();
  await handoff.focus();
  await reply.evaluate(node => {
   node.dataset.ppReviewAnchor = 'kept';
   const range = document.createRange();
   range.selectNodeContents(node);
   document.getSelection().removeAllRanges();
   document.getSelection().addRange(range);
  });
  const beforeRefreshes = idleRefreshes;
  await until(() => idleRefreshes >= beforeRefreshes + 2, 'two background SideChat refreshes');
  assert.equal(await reply.getAttribute('data-pp-review-anchor'), 'kept', 'refresh does not replace unchanged message nodes');
  assert.equal(await reply.evaluate(() => document.getSelection().toString()), 'Fixture reply for SIDE-A');
  assert(await handoff.evaluate(el => el === document.activeElement), 'refresh does not steal focus from reply actions');
  await page.keyboard.press('Escape');
  assert.equal(await moreActions.getAttribute('aria-expanded'), 'false');
  assert(await moreActions.evaluate(el => el === document.activeElement));
  await reply.evaluate(() => document.getSelection().removeAllRanges());

  if (process.env.PP_UI_PREVIEW_DIR)
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'04-SideChat-对话.png'),animations:'disabled'});
  const wideViewport = page.viewportSize();
  await page.setViewportSize({width:420,height:780});
  await until(async () => await drawer.getAttribute('data-wing-mode') === 'overlay', 'narrow drawer uses overlay');
  assert.equal(await page.getByRole('button',{name:'Collapse SideChat'}).count(),0,'an offscreen close arrow is not tabbable');
  assert(await drawer.getByRole('button',{name:'Close',exact:true}).isVisible());
  await until(() => drawer.evaluate(el => {
   const { left, right } = el.getBoundingClientRect();
   return left >= -1 && right <= innerWidth + 1;
  }), 'settled drawer stays in the narrow viewport even after keyboard focus');
  assert(await moreActions.evaluate(el => el === document.activeElement), 'shrinking does not steal visible reply-action focus');
  assert(await drawer.getByRole('button',{name:'Close',exact:true}).evaluate(el => {
   const { x, y, width, height } = el.getBoundingClientRect();
   return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }), 'the in-panel close button can actually be clicked in a narrow viewport');
  assert(await drawer.locator('.pp-composer').evaluate(form => {
   const send = form.querySelector('.pp-send');
   return form.getBoundingClientRect().right - send.getBoundingClientRect().right < 14;
  }), 'send stays on the right when the keyboard hint is hidden');
  const sideModel = drawer.getByRole('combobox', { name:'SideChat model', exact:true });
  await sideModel.waitFor();
  assert.equal(await page.locator('button.pp-side-trigger').getAttribute('aria-controls'), await drawer.getAttribute('id'));
  assert.equal(await contextButton.getAttribute('aria-controls'), await gauge.getAttribute('id'));
  await page.emulateMedia({reducedMotion:'reduce'});
  assert(await drawer.evaluate(el => getComputedStyle(el).animationName === 'none' &&
   getComputedStyle(el).transitionDuration.split(',').every(v => parseFloat(v) === 0)), 'reduced-motion disables drawer animations');
  if (process.env.PP_UI_PREVIEW_DIR)
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'06-SideChat-窄窗口.png'),animations:'disabled'});
  // Escape closes a disclosure first; a second Escape returns focus to the nonmodal opener.
  await contextButton.click();
  await gauge.waitFor();
  await page.keyboard.press('Escape');
  await gauge.waitFor({state:'hidden'});
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'hidden'});
  assert(await launcher.evaluate(el => el===document.activeElement), 'keyboard closing restores SideChat opener focus');
  await until(() => launcher.evaluate(el => {
   const { x, y, width, height } = el.getBoundingClientRect();
   return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }), 'the restored opener is back inside the visible host frame');
  await page.keyboard.press('Enter');
  await drawer.waitFor();
  await drawer.getByText('Fixture reply for SIDE-A',{exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1750,height:820});
  const separator = page.getByRole('separator',{name:'SideChat'});
  await separator.waitFor({state:'visible'});
  await separator.focus();
  await page.keyboard.press('Home');
  assert.equal(await separator.getAttribute('aria-valuenow'),'340');
  await page.keyboard.press('End');
  const maxWidth = await separator.getAttribute('aria-valuemax');
  assert.equal(await separator.getAttribute('aria-valuenow'),maxWidth);
  await page.keyboard.press('ArrowRight');
  assert.equal(await separator.getAttribute('aria-valuenow'),String(Number(maxWidth)-10));
  await page.setViewportSize({width:420,height:780});
  await separator.waitFor({state:'hidden'});
  assert(await drawer.getByRole('button',{name:'Close',exact:true}).evaluate(el => el === document.activeElement),
   'focus moves to the in-panel close button when shrinking hides the separator');
  await page.setViewportSize(wideViewport);
  const first = await call('sidechatResolve', { targetSessionId: targetId });
  await sideInput.fill('SIDE-B');
  await sideInput.press('Enter');
  const second = await within(askAccepted.promise, 'host accepted the second SideChat question');
  assert.notEqual(first.requestId, second.requestId);
  const sending = drawer.getByRole('button', { name: 'Sending…' });
  await sending.waitFor();
  assert(await sending.isDisabled());
  assert.equal(await drawer.getByRole('button', { name: 'Stop', exact: true }).count(), 0);
  assert.equal(stops.length, 0);
  allowAskAck.resolve();
  await drawer.getByRole('button', { name: 'Stop', exact: true }).click();
  await until(() => stops.length === 1, 'Stop RPC');
  assert.deepEqual(stops[0], {
   targetSessionId: targetId, sideSessionId: second.sideSessionId, requestId: second.requestId,
  });
  holdSide();
  await drawer.getByRole('button', { name: 'Close', exact: true }).click();
  console.log(`PASS DSH Web ${version} SideChat: delayed receipt locks Stop, then Stop addresses the new request exactly once`);

  const sendArrow = page.locator('[data-composer-card] button[class*="_primary"]').filter({
   has: page.locator('svg[viewBox="0 0 16 16"] path[d^="M8.3125"]'),
  });
  const buttonAppearance = () => sendArrow.evaluate(button => {
   const style = getComputedStyle(button);
   return [button.className, button.querySelector('svg path').getAttribute('d'),
    ...['width', 'height', 'border-radius', 'background-color', 'color'].map(key => style.getPropertyValue(key))];
  });
  await composer.click();
  await page.keyboard.insertText('appearance fixture, not sent');
  await until(() => sendArrow.isEnabled(), 'ordinary native send enabled');
  const normalSend = await buttonAppearance();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');

  await dotButton.click();
  await chat.waitFor();
  await page.getByRole('button', { name: 'Assistant options', exact: true }).waitFor();
  await page.getByRole('button', { name: 'New session', exact: true }).first().click();
  await page.locator(`[data-conversation-content][data-conversation-session]:not([data-conversation-session="${dotId}"]):visible`).waitFor();
  const dock = page.locator('.pp-mode-dock[data-pp-ui-mode="chat"]');
  const shortcut = dock.getByRole('button', { name: 'Map the project', exact: true });
  const blankEditor = page.locator('[data-composer-card]:visible').getByRole('textbox');
  const readDraft = () => blankEditor.evaluate(el => el.value ?? el.innerText);
  const originalDraft = 'Keep this unsent draft';
  const example = 'Map the project directories and entry points';
  const promptsBefore = texts.length;
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await blankEditor.fill(originalDraft);
  await shortcut.click();
  const hint = dock.getByRole('status').filter({ hasText: 'Draft kept.' });
  await hint.waitFor();
  assert.equal(await readDraft(), originalDraft);
  await dock.getByRole('button', { name: 'Copy example', exact: true }).click();
  await hint.filter({ hasText: 'Example copied.' }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), example);
  assert.equal(await readDraft(), originalDraft);
  await blankEditor.press('ControlOrMeta+a');
  await blankEditor.press('Backspace');
  await until(async () => !(await readDraft()).trim(), 'native editor clears the draft');
  await shortcut.click();
  await hint.waitFor({ state: 'hidden' });
  assert.equal(await readDraft(), example);
  assert.equal(texts.length, promptsBefore, 'Quick prompt and copy must not send');
  await blankEditor.clear();
  console.log(`PASS DSH Web ${version} quick example: draft protected, copy works, empty composer filled without sending`);
  await dotButton.click();
  await chat.waitFor();
  const identity = page.locator('.pp-assistant-identity');
  await identity.waitFor();
  assert.equal(await identity.getAttribute('data-pp-compact'),null,'new Assistant keeps the full pixel avatar');
  const emptyHeader = await identity.boundingBox();
  if (process.env.PP_UI_PREVIEW_DIR)
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'01-助手-空白.png'),animations:'disabled'});
  seed(dotId, 'HOLD-DOT');
  await until(() => texts.includes('HOLD-DOT'), 'fixture entered Dot turn');
  const waiting = chat.locator('.pp-dot-ellipsis');
  await waiting.waitFor();
  assert.equal(await waiting.count(), 1, 'one transient Assistant bubble while reasoning');
  assert.equal(await waiting.textContent(), '…');
  assert.equal(await page.locator('[data-composer-card] button[class*="_primary"]:has(svg rect)').filter({visible:true}).count(), 0);
  assert.equal(await chat.locator('[data-chat-running]').filter({visible:true}).count(), 0);
  const stopDot = chat.locator('.pp-dot-turn').getByRole('button', { name: 'Stop', exact: true });
  await until(async () => await stopDot.isVisible() && await stopDot.isEnabled(), 'Assistant Stop is available while reasoning');
  assert.equal(await chat.locator('.pp-dot-turn').getByText('Working…', {exact:true}).count(), 0);
  if (process.env.PP_ELLIPSIS_SCREENSHOT) await page.screenshot({ path: process.env.PP_ELLIPSIS_SCREENSHOT });
  showFirstText();
  await chat.getByText('Fixture reply for HOLD-DOT', {exact:true}).waitFor();
  await waiting.waitFor({state:'detached'});
  await identity.and(page.locator('[data-pp-compact]')).waitFor();
  assert((await identity.boundingBox()).height < emptyHeader.height,'messages use a compact Assistant identity');
  if (process.env.PP_UI_PREVIEW_DIR) {
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'02-助手-对话.png'),animations:'disabled'});
   const wide = page.viewportSize();
   await page.setViewportSize({width:600,height:820});
   await identity.waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
   await page.screenshot({path:join(process.env.PP_UI_PREVIEW_DIR,'05-助手-窄窗口.png'),animations:'disabled'});
   await page.setViewportSize(wide);
  }
  assert.equal(root.agents.get(dotId).status, 'running', 'ellipsis disappears on first output, not after the run ends');

  const a = root.agents.get(dotId);
  await composer.click();
  await page.keyboard.insertText('BROWSER-DOT-A');
  await composer.press('Enter');
  const sentA = await within(firstSend.promise, 'first fenced Dot send');
  await page.keyboard.insertText('BROWSER-DOT-B');
  await until(() => sendArrow.isEnabled(), 'native Assistant send enabled while working');
  assert.deepEqual(await buttonAppearance(), normalSend, 'Assistant and ordinary chat use the same native arrow and styling');
  await sendArrow.click();
  await until(() => a.inbox.nextStep.some(m => m.content[0]?.text === 'BROWSER-DOT-B'), 'B reached native inbox before A');
  assert(!a.inbox.nextStep.some(m => m.source.rpcId === sentA.requestId));
  if (version.startsWith('0.2.2')) await chat.locator('[data-pp-dot-placeholder]').getByText('BROWSER-DOT-A', { exact: true }).waitFor();
  const bubblesInOrder = async () => {
   const a = chat.getByText('BROWSER-DOT-A', { exact: true });
   const b = chat.getByText('BROWSER-DOT-B', { exact: true });
   if (await a.count() !== 1 || await b.count() !== 1) return false;
   const [first, second] = await Promise.all([a.boundingBox({ timeout: 1000 }), b.boundingBox({ timeout: 1000 })]);
   return first && second && first.y < second.y;
  };
  await until(bubblesInOrder, 'bubbles remain A then B after B reaches native inbox');
  assert.equal((await within(firstRead.promise, 'read-only Dot lookup after timeout')).status, 'unconfirmed');
  await page.locator('.pp-dot-recovery').getByText(/Delivery unconfirmed/).waitFor();
  if (version.startsWith('0.2.2')) {
   const firstBubble = chat.locator('[data-pp-dot-placeholder] > span').filter({ hasText: /^BROWSER-DOT-A$/ });
   await until(async () => await firstBubble.getAttribute('aria-busy') === 'false' &&
    /Delivery unconfirmed/.test(await firstBubble.getAttribute('title')), 'timed-out bubble reports delivery uncertainty');
  }
  assert.equal(sends.filter(row => row.text === 'BROWSER-DOT-A').length, 1);
  allowFirstSend.resolve();
  await until(() => a.inbox.nextStep.some(m => m.source.rpcId === sentA.requestId), 'late A reached native inbox');
  await page.locator('.pp-dot-recovery').getByText(/Delivery unconfirmed/).waitFor({ state: 'hidden' });
  assert(lookups.every(row => row.requestId === sentA.requestId));
  await until(bubblesInOrder, 'bubbles remain A then B after both native inbox receipts');
  holdModel();
  const records = () => a.session.ownEvents().filter(event => event.type === 'user/message' &&
   event.data.content[0]?.text?.startsWith('BROWSER-DOT-'));
  await until(() => records().length === 2, 'both Dot messages enter real session history');
  assert.deepEqual(records().map(event => event.data.content[0].text), ['BROWSER-DOT-B', 'BROWSER-DOT-A']);
  assert.equal((await call('dotSession', {
   action: 'deliveryStatus', sessionId: dotId, requestId: sentA.requestId,
  })).status, 'recorded');
  await until(bubblesInOrder, 'native transcript retains A then B');
  assert.equal(await chat.locator('[data-pp-dot-placeholder]').count(), 0, 'native history replaces every local seat');
  // Exercise both known host layouts with the actual injected stylesheet,
  // even if this profile has no extra tabs or its scripted provider reports no usage.
  const chromeRules = await page.evaluate(() => {
   const root = document.createElement('section');
   const chrome = (assistant, wrapped) => `<header>${assistant ? '<span class="pp-assistant-identity"></span>' : ''}
    ${wrapped ? '<div class="fixture_tabs">' : ''}<div data-conversation-tabs>tabs</div>${wrapped ? '</div>' : ''}</header>
    <div data-conversation-content>${assistant ? '<span data-pp-dot-control></span>' : ''}
    <div data-composer-stat>stat</div><div data-composer-stats>stats</div></div>`;
   root.innerHTML = [chrome(true, false), chrome(true, true), chrome(false, false)].join('');
   document.body.append(root);
   const hidden = el => getComputedStyle(el).display === 'none' || !el.getClientRects().length;
   const result = [...root.querySelectorAll('[data-conversation-tabs], [data-composer-stat], [data-composer-stats]')].map(hidden);
   root.remove();
   return result;
  });
  assert.deepEqual(chromeRules, [true, true, true, true, true, true, false, false, false],
   'Both Assistant layouts hide tab/stats chrome without affecting normal conversations');
  if (tag === 'rc5') {
   const chatTab = page.locator('[data-conversation-tabs] button[role="tab"]').first();
   await chatTab.waitFor({ state: 'attached' });
   assert.equal(await chatTab.isVisible(), false, 'Dot keeps its existing hidden-tab header');
   await page.evaluate(id => {
    const key = 'dsh.conversation.' + id;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), view: 'trajectory' }));
   }, dotId);
  }
  await page.reload();
  await chat.waitFor();
  await until(bubblesInOrder, 'native transcript retains A then B after reloading');
  const hiddenThought = chat.locator('[data-step-process][data-chat-group-key], [data-chat-group-part="reasoning"], .lcKema_root');
  await hiddenThought.first().waitFor({ state: 'attached' });
  await until(async () => await hiddenThought.filter({ visible: true }).count() === 0, 'Assistant hides native process rows after reload');
  const style = await chat.evaluate(el => {
   const user = el.querySelector('[data-message-bubble], .Sixlwa_bubble');
   const assistant = [...el.querySelectorAll('.hWmORq_body')].find(n => n.getClientRects().length);
   return [user, assistant].map(n => {
    const c = getComputedStyle(n);
    return [c.padding, c.borderRadius, c.backgroundColor];
   });
  });
  assert.deepEqual(style[0].slice(0, 2), style[1].slice(0, 2), 'Replies use the same padding and corner radius as user bubbles');
  assert.notEqual(style[0][2], style[1][2], 'Replies have a different bubble color');

  await a.whenIdle();
  const visibleProcess = chat.locator('[data-chat-flow-kind="turn-process"]:visible');
  assert.equal(await visibleProcess.count(), 0, 'Successful activity stays hidden in Assistant');
  seed(dotId, 'BROWSER-STOP-OLD');
  await until(() => texts.includes('BROWSER-STOP-OLD'), 'fixture entered the first held turn');
  const oldFence = (await call('status', { sessionId: dotId })).dotDelivery;
  await stopDot.click();
  await until(() => dotStops.length === 1, 'first Assistant Stop RPC');
  assert.equal(await stopDot.isDisabled(), true, 'Stop is disabled while its request is pending');
  assert.deepEqual(dotStops[0], { action: 'stopTurn', sessionId: dotId, turn: oldFence.turn, instanceId: oldFence.instanceId });

  endOldTurn();
  await a.whenIdle();
  seed(dotId, 'BROWSER-STOP-NEXT');
  await until(() => texts.includes('BROWSER-STOP-NEXT'), 'fixture entered the next held turn');
  const nextFence = (await call('status', { sessionId: dotId })).dotDelivery;
  assert(nextFence.turn > oldFence.turn);
  allowDotStop.resolve();
  assert.deepEqual(await within(staleDotStop.promise, 'stale Stop result'), { accepted: false, reason: 'turn-changed' });
  await chat.getByRole('alert').getByText(/Stop unconfirmed/).waitFor();
  assert.equal(a.status, 'running', 'a delayed Stop cannot cancel the next turn');
  await stopDot.click();
  await visibleProcess.getByRole('button', { name: 'Stopped', exact: true }).waitFor();
  await stopDot.waitFor({ state: 'hidden' });
  assert.equal(await visibleProcess.count(), 1, 'Only the stopped outcome is shown');
  assert.deepEqual(dotStops[1], { action: 'stopTurn', sessionId: dotId, turn: nextFence.turn, instanceId: nextFence.instanceId });
  assert.equal(dotStops.length, 2);
  console.log(`PASS DSH Web ${version} Dot: pointer Stop fences delayed requests and shows the native stopped outcome`);

  const assistantOptions = page.getByRole('button', { name: 'Assistant options', exact: true });
  const privateMemory = page.getByRole('button', { name: 'Long-term memory', exact: true });
  assert.equal(await privateMemory.count(), 0, 'Memory is not a standalone header button');
  await assistantOptions.click();
  await privateMemory.click();
  await page.getByText('No saved notes yet.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Back to Assistant options' }).click();
  await page.getByRole('button', { name: 'Session statistics', exact: true }).click();
  const stats = page.locator('.pp-dot-stats-list');
  await stats.getByText(/Cache hit \d+%/).waitFor();
  assert((await stats.locator('li').allTextContents()).some(row => /tok\/s|steps/.test(row)),
   'Assistant options include both native activity and usage statistics');
  await page.keyboard.press('Escape');
  assert.equal(await assistantOptions.getAttribute('aria-expanded'), 'false');
  await sideTarget.click();
  await launcher.waitFor({ state: 'visible' });
  assert.equal(await assistantOptions.count(), 0, 'Only the Assistant has Assistant options');
  if (tag === 'rc5') {
   await until(() => page.evaluate(id => JSON.parse(localStorage.getItem('dsh.conversation.' + id))?.view === 'chat', dotId),
    'Dot restored and saved the native Chat view');
   console.log(`PASS DSH Web ${version} Dot: an existing Trajectory preference recovers to Chat with the existing header`);
  }
  const readOnlyChat = await nativeSessions.create({ sessionId: randomUUID(), workspaceId: workspace.id, agentPreset: 'pp-chat' });
  await nativeSessions.rename({ sessionId: readOnlyChat.sessionId, title: 'Handoff source' });
  const handoffQuestion = 'Use this Chat finding in the next Work draft.';
  seed(readOnlyChat.sessionId, handoffQuestion);
  await until(() => root.agents.get(readOnlyChat.sessionId).session.ownEvents().some(event => event.type === 'assistant/message'),
   'read-only Chat fixture records its answer');
  const setSideChat = value => root.get('settings').mutate('powerpack', [{ op: 'set', path: ['features', 'sideChat'], value }]);
  await setSideChat(false);
  try {
   await page.locator(`[data-row-key="session:${readOnlyChat.sessionId}"]`).click();
   await until(() => webStatus?.auth === 'disabled' && webStatus.chatHandoff === true,
    'the browser sees handoff authorization with SideChat disabled');
   await page.getByRole('button', { name: 'Continue in Work', exact: true }).click();
   const workDock = page.locator('.pp-mode-dock[data-pp-ui-mode="work"]');
   await workDock.waitFor();
   await until(async () => (await composer.innerText()).includes(handoffQuestion), 'chat handoff draft is inserted');
   const workId = await page.locator('[data-conversation-content]:visible').getAttribute('data-conversation-session');
   assert.notEqual(workId, readOnlyChat.sessionId);
   const workSession = root.agents.get(workId).session;
   assert.equal(workSession.header.cwd, cwd);
   assert(!workSession.ownEvents().some(event => ['turn/start', 'user/message'].includes(event.type)), 'handoff stays an unsent draft');
   console.log(`PASS DSH Web ${version} Chat handoff with SideChat disabled: same workspace and unsent draft`);
  } finally {
   await setSideChat(true);
  }
  assert.deepEqual(pageErrors, []);
  console.log(`PASS DSH Web ${version} Dot: B admitted first, A timed out, read-only ID lookup, one occurrence each, A/B visual order through reload`);
 } catch (error) {
  console.log('FAIL browser', error.stack.replaceAll(url.searchParams.get('token') ?? '[none]', '[redacted]'), pageErrors);
  console.log('Browser fixture state', webStatus, await page?.locator('[data-conversation-session]').evaluateAll(rows =>
   rows.map(row => row.dataset.conversationSession)), await page?.locator('.pp-launch').count(), targetId &&
   (await call('status', { sessionId: targetId })).sessions.some(row => row.id === targetId));
  process.exitCode = 1;
 } finally {
  allowAskAck.resolve(); allowFirstSend.resolve(); allowDotStop.resolve();
  holdSide(); showFirstText(); holdModel(); endOldTurn(); endNextTurn(); await browser.close();
 }
}

 try {
 const aid=A.agent.session.id,bid=B.agent.session.id;
 const finish=gate('RC5-A');
 const rs=await call('sidechatResolve',{targetSessionId:aid});assert.equal(rs.sideSessionId,null);
 const req={targetSessionId:aid,sideSessionId:null,prompt:'RC5-A'};
 const [first,second]=await Promise.all([call('sidechatAsk',req),call('sidechatAsk',req)]);
 assert.equal(first.sideSessionId,second.sideSessionId);
 assert.equal([first,second].filter(x=>x.accepted!==false).length,1);
 assert.equal((await call('sidechatResolve',{targetSessionId:bid})).sideSessionId,null);
 const off=await rpc('sidechatPoll',{sideSessionId:first.sideSessionId,targetSessionId:bid});
 assert.equal(off.ok,false,'mismatched SideChat target');
 if(nativeOwner){const nonOwner=root.connection.createPeer({principal:{kind:'observer'}});try{assert.equal((await rpc('sidechatResolve',{targetSessionId:aid},nonOwner)).ok,false,'non-owner')}finally{await nonOwner.dispose()}}
 console.log('PASS native SideChat: simultaneous A submissions share one instance; B empty; mismatched target rejected');
 finish();
 const settle=async()=>{for(let i=0;i<100;i++){const s=await call('sidechatResolve',{targetSessionId:aid});if(!s.running)return s;await sleep(25)}throw Error('side did not settle')};
 const final=await settle();assert(final.messages.some(m=>m.role==='assistant'&&m.text.includes('RC5-A')),JSON.stringify({final,texts}));
 console.log('PASS native SideChat: the A instance is reconnectable with its own response');

 const internal=root.agents.get(first.sideSessionId);
 const source=internal.session.ownEvents().find(e=>e.type==='user/message'&&e.data.source?.kind==='powerpack-side-observation');
 assert.ok(source,'companion context has an honest native non-user source');
 const before=internal.session.ownEvents().filter(e=>e.type==='assistant/message').length;
 const {createUserMessage}=await host('@deepseek-ai/dsh-llm');
 internal.followup(createUserMessage({source:{kind:'user'},content:[{type:'text',text:'DIRECT-ORDINARY-PROMPT'}]}));
 await internal.whenIdle();
 assert.equal(internal.session.ownEvents().filter(e=>e.type==='assistant/message').length,before,'direct ordinary turn was not rejected');
 assert(!texts.some(t=>t.includes('DIRECT-ORDINARY-PROMPT')),'direct ordinary turn reached the model');
 await call('sidechatClose',{sideSessionId:first.sideSessionId,targetSessionId:aid});
 assert(root.workspaceRegistry.archivedSessionIds.includes(first.sideSessionId),'retired sidecar must be excluded from the ordinary catalog');
 console.log('PASS native sidecar: diagnostic source tagged; ordinary prompting blocked; retired history archived');

 } catch(e){console.log('FAIL sidechat',e.stack);process.exitCode=1}
 try {
 const a=root.agents.get(dot.dotSessionId);
 await a.whenIdle();
 const start=gate('HOLD-DOT');
 const {createUserMessage}=await host('@deepseek-ai/dsh-llm');
 assert.equal(typeof createUserMessage,'function');
 a.followup(createUserMessage({content:[{type:'text',text:'HOLD-DOT'}],source:{kind:'user',rpcId:randomUUID()}}));
 let d;
 for(let i=0;i<160;i++){d=(await call('status',{sessionId:dot.dotSessionId})).dotDelivery;if(d?.running&&Number.isInteger(d.turn)&&texts.includes('HOLD-DOT'))break;await sleep(25)}
 assert(d?.running&&Number.isInteger(d.turn)&&texts.includes('HOLD-DOT'),JSON.stringify(d));
 assert.equal(d.fencedText,true);
 const k={sessionId:d.sessionId,instanceId:d.instanceId,turn:d.turn};
 const id=randomUUID();
 const send=(requestId,text,turn=d.turn)=>call('dotSession',{action:'sendFenced',...k,turn,requestId,text});
 assert.deepEqual(await send(id,'SECOND-DOT contact name@example.com'),{accepted:true,mode:'steer'});
 assert.deepEqual(await send(id,'SECOND-DOT contact name@example.com'),{accepted:true,mode:'existing'});
 const readDelivery = requestId => call('dotSession', { action: 'deliveryStatus', sessionId: d.sessionId, requestId });
 assert.equal((await readDelivery(id)).status, 'steering');
 assert.equal((await rpc('dotSession', { action: 'deliveryStatus', sessionId: A.agent.session.id, requestId: id })).ok, false);
 const withdrawnId = randomUUID();
 const queued=await send(withdrawnId,'THIRD-DOT',d.turn-1);
 assert.deepEqual(queued,{accepted:true,mode:'queue'});
 assert.equal((await readDelivery(withdrawnId)).status, 'queued');
 assert.equal(a.inbox.nextStep.filter(x=>x.source?.rpcId===id).length,1);
 const row=a.inbox.nextTurn.find(x=>x.content.some(b=>b.text==='THIRD-DOT'));assert(row);
 const withdrawn=await call('dotSession',{action:'withdrawQueue',...k,itemId:row.id,expectedText:'THIRD-DOT'});
 assert.deepEqual(withdrawn,{accepted:true,text:'THIRD-DOT'});
 assert(!a.inbox.nextTurn.some(x=>x.id===row.id));
 assert.equal((await readDelivery(withdrawnId)).status, 'unconfirmed');
 const keptId = randomUUID();
 assert.deepEqual(await send(keptId, 'PRESERVED-DOT-QUEUE', d.turn-1), {accepted:true,mode:'queue'});
 const stop=await call('dotSession',{action:'stopTurn',...k});assert(stop.accepted);
 assert(['queued', 'recorded'].includes((await readDelivery(keptId)).status));
 start();
 console.log('PASS native Dot: current-turn steer, idempotence, stale-turn queue, exact read and withdrawal, Stop preserves another queued message');
 } catch(e){console.log('FAIL dot',e.stack);process.exitCode=1}
 try {
 const a=root.agents.get(dotId),runtime=root.get('ppRuntime');
 const {createUserMessage}=await host('@deepseek-ai/dsh-llm');
 const {NativeToolRegistry}=await host('@deepseek-ai/dsh-tool-registry-native').catch(()=>({}));
 const makeNative=agent=>{const t=agent.ctx.tools;if(typeof t.presentAs==='function'){if(t.modeFor(agent)!=='native')t.presentAs('native')}else if(NativeToolRegistry&&t.getAll(agent).some(x=>x.name==='run_code'))t.setRoot(new NativeToolRegistry())};
 makeNative(a);
 const offCreated=root.on('agent/created',({agent})=>{if(agent.session.header.parentSession===dotId){workerId=agent.session.id;makeNative(agent)}},{global:true});
 const timeout=AbortSignal.timeout(13000);
 const until=async(fn,name)=>{while(!fn()){if(timeout.aborted)throw new Error('timed out: '+name);await sleep(30)}};
 const msg=text=>createUserMessage({content:[{type:'text',text}],source:{kind:'user',rpcId:randomUUID()}});
 try {
  await a.whenIdle();
  await runtime.board(a,{action:'plan',tasks:[{id:'scout',role:'scout',title:'Read-only fixture'}]});
  await runtime.board(a,{action:'assign',taskId:'scout'});
  a.followup(msg('START-WORKER'));
  let began=false;workerEntered.promise.then(()=>began=true);
  await until(()=>began&&a.status!=='running','parent prompts once and becomes available');
  const child=root.agents.get(workerId);
  assert.equal(child?.status,'running','child must actually still be running');
  a.followup(msg('MODIFY-WORKER'));
  await until(()=>a.session.ownEvents().some(e=>e.type==='assistant/message'&&JSON.stringify(e.data).includes('Change received while worker runs')),'foreground response while worker is held');
  assert.equal(child.status,'running');
  assert(!JSON.stringify(a.session.ownEvents()).includes('Synthetic result from worker'));
  releaseWorker.resolve();
  await until(()=>root.agents.get(workerId)?.status!=='running','worker completes');
  console.log('PASS controlled Dot worker: parent returns to idle then answers a new message while native delegate is still running');
 } finally {releaseWorker.resolve();offCreated()}
 } catch(e){console.log('FAIL worker',e.stack);process.exitCode=1}

await nativeOwner?.dispose();adapter();await Promise.allSettled([A.dispose(),B.dispose(),foreign.dispose()]);await root.fiber.dispose();await rm(home,{recursive:true,force:true});
