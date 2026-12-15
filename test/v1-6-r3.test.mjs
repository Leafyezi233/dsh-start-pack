import { extractDeclarations } from './client-extract.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { setImmediate as flush } from 'node:timers/promises';
import vm from 'node:vm';
const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const inRepo = await read('../lib/dot-concierge.js').then(()=>true,()=>false);
let host, client, receipts;
if (inRepo) {
  host = await import('../lib/dot-concierge.js');
  const source = await read('../lib/client.js');
  client = extractDeclarations(source, ['startFencedDotSend', 'dotDeliveryFence', 'createDotRecoveryStore', 'dotCanRouteOrdinary']);
  const runtime = await read('../lib/runtime.js');
  receipts = runtime.slice(runtime.indexOf('function workerInputReceipts('),runtime.indexOf('const childRows = '));
} else {
  host = await import('data:text/javascript;base64,'+Buffer.from("import {randomUUID} from 'node:crypto';\nconst sessionEvents=s=>s.events;\n"+await read('../payload/dot-turn-host.js')).toString('base64'));
  client = await read('../payload/dot-native.js');
  receipts = await read('../payload/worker-receipts.js');
}
const {dotAdmissionAction,createDotDeliveryIdentity,dotTurnAction,dotDeliveryStatus}=host;
const {startFencedDotSend,dotDeliveryFence,createDotRecoveryStore,dotCanRouteOrdinary}=vm.runInNewContext(client+'\n({startFencedDotSend,dotDeliveryFence,createDotRecoveryStore,dotCanRouteOrdinary})');
const project=vm.runInNewContext(receipts+'\nworkerInputReceipts',{sessionEvents:s=>s.events});
const clone=v=>JSON.parse(JSON.stringify(v));
function hostFixture(){
  const events=[{type:'turn/start',data:{turn:7}}];
  const nextStep=[],nextTurn=[],calls=[];
  const agent={session:{id:'dot',events},status:'running',inbox:{nextStep,nextTurn},
    steer(m){calls.push('steer');nextStep.push(m);events.push({type:'agent/inbox/spliced',data:{inserted:[m]}});},
    followup(m){calls.push('queue');nextTurn.push(m);events.push({type:'agent/inbox/spliced',data:{inserted:[m]}});}};
  let current=true;
  const identity=createDotDeliveryIdentity();const instanceId=identity(agent);
  const base={sessionId:'dot',instanceId,turn:7,requestId:randomUUID(),text:'hello'};
  return {agent,events,calls,base,instanceId,identity,revoke:()=>{current=false;},send:(patch={})=>dotAdmissionAction({agent,request:{...base,...patch},instanceId,current:()=>current,createUserMessage:m=>({...m,id:randomUUID()})})};
}
test('native text admission steers only into the exact generation and turn',()=>{
  const f=hostFixture();assert.deepEqual(f.send(),{accepted:true,mode:'steer'});assert.deepEqual(f.calls,['steer']);
  assert.equal(f.agent.inbox.nextStep[0].source.rpcId,f.base.requestId);assert.equal(f.agent.inbox.nextTurn.length,0);
});
test('a stale turn becomes one native Queue admission, not a second steer',()=>{
  const f=hostFixture();f.events.push({type:'turn/end',data:{turn:7}},{type:'turn/start',data:{turn:8}});
  assert.deepEqual(f.send(),{accepted:true,mode:'queue'});assert.deepEqual(f.calls,['queue']);
  assert.equal(f.agent.inbox.nextStep.length,0);assert.equal(f.agent.inbox.nextTurn.length,1);
});
test('a replaced Agent generation or revoked owner cannot accept a stale send',()=>{
  const f=hostFixture();const replaced={...f.agent};assert.notEqual(f.identity(replaced),f.instanceId);
  assert.equal(f.send({instanceId:f.identity(replaced)}).reason,'binding-changed');f.revoke();assert.equal(f.send().accepted,false);assert.equal(f.calls.length,0);
});
test('requestId replay is idempotent even after native removal; changed content is refused',()=>{
  const f=hostFixture();f.send();f.agent.inbox.nextStep.length=0;
  assert.deepEqual(f.send(),{accepted:true,mode:'existing'});assert.equal(f.send({text:'different'}).reason,'request-id-conflict');assert.deepEqual(f.calls,['steer']);
});
test('a long native log only reads the appended tail and remembers withdrawn request IDs', async () => {
  const f = hostFixture();
  f.events.unshift(...Array.from({ length: 5100 }, () => ({ type: 'turn/end', data: { turn: 6 } })));
  const reads = [];
  const { session } = f.agent;
  Object.defineProperties(session, {
    seq: { get: () => f.events.length },
    readEvents: { value: async (start, end) => {
      assert.ok(end - start <= 256);
      return f.events.slice(start, end).map((event, i) => { reads.push(start+i); return { ...event, seq: start+i }; });
    } },
    eventAt: { get: () => assert.fail('deprecated eventAt') },
    snapshotEvents: { get: () => assert.fail('native admission must not copy the log') },
  });
  await host.prepareDotIndex(session);
  assert.deepEqual(f.send(), { accepted: true, mode: 'steer' });
  assert.ok(reads.length >= 5100);
  const [admitted] = f.agent.inbox.nextStep.splice(0);
  const removalAt = f.events.length;
  f.events.push({ type: 'agent/inbox/spliced', data: { target: 'next-step', start: 0, removedCount: 1, inserted: [] } });

  reads.length = 0;
  assert.throws(() => f.send(), /not ready/, 'an event gap cannot admit a duplicate');
  for (const seq of [removalAt - 1, removalAt])
    host.observeDotEvent(session, { ...f.events[seq], seq });
  await host.prepareDotIndex(session);
  assert.deepEqual(f.send(), { accepted: true, mode: 'existing' });
  assert.deepEqual(reads, []);
  assert.ok(reads.length <= 6, `read ${reads.length} events for a single append`);
  reads.length = 0;
  assert.deepEqual(f.send({ text: 'changed' }), { accepted: false, reason: 'request-id-conflict' });
  assert.ok(reads.length <= 4, `read ${reads.length} events without an append`);
  assert.equal(admitted.source.rpcId, f.base.requestId);
  assert.deepEqual(f.calls, ['steer']);
  assert.equal(f.agent.inbox.nextStep.length, 0);
});
test('event array truncation and same-length replacement invalidate old Dot admissions', () => {
  const f = hostFixture();
  f.events.unshift(...Array.from({ length: 5100 }, () => ({ type: 'turn/end', data: { turn: 6 } })));
  const initialLength = f.events.length;
  const message = {
    source: { kind: 'user', rpcId: f.base.requestId },
    content: [{ type: 'text', text: f.base.text }],
  };
  f.events.push({ type: 'user/message', data: message });
  assert.deepEqual(f.send(), { accepted: true, mode: 'existing' });

  f.events.length = initialLength;
  assert.deepEqual(f.send({ text: 'after truncation' }), { accepted: true, mode: 'steer' });
  f.agent.inbox.nextStep.length = 0;
  // Retain the first event and length, but replace the old admission at the tail.
  f.agent.session.events = [...f.events.slice(0, -1), { type: 'agent/inbox/spliced', data: { inserted: [] } }];
  assert.equal(f.agent.session.events.length, f.events.length);
  assert.deepEqual(f.send({ text: 'after replacement' }), { accepted: true, mode: 'steer' });
  assert.deepEqual(f.calls, ['steer', 'steer']);
});
test('malformed native send cannot create an inbox occurrence',()=>{
  const f=hostFixture();for(const patch of [{requestId:'bad'},{text:'   '},{turn:undefined},{submittedAt:-1},{text:'x'.repeat(64001)}])assert.equal(f.send(patch).accepted,false);assert.deepEqual(f.calls,[]);
});
test('read-only Dot lookup distinguishes the exact inbox occurrence from session history', () => {
  const f = hostFixture();
  f.send({submittedAt: 42});
  const [message] = f.agent.inbox.nextStep;
  const {requestId} = f.base;
  assert.equal(message.source.powerpackSubmittedAt, 42);
  assert.equal(dotDeliveryStatus(requestId, f.events, f.agent.inbox).status, 'steering');
  assert.equal(dotDeliveryStatus(randomUUID(), f.events, f.agent.inbox).status, 'unconfirmed');
  const splice = data => ({type:'agent/inbox/spliced',data:{target:'next-step',start:0,...data}});
  const disk = [splice({inserted:[message]})];
  assert.equal(dotDeliveryStatus(requestId, disk).status, 'steering');
  disk.push(splice({removedCount:1,inserted:[]}));
  assert.equal(dotDeliveryStatus(requestId, disk).status, 'unconfirmed');
  disk.push({type:'user/message',data:message});
  assert.equal(dotDeliveryStatus(requestId, disk).status, 'recorded');
  assert.deepEqual(f.calls,['steer']);
});
test('recorded Dot delivery outranks both inbox stages, with newest records checked first', () => {
  const requestId = randomUUID();
  const message = { source: { kind: 'user', rpcId: requestId } };
  const inbox = { nextStep: [message], nextTurn: [message] };
  const history = Array.from({ length: 5100 }, () => ({ type: 'turn/end' }));
  const events = [...history, { type: 'user/message', data: message }];
  const tailFirst = new Proxy(events, {
    get(target, key, receiver) {
      assert.notEqual(key, '0', 'newest recorded receipt should return before reading the prefix');
      return Reflect.get(target, key, receiver);
    },
  });
  assert.deepEqual(dotDeliveryStatus(requestId, tailFirst, inbox), { status: 'recorded' });
  assert.deepEqual(dotDeliveryStatus(requestId, history, inbox), { status: 'steering' });
  inbox.nextStep.length = 0;
  assert.deepEqual(dotDeliveryStatus(requestId, history, inbox), { status: 'queued' });
  inbox.nextTurn.length = 0;
  assert.deepEqual(dotDeliveryStatus(requestId, history, inbox), { status: 'unconfirmed' });
});
test('stop and queue operations also reject replaced instance identity',async()=>{
  const f=hostFixture();await assert.rejects(dotTurnAction({agent:f.agent,controller:{cancel:()=>assert.fail('not allowed')},current:()=>true,instanceId:f.instanceId,request:{sessionId:'dot',instanceId:'old',turn:7,action:'stopTurn'}}),/binding changed/);
});
function browserFixture(){let draft='one',retired,abandoned=0;const calls=[],recovered=[],confirmed=[];const current=()=>true;const native={binding:{session:{beginSubmission(input){retired=input.onRetire;return {requestId:randomUUID(),abandon(){abandoned++;}};}}},editor:{state:{getSnapshot:()=>({phase:'plain',draft,attachmentIds:[],occurrences:[]})},setDraft:t=>draft=t}};
  return {native,current,calls,recovered,confirmed,retire:()=>retired?.({reason:'observed'}),draft:()=>draft,abandoned:()=>abandoned,start:send=>startFencedDotSend({native,current,fence:{instanceId:'i',turn:7},send:fields=>{calls.push(fields);return send(fields);},recover:(...args)=>recovered.push(args),confirm:id=>confirmed.push(id)})};}
test('fenced native send releases the input immediately and sends once',async()=>{const f=browserFixture();let resolve;assert.equal(f.start(()=>new Promise(r=>{resolve=r;})),true);assert.equal(f.draft(),'');assert.equal(f.calls.length,1);resolve({accepted:true,mode:'steer'});await flush();assert.equal(f.recovered.length,0);assert.equal(f.abandoned(),0);});
test('unknown send outcome preserves the native echo and recovery text without resending', async () => {
  const f = browserFixture();
  f.start(async () => { throw Error('disconnect'); });
  await flush();
  const [text, status, id, dismiss] = f.recovered[0];
  assert.equal(text, 'one');
  assert.equal(status, 'send-uncertain');
  assert.equal(id, f.calls[0].requestId);
  assert.equal(f.abandoned(), 0);
  dismiss();
  assert.equal(f.abandoned(), 1);
  assert.equal(f.calls.length, 1);
});
test('native observed delivery wins over a late RPC failure',async()=>{const f=browserFixture();let reject;f.start(()=>new Promise((_,r)=>{reject=r;}));f.retire();reject(Error('disconnect'));await flush();assert.equal(f.recovered.length,0);assert.equal(f.abandoned(),0);});
test('native fence allows lagged status poll (live turn >= fence.turn) and rejects stale client (live turn < fence.turn)',()=>{
  const s=f=>({getSnapshot:()=>({value:{dotDelivery:f}})});
  const fence={sessionId:'d',instanceId:'g',turn:7,running:true,fencedText:true};
  assert.equal(dotDeliveryFence(s(fence),'d',7),fence);
  assert.deepEqual(clone(dotDeliveryFence(s(fence),'d',8)),{...fence,turn:8});
  assert.equal(dotDeliveryFence(s(fence),'d',6),null);
  assert.equal(dotDeliveryFence(s({...fence,fencedText:false}),'d',7),null);
  assert.equal(dotDeliveryFence(s(fence),'e',7),null);
  const card={querySelector:()=>null};
  assert.equal(dotCanRouteOrdinary({phase:'plain',draft:'@file',occurrences:[{}],attachmentIds:[]},card),true);
});
test('recovery store assigns stable monotonic uids for React keys',()=>{
  const store=createDotRecoveryStore();
  store.add('d','first','send-uncertain','r1');
  store.add('d','second','send-rejected','r2');
  const [a,b]=store.get('d');
  assert.ok(Number.isInteger(a.uid) && Number.isInteger(b.uid) && b.uid > a.uid);
  store.remove('d',a);
  assert.equal(store.get('d')[0].uid, b.uid);
});
test('wing layout uses zero padding inset when collapsed and push width when open on wide screen',async()=>{
  const wlSource = inRepo ? extractDeclarations(await read('../lib/client.js'), ['createFrameScheduler', 'mountWingLayout']) : await read('../payload/wing-layout.js');
  const makeNode=(attrs={})=>{
    const classes=new Set(), styles=new Map(), listeners=new Map();
    const node={
      isConnected:true, hidden:false, dataset:{}, children:[], parentElement:null,
      clientWidth:1200, clientHeight:800,
      getClientRects:()=>[{width:1200,height:800}],
      getBoundingClientRect:()=>({right:1200}),
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
      style:{
        setProperty:(k,v)=>styles.set(k,v), getPropertyValue:k=>styles.get(k)||'', getPropertyPriority:()=>'',
        removeProperty:k=>styles.delete(k), _map:styles,
      },
      setAttribute:(k,v)=>node[k]=v,
      append:(...xs)=>{ for(const x of xs) node.children.push(x); },
      addEventListener:(e,fn)=>listeners.set(e,fn),
      removeEventListener:(e)=>listeners.delete(e),
      querySelectorAll:()=>[],
      contains:()=>true,
      ...attrs,
    };
    return node;
  };
  const seat=makeNode();
  const scroll=makeNode({contains:x=>x===seat});
  const body=makeNode({
    dataset:{conversationSession:'s1'},
    querySelectorAll:sel=>sel.includes('conversation-scroll')?[scroll]:sel.includes('composer-seat')?[seat]:[],
  });
  const wrapper=makeNode({querySelectorAll:sel=>sel.includes('conversation-content')?[body]:[]});
  const win={getComputedStyle:()=>({paddingInlineEnd:'0px',position:'relative'}),innerWidth:1400,addEventListener:()=>{},removeEventListener:()=>{}};
  const doc={body:{},documentElement:{},defaultView:win,querySelectorAll:()=>[]};
  const host=makeNode({ownerDocument:doc,parentElement:wrapper});
  const launch=makeNode(), drawer=makeNode({hidden:true}), collapse=makeNode({hidden:true}), resize=makeNode({hidden:true});
  const sidechat={getSnapshot:()=>({wingWidth:380}),setWingWidth:()=>{}};
  const mountWingLayout=vm.runInNewContext(wlSource+'\nmountWingLayout',{drawerStyle:{boxShadow:'none'},canvas:'#fff'});
  const layout=mountWingLayout(host,launch,drawer,collapse,resize,sidechat,'s1');
  layout.update(true);
  assert.equal(body.dataset.ppWingLayout,'closed');
  assert.equal(body.style._map.get('--pp-wing-inset'),'0px');
  assert.equal(body.style.paddingInlineEnd,'0px');
  drawer.hidden=false;
  layout.update(true);
  assert.equal(body.dataset.ppWingLayout,'push');
  assert.equal(body.style._map.get('--pp-wing-inset'),'380px');
  assert.equal(body.style.paddingInlineEnd,'380px');
  layout.dispose();
});
test('worker input evidence separates acceptance, committed context, pending and unknown',()=>{const msg=(id,parent='dot')=>({id,source:{kind:'agent-message',senderSessionId:parent},content:[{type:'text',text:'sensitive'}]});const a=msg('a'),b=msg('b'),c=msg('c'),foreign=msg('z','other');const state=project({session:{events:[{type:'agent/inbox/spliced',data:{inserted:[a,b,c,foreign]}},{type:'user/message',data:a}]},inbox:{nextTurn:[b],nextStep:[]}},'dot');assert.deepEqual(clone(state),{delivered:3,committed:1,pending:1,unconfirmed:1,rows:[{id:'a',state:'committed'},{id:'b',state:'pending'},{id:'c',state:'accepted'}],truncated:false});assert.doesNotMatch(JSON.stringify(state),/sensitive|foreign|read/);});
