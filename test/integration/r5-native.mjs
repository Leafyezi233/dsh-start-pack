import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const [installPrefix] = process.argv.slice(2);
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

  const last=us.findLast(t=>/SIDE-A|SIDE-B|HOLD-DOT|SECOND-DOT|THIRD-DOT|RC5-A|RC5-B/.test(t))??us.at(-1)??'';
  texts.push(last);
  const match=last.match(/(?:SIDE-A|SIDE-B|HOLD-DOT|SECOND-DOT|THIRD-DOT|RC5-A|RC5-B)/)?.[0]??'LOCAL';
  const answer=scenario==='START-WORKER'?'Worker received':scenario==='MODIFY-WORKER'?'Change received while worker runs':scenario==='WORKER-HOLD'?'Synthetic result from worker':'Fixture reply for '+match;
  yield {type:'block-start',index:0,blockType:'text'};
  yield {type:'text-delta',index:0,text:answer};
  if(gates.has(match)) await Promise.race([gates.get(match).promise,sleep(12000,undefined,{signal})]);
  yield {type:'block-end',index:0,block:{type:'text',text:answer}};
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
 const queued=await send(randomUUID(),'THIRD-DOT',d.turn-1);
 assert.deepEqual(queued,{accepted:true,mode:'queue'});
 assert.equal(a.inbox.nextStep.filter(x=>x.source?.rpcId===id).length,1);
 const row=a.inbox.nextTurn.find(x=>x.content.some(b=>b.text==='THIRD-DOT'));assert(row);
 const withdrawn=await call('dotSession',{action:'withdrawQueue',...k,itemId:row.id,expectedText:'THIRD-DOT'});
 assert.deepEqual(withdrawn,{accepted:true,text:'THIRD-DOT'});
 assert(!a.inbox.nextTurn.some(x=>x.id===row.id));
 const stop=await call('dotSession',{action:'stopTurn',...k});assert(stop.accepted);
 start();
 console.log('PASS native Dot: current-turn steer, idempotence, stale-turn queue, exact plain-text withdraw, native stop');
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
