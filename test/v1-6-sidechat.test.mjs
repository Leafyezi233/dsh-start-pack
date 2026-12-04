import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { setImmediate as flush } from 'node:timers/promises';

// In the repository, test the actual integrated module. In the delivery bundle,
// exercise the exact replacement function with a minimal observation fixture.
let createSideChatManager, client;
try { await readFile(new URL('../lib/sidechat.js', import.meta.url)); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
const inRepo = await readFile(new URL('../lib/sidechat.js', import.meta.url)).then(() => true, () => false);
if (inRepo) {
  ({ createSideChatManager } = await import('../lib/sidechat.js'));
  client = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  client = client.slice(client.indexOf('function createSideChatStore(ctx)'), client.indexOf('const cardStyle = {', client.indexOf('function createSideChatStore(ctx)')));
} else {
  const payload = await readFile(new URL('../payload/sidechat-manager.js', import.meta.url), 'utf8');
  const imports = `import { randomUUID } from 'node:crypto';\nconst sideChatObservation = snapshot => ({meta:{hashes:{}},payload:snapshot});\nconst encodeSideChatObservation = JSON.stringify;\nconst redactText=(s,n)=>String(s??'').slice(0,n);\n`;
  ({ createSideChatManager } = await import('data:text/javascript;base64,' + Buffer.from(imports + payload).toString('base64')));
  client = await readFile(new URL('../payload/sidechat-store.js', import.meta.url), 'utf8');
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function fixture(options = {}, extra = {}) {
  let now = 0, count = 0, allowed = true;
  const jobs = new Map(), disposed = [];
  const adapter = {
    authorize: async (actor,target) => allowed && actor === 'owner' && ['A','B','C'].includes(target),
    policy: () => ({mode:'read-only', approval:'never'}),
    create: async opts => ({ ...opts, number: ++count }),
    snapshot: async () => ({messages: [], tools: [], events: [], text:'fixture'}),
    run: async (handle, text, append) => { const job = deferred(); jobs.set(handle.id, { ...job, append, text }); append('first'); await job.promise; },
    cancel: async handle => { jobs.get(handle.id)?.resolve(); return true; },
    dispose: async handle => { disposed.push(handle.id); jobs.get(handle.id)?.resolve(); },
    validateModel: async () => true,
    ...extra,
  };
  const manager = createSideChatManager(adapter, { now: () => now, ...options });
  const ask = (target, prompt='question', opts={}) => manager.ask('owner', {targetSessionId:target,prompt,...opts});
  return {manager,ask,jobs,disposed, count:()=>count, tick:n=>{now+=n;}, revoke:()=>{allowed=false;}};
}
test('resolve creates nothing; concurrent first asks share one logical instance', async () => {
  const f=fixture(); assert.equal((await f.manager.resolve('owner',{targetSessionId:'A'})).sideSessionId,null);
  assert.equal(f.count(),0);
  const [a,b]=await Promise.all([f.ask('A','first'),f.ask('A','second')]);
  assert.equal(a.sideSessionId,b.sideSessionId); assert.equal(a.requestId,b.requestId);
  assert.deepEqual([a.accepted,b.accepted].sort(),[false,true]); assert.equal(f.count(),1);
  await f.manager.dispose();
});
test('A/B independent; actor and target mismatch denied on poll, close and ask', async () => {
  const f=fixture(); const a=await f.ask('A'), b=await f.ask('B'); assert.notEqual(a.sideSessionId,b.sideSessionId);
  await assert.rejects(f.manager.poll('owner',a.sideSessionId,'B'),/mismatch/);
  await assert.rejects(f.manager.poll('other',a.sideSessionId,'A'),/unknown/);
  await assert.rejects(f.manager.close('owner',a.sideSessionId,'B'),/mismatch/);
  await assert.rejects(f.ask('B','bad',{sideSessionId:a.sideSessionId}),/mismatch/);
  await f.manager.dispose();
});
test('poll does not renew idle lifetime; explicit reopen does', async () => {
  const f=fixture({idleMs:10}); const a=await f.ask('A'); await flush(); f.jobs.get(a.sideSessionId).resolve(); await flush();
  f.tick(6); await f.manager.poll('owner',a.sideSessionId,'A'); f.tick(4);
  await assert.rejects(f.manager.poll('owner',a.sideSessionId,'A'),/expired/);
  const b=await f.ask('A'); await flush(); f.jobs.get(b.sideSessionId).resolve(); await flush();
  f.tick(8); await f.manager.resolve('owner',{targetSessionId:'A',touch:true}); f.tick(3);
  assert.equal((await f.manager.resolve('owner',{targetSessionId:'A'})).sideSessionId,b.sideSessionId);
  await f.manager.dispose();
});
test('quota never evicts active work; frees expired idle slot', async () => {
  const f=fixture({idleMs:10,maxSessions:1}); const a=await f.ask('A'); await flush(); f.tick(20);
  await assert.rejects(f.ask('B'),/quota/); assert.deepEqual(f.disposed,[]);
  f.jobs.get(a.sideSessionId).resolve(); await flush(); f.tick(10);
  const b=await f.ask('B'); assert.notEqual(a.sideSessionId,b.sideSessionId); assert.deepEqual(f.disposed,[a.sideSessionId]);
  await f.manager.dispose();
});
test('native stop is turn-fenced and keeps the logical instance', async () => {
  const f=fixture(); const a=await f.ask('A'); await flush();
  const req={targetSessionId:'A',sideSessionId:a.sideSessionId,requestId:a.requestId};
  await assert.rejects(f.manager.stop('owner',{...req,requestId:'old'}),/turn mismatch/);
  const stopped=await f.manager.stop('owner',req); assert.equal(stopped.reset,false); await flush();
  const snapshot=await f.manager.poll('owner',a.sideSessionId,'A'); assert.equal(snapshot.running,false); assert.equal(snapshot.stopped,true);
  const next=await f.ask('A','next',{sideSessionId:a.sideSessionId}); assert.equal(next.sideSessionId,a.sideSessionId); assert.notEqual(next.requestId,a.requestId);
  await assert.rejects(f.manager.stop('owner',req),/turn mismatch/); await f.manager.dispose();
});
test('unsupported cancel retires the instance, preserving old response and fencing callbacks', async () => {
  const f=fixture({}, {cancel:async()=>false}); const a=await f.ask('A'); await flush(); const old=f.jobs.get(a.sideSessionId);
  const result=await f.manager.stop('owner',{targetSessionId:'A',sideSessionId:a.sideSessionId,requestId:a.requestId});
  assert.equal(result.reset,true); assert.equal(result.running,false); old.append('late');
  assert.equal(result.messages.at(-1).text,'first'); assert.equal((await f.manager.resolve('owner',{targetSessionId:'A'})).sideSessionId,null);
  await f.manager.dispose();
});
test('revoked authorization cannot poll or resolve and sweep disposes handle', async () => {
  const f=fixture(); const a=await f.ask('A'); f.revoke();
  await assert.rejects(f.manager.poll('owner',a.sideSessionId,'A'),/denied/);
  await assert.rejects(f.manager.resolve('owner',{targetSessionId:'A'}),/denied/);
  await f.manager.sweep(); assert.deepEqual(f.disposed,[a.sideSessionId]); await f.manager.dispose();
});
function storeFixture() {
  const requests=[], remote=new Map(); let gate;
  const store = vm.runInNewContext(client + '\ncreateSideChatStore', {NAMESPACE:'powerpack',AbortController,AbortSignal,setTimeout:()=>1,clearTimeout:()=>{}})({get:()=>({rpc:{call:async(_,method,{args})=>{
    const name=method.split('/').at(-1), r=args.request; requests.push([name,r]);
    if (name==='sidechatSessions') return {ok:true,value:[{id:'A',title:'Alpha',route:{provider:'p',model:'m'}},{id:'B',title:'Beta',route:{provider:'p',model:'m'}}]};
    if (name==='sidechatModels') return {ok:true,value:{groups:[]}};
    if (name==='sidechatResolve') return {ok:true,value:remote.get(r.targetSessionId)??{targetSessionId:r.targetSessionId,sideSessionId:null}};
    if (name==='sidechatAsk') { const row={targetSessionId:r.targetSessionId,sideSessionId:'id-'+r.targetSessionId,requestId:'turn',modelKey:'',running:false,messages:[{role:'assistant',text:'answer '+r.targetSessionId}],tools:[]}; remote.set(r.targetSessionId,row); if(gate) await gate.promise; return {ok:true,value:{...row,accepted:true}}; }
    if (name==='sidechatPoll') return {ok:true,value:remote.get(r.targetSessionId)};
    return {ok:false};
  }}})});
  return {store,requests,remote,hold:()=>{gate=deferred(); return gate;}};
}
test('frontend drafts are per-session; late ask receipt never bleeds to another session', async () => {
  const {store,requests,hold}=storeFixture(); store.authorize('owner'); store.bind('A'); await store.open();
  assert.equal(store.getSnapshot().phase,'ready'); store.setDraft('draft A');
  store.bind('B'); await flush(); assert.equal(store.getSnapshot().draft,''); store.setDraft('draft B');
  store.bind('A'); await flush(); assert.equal(store.getSnapshot().draft,'draft A');
  const gate=hold(); const asking=store.ask('question A'); store.bind('B'); await flush();
  gate.resolve(); await asking; assert.equal(store.getSnapshot().target,'B'); assert.equal(store.getSnapshot().messages.length,0); assert.equal(store.getSnapshot().draft,'draft B');
  store.bind('A'); await flush(); assert.equal(store.getSnapshot().messages.at(-1).text,'answer A');
  store.close(); assert.equal(requests.some(([name])=>name==='sidechatClose'),false);
  await store.open(); assert.equal(store.getSnapshot().messages.at(-1).text,'answer A');
  store.authorize(null); assert.equal(store.getSnapshot().messages.length,0); assert.equal(store.getSnapshot().draft,''); store.dispose();
});

test('explicit first-send and stale request fences refuse a second window after prior completion', async()=>{
  const f=fixture();const a=await f.ask('A','first',{sideSessionId:null,expectedRequestId:null});await flush();f.jobs.get(a.sideSessionId).resolve();await flush();
  const stale=await f.ask('A','late',{sideSessionId:null,expectedRequestId:null});assert.equal(stale.accepted,false);assert.equal(stale.requestId,a.requestId);
  const next=await f.ask('A','next',{sideSessionId:a.sideSessionId,expectedRequestId:a.requestId});assert.equal(next.accepted,true);
  const wrong=await f.ask('A','late again',{sideSessionId:a.sideSessionId,expectedRequestId:a.requestId});assert.equal(wrong.accepted,false);await f.manager.dispose();
});
test('model reset is compare-and-close and never creates a replacement', async()=>{
  const f=fixture();const a=await f.ask('A');await flush();f.jobs.get(a.sideSessionId).resolve();await flush();
  const mismatch=await f.manager.reset('owner',{targetSessionId:'A',sideSessionId:a.sideSessionId,requestId:'stale'});assert.equal(mismatch.accepted,false);assert.equal(f.disposed.length,0);
  const reset=await f.manager.reset('owner',{targetSessionId:'A',sideSessionId:a.sideSessionId,requestId:a.requestId});assert.equal(reset.accepted,true);assert.equal(f.count(),1);assert.equal((await f.manager.resolve('owner',{targetSessionId:'A'})).sideSessionId,null);await f.manager.dispose();
});
test('failed native disposal keeps quota reserved until confirmed cleanup', async()=>{
  let fail=true;const f=fixture({maxSessions:1,idleMs:10},{dispose:async()=>{if(fail)throw Error('dispose unavailable');}});
  const a=await f.ask('A');await flush();f.jobs.get(a.sideSessionId).resolve();await flush();f.tick(20);
  await assert.rejects(f.ask('B'),/quota/);assert.equal(f.count(),1);fail=false;await f.manager.sweep();const b=await f.ask('B');assert.notEqual(b.sideSessionId,a.sideSessionId);await f.manager.dispose();
});
test('frontend preserves expired history while a replacement conversation starts',async()=>{
  const {store,remote}=storeFixture();store.authorize('owner');store.bind('A');await store.open();await store.ask('old');assert.equal(store.getSnapshot().messages.length,1);remote.delete('A');await store.refresh();assert.equal(store.getSnapshot().archive.length,1);assert.equal(store.getSnapshot().notice,'expired');await store.ask('new');assert.equal(store.getSnapshot().messages.length,2);assert.equal(store.getSnapshot().archive.length,1);store.dispose();
});
test('authorization domain changes clear old private drafts and display history',async()=>{
  const {store}=storeFixture();store.authorize('owner@domain-A');store.bind('A');await store.open();await store.ask('old');store.setDraft('private A');store.authorize('owner@domain-B');assert.equal(store.getSnapshot().draft,'');assert.equal(store.getSnapshot().messages.length,0);store.dispose();
});
