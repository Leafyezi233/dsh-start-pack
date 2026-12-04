import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const [installPrefix] = process.argv.slice(2);
assert(installPrefix, 'Pass the directory of the standalone DSH npm installation');
const repo=process.env.POWERPACK_TEST_BUNDLE ?? fileURLToPath(new URL('../../',import.meta.url)), cli=resolve(installPrefix);
const base=(await import('node:os')).tmpdir();
const req=createRequire(join(cli,'package.json'));
const host=async mod=>import(pathToFileURL(req.resolve(mod)).href);
const from=await host('@deepseek-ai/dsh/profile-boot'), {loadLayeredEnv}=await host('@deepseek-ai/dsh-app-boot'), {LlmAdapter}=await host('@deepseek-ai/dsh-llm');
const version=JSON.parse(await readFile(join(cli,'node_modules/@deepseek-ai/dsh/package.json'),'utf8')).version;
assert.equal(version, '0.2.2-rc.5', 'This fixture targets the reported-generation PTC host');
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
function* tool(name,args){
 const id=randomUUID(),body=JSON.stringify(args);
 yield {type:'block-start',index:0,blockType:'tool-call'};
 yield {type:'tool-call-delta',index:0,id,name,argumentsDelta:body};
 yield {type:'block-end',index:0,block:{type:'tool-call',id,name,arguments:body}};
 yield {type:'finish',reason:{kind:'tool-calls'}};
}
const {createUserMessage}=await host('@deepseek-ai/dsh-llm');
let test;
class Fixture extends LlmAdapter {
 async listModels(){return [{provider,id:model,name:'Local synthetic fixture'}]}
 async *stream(req){
  const {messages}=req;
  const last=messages.findLastIndex(m=>m.role==='user'&&m.content.some(b=>b.type==='text'&&b.text.startsWith('PTC-FIXTURE:')));
  if(last<0){
   const title='Synthetic test';
   yield {type:'block-start',index:0,blockType:'text'};yield {type:'text-delta',index:0,text:title};yield {type:'block-end',index:0,block:{type:'text',text:title}};yield {type:'finish',reason:{kind:'stop'}};return;
  }
  const toolResults=messages.slice(last+1).filter(x=>x.role==='tool');
  if(toolResults.length===0){
    test.bodyCalls++;
    const code='const r=await tools.read({file_path:'+JSON.stringify(test.path)+'});'+(test.withOutput?' return r;':'');
    yield* tool('run_code',{code,description:'Read a synthetic text file'});return;
  }
  test.readbacks++;
  const answer='Second request reached the fixture';
  yield {type:'block-start',index:0,blockType:'text'};yield {type:'text-delta',index:0,text:answer};yield {type:'block-end',index:0,block:{type:'text',text:answer}};yield {type:'finish',reason:{kind:'stop'}};
 }
}
const disposeAdapter=root.llm.registerAdapter([provider],new Fixture());
await root.agentDefaultModel.saveSelection({provider,model});
const cwd=join(home,'project');await mkdir(cwd);const workspace=await root.workspaceRegistry.create(cwd);
await writeFile(join(cwd,'AGENTS.md'),'# Local fixture\nWhen reading, preserve the original file.\n');
const plans=[
 {label:'fresh-no-return',repeat:false,inject:false,withOutput:false,long:false},
 {label:'same-session-long-return',repeat:true,inject:false,withOutput:true,long:true},
 {label:'missing informational host hint',repeat:false,inject:'app:web-surface',withOutput:true,long:false},
 {label:'missing required context',repeat:false,inject:'sandbox:policy',blocked:true,withOutput:true,long:false},
];
let current,offs=[];
try{
 for(const plan of plans){
  const filePath=join(cwd,plan.long?'第二次 handoff.md':'交接 handoff.md');
  await writeFile(filePath,plan.long?Array.from({length:260},(_,i)=>'Line '+i+': '+'synthetic content '.repeat(18)).join('\n'):'synthetic file content');
  if(!plan.repeat){
   const preset='pp-build';
   const {agent}=await root.agents.create({sessionId:randomUUID(),meta:{cwd,workspaceId:workspace.id,agentPreset:preset,title:'PTC trace fixture'},agentOptions:{provider,model},setup:ctx=>root.agentPresets.mount(ctx,preset).then(()=>undefined)});
   root.permissionPresets.set(agent.session,'workspace-write');
   current=agent;
   offs.push(agent.ctx.on('agent/error',x=>{if(test)test.errors.push({message:x.error?.message,stack:x.error?.stack?.split('\n').slice(1,4).map(y=>y.replace(process.cwd()+'/',''))})}));
   offs.push(agent.ctx.on('system-prompt/assemble',async (_assembly,params,next)=>{
    const a=await next();
    if(params.agent?.id!==current.id||!test)return a;
    const outer=current.session.ownEvents().slice(test.eventIndex).some(e=>e.type==='tool/result');
    if(test.inject&&outer) {
     const existing = a.contexts.find(x => x.name === test.inject);
     assert.ok(existing, 'test must target a real host context slot');
     const {text: _text, ...missing} = existing;
     test.injected = true;
     return {...a,contexts:a.contexts.map(x=>x===existing?{...missing,interpolate:false, ...(test.blocked?{required:true}:{})}:x)};
    }
    return a;
   }));
  }
  const eventIndex=current.session.ownEvents().length;
  test={...plan,path:filePath,eventIndex,bodyCalls:0,readbacks:0,errors:[]};
  current.followup(createUserMessage({source:{kind:'user'},content:[{type:'text',text:'PTC-FIXTURE:'+plan.label}]}));
  let timer;
  try{await Promise.race([current.whenIdle(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('fixture timeout')),13000)})]);}finally{clearTimeout(timer)}
  if(plan.inject) assert.equal(test.injected,true,'integration fault must actually be injected');
  const events=current.session.ownEvents().slice(eventIndex).filter(e=>['step/start','step/end','tool/ptc-dispatch','tool/result','turn/end'].includes(e.type)).map(e=>({type:e.type,step:e.data.step??null,success:e.type==='tool/ptc-dispatch'?!e.data.isError:e.type==='tool/result'?!e.data.message.isError:null,reason:e.data.reason?.kind??null}));
  console.log(JSON.stringify({label:test.label,readbacks:test.readbacks,errors:test.errors,events}));
  assert.equal(events.filter(x=>x.type==='tool/ptc-dispatch'&&x.success).length,1);
  assert.equal(events.filter(x=>x.type==='tool/result'&&x.success).length,1);
  assert.equal(events.filter(x=>x.type==='step/start').length,plan.blocked?1:2);
  assert.equal(test.readbacks,plan.blocked?0:1);
  if(plan.blocked) assert.match(test.errors[0]?.message ?? '', /sandbox:policy must provide text/);
  else assert.deepEqual(test.errors, []);
 }
}finally{
 for(const off of offs)off?.();
 disposeAdapter?.();await root.fiber.dispose();await rm(home,{recursive:true,force:true});
}
