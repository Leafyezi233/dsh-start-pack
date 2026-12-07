import { extractDeclarations } from './client-extract.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const fromRepo = await readFile(new URL('../lib/dot-concierge.js', import.meta.url),'utf8').then(()=>true,()=>false);
let host, client;
if(fromRepo){
  host=await import('../lib/dot-concierge.js');
  client=await readFile(new URL('../lib/client.js',import.meta.url),'utf8');
  client=extractDeclarations(client, ['dotSubmissionMode', 'dotQueueText', 'withdrawDotQueue', 'createDotRecoveryStore',
    'dotNativeContext', 'dotCanRouteOrdinary', 'dotCanRoute', 'dotNativeSendButton']);
}else{
  const source=await readFile(new URL('../payload/dot-turn-host.js',import.meta.url),'utf8');
  host=await import('data:text/javascript;base64,'+Buffer.from('const sessionEvents=s=>s.events;\n'+source).toString('base64'));
  client=await readFile(new URL('../payload/dot-native.js',import.meta.url),'utf8');
}
const { dotSubmissionMode,dotQueueText,withdrawDotQueue,createDotRecoveryStore,dotNativeContext,dotCanRoute,dotNativeSendButton }=vm.runInNewContext(client+'\n({dotSubmissionMode,dotQueueText,withdrawDotQueue,createDotRecoveryStore,dotNativeContext,dotCanRoute,dotNativeSendButton})',{activeMainId:ctx=>ctx.active});
const {dotTurnAction,dotPlainQueueText}=host;
const message=(text,id='m1')=>({id,source:{kind:'user'},content:[{type:'text',text}]});
function fixture(){
  const events=[{seq:1,type:'turn/start',data:{turn:7}}];
  const queue=[message('a\n  b')];
  const session={id:'dot',events,ownEvents:()=>events};
  const agent={session,status:'running',inbox:{nextTurn:queue}};
  let current=true; const calls=[];
  const controller={
    cancel(req){calls.push(['cancel',req]);return {accepted:true};},
    updateQueue(req){calls.push(['updateQueue',req]);queue.splice(queue.findIndex(r=>r.id===req.itemId),1);return Promise.resolve({accepted:true});},
  };
  return {agent,queue,events,calls,controller,revoke:()=>current=false,request:(request)=>dotTurnAction({agent,controller,request:{sessionId:'dot',...request},current:()=>current})};
}
test('idle sends queue; busy sends steer; accelerated sends queue',()=>{
  assert.equal(dotSubmissionMode(false), 'queue'); assert.equal(dotSubmissionMode(true),'steer'); assert.equal(dotSubmissionMode(true,true),'queue');
});
test('stop invokes native cancel once, preserving queue',async()=>{
  const f=fixture();assert.equal((await f.request({action:'stopTurn',turn:7})).accepted,true);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0][0],'cancel');assert.equal(f.queue.length,1);
});
test('old stop cannot cancel a newer turn',async()=>{
  const f=fixture();f.events.push({type:'turn/end',data:{turn:7}},{type:'turn/start',data:{turn:8}});
  assert.equal((await f.request({action:'stopTurn',turn:7})).reason,'turn-changed');assert.equal(f.calls.length,0);
});
test('promotion is a single native atomic steer operation',async()=>{
  const f=fixture();assert.equal((await f.request({action:'promoteQueue',turn:7,itemId:'m1'})).accepted,true);
  assert.deepEqual(f.calls,[['updateQueue',{sessionId:'dot',itemId:'m1',action:{kind:'steer'}}]]);
});
test('promotion rejects stale turn, stale queue item, unauthorized binding',async()=>{
  const f=fixture();assert.equal((await f.request({action:'promoteQueue',turn:6,itemId:'m1'})).accepted,false);
  assert.equal((await f.request({action:'promoteQueue',turn:7,itemId:'missing'})).accepted,false);
  f.revoke();await assert.rejects(f.request({action:'promoteQueue',turn:7,itemId:'m1'}),/binding changed/);assert.equal(f.calls.length,0);
});
test('withdraw checks exact text and occurrence before native removal',async()=>{
  const f=fixture();assert.equal((await f.request({action:'withdrawQueue',itemId:'m1',expectedText:'old'})).reason,'queue-changed');
  assert.equal(f.queue.length,1);const result=await f.request({action:'withdrawQueue',itemId:'m1',expectedText:'a\n  b'});
  assert.equal(result.text,'a\n  b');assert.equal(result.accepted,true);assert.equal(f.queue.length,0);assert.equal(f.calls[0][1].action.kind,'remove');
});
test('attachment/reference/system messages cannot be destroyed by plain-text withdrawal',()=>{
  for(const m of [{...message('ok'),content:[{type:'image',id:'i'}]},message('@file'),{...message('ok'),source:{kind:'agent'}},{...message('ok'),content:[{type:'text',text:'a'},{type:'text',text:'b'}]}]){
    assert.equal(dotPlainQueueText(m),null);assert.equal(dotQueueText(m),null);
  }
});
function browserFixture(){const row=message('unchanged\n  line'); const native={editor:{state:{getSnapshot:()=>({phase:'plain',queue:[row]})}}};let current=true;const calls=[],restored=[],recovered=[];let result={accepted:true,text:row.content[0].text};return{row,native,calls,restored,recovered,setCurrent:v=>current=v,setResult:v=>result=v,run:()=>withdrawDotQueue({native,row,current:()=>current,restore:text=>{restored.push(text);return true;},recover:(text,state)=>recovered.push({text,state}),remove:async(id,text)=>{calls.push({id,text});if(result instanceof Error)throw result;return typeof result==='function'?result():result;}})};}
test('withdraw restores only after confirmed native acknowledgement',async()=>{const f=browserFixture();assert.equal(await f.run(),'restored');assert.deepEqual(f.restored,['unchanged\n  line']);assert.equal(f.calls.length,1);});
test('uncertain transport preserves recovery text but never retries or auto-restores',async()=>{const f=browserFixture();f.setResult(new Error('offline'));assert.equal(await f.run(),'uncertain');assert.equal(f.calls.length,1);assert.equal(f.restored.length,0);assert.equal(f.recovered[0].state,'uncertain');});
test('switch during withdrawal does not write into a different draft',async()=>{const f=browserFixture();f.setResult(()=>{f.setCurrent(false);return {accepted:true,text:'unchanged\n  line'};});assert.equal(await f.run(),'recovery');assert.equal(f.restored.length,0);assert.equal(f.recovered[0].state,'confirmed');});
test('explicit queue race never restores a duplicate',async()=>{const f=browserFixture();f.setResult({accepted:false,reason:'queue-changed'});assert.equal(await f.run(),'stale');assert.equal(f.restored.length,0);assert.equal(f.recovered.length,0);});
test('recovery remains scoped by Dot identity and clears on replacement',()=>{const s=createDotRecoveryStore();s.add('A','old','confirmed');s.add('B','new','uncertain');assert.equal(s.get('A')[0].text,'old');s.remove('A',s.get('A')[0]);assert.equal(s.get('A').length,0);assert.equal(s.get('B').length,1);s.clear();assert.equal(s.get('B').length,0);});
test('native binding is checked against current Dot and main view',()=>{const binding={ctx:{},session:{sessionId:'A'}},editor={submit(){}},ctx={active:'A',get:key=>key==='sessions'?{binding:()=>binding}:key==='conversation'?{input:{for:()=>editor}}:undefined};const dot={getSnapshot:()=> 'A'};assert.equal(dotNativeContext(ctx,dot,'A').binding,binding);ctx.active='B';assert.equal(dotNativeContext(ctx,dot,'A'),null);});
test('routing leaves menus, references and command drafts to native composer',()=>{const input={phase:'plain',draft:'hello',occurrences:[],attachmentIds:[]};const card={querySelector:()=>null};assert.equal(dotCanRoute(input,card),true);assert.equal(dotCanRoute({...input,draft:'/goal test'},card),false);assert.equal(dotCanRoute({...input,occurrences:[{}]},card),false);assert.equal(dotCanRoute(input,{querySelector:()=>({})}),false);});

test('Dot intercepts only an enabled native arrow, not Stop or the busy spinner', () => {
 const target = (present, disabled = false, name = 'InputBar_primary_abc') => ({
  closest() { return { classList: [name], disabled, querySelector: selector => present.includes(selector) }; },
 });
 const path = 'svg[viewBox="0 0 16 16"] path', stopOrBusy = 'svg rect, svg circle';
 assert.equal(dotNativeSendButton(target([path])), true);
 assert.equal(dotNativeSendButton(target([path], true)), false);
 assert.equal(dotNativeSendButton(target([path, stopOrBusy])), false);
 assert.equal(dotNativeSendButton(target([stopOrBusy])), false);
 assert.equal(dotNativeSendButton(target([path], false, 'menu-toggle')), false);
});
