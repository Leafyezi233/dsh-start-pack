import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
async function loadStore(rpc) {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const start = source.indexOf('function createSideChatStore(ctx)');
  const end = source.indexOf('const cardStyle =', start);
  assert.ok(start >= 0 && end > start);
  const timers = new Map();
  let next = 0;
  const store = runInNewContext('const NAMESPACE = "powerpack";\n' + source.slice(start, end) + '\ncreateSideChatStore(ctx)', {
    ctx: { get: key => key === 'connection' ? { rpc: { call: rpc } } : undefined },
    AbortController,
    setTimeout: fn => { timers.set(++next, fn); return next; },
    clearTimeout: id => timers.delete(id),
  });
  return { store, timers };
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('classic client opens, sends only sidechat RPCs, polls incrementally, then closes',async()=>{const calls=[],polls=[{running:true,messages:[{role:'assistant',text:'partial'}],tools:[]},{running:false,messages:[{role:'assistant',text:'complete'}],tools:[{tool:'read',state:'complete'}]}];const {store,timers}=await loadStore(async(path,method,payload)=>{assert.equal(path,'/api');calls.push([method,plain(payload)]);switch(method){case 'powerpack/sidechatSessions':return {ok:true,value:[{id:'main',preset:'pp-build'}]};case 'powerpack/sidechatAsk':return {ok:true,value:{sideSessionId:'side:1'}};case 'powerpack/sidechatPoll':return {ok:true,value:polls.shift()};case 'powerpack/sidechatClose':return {ok:true,value:true};default:assert.fail(method);}});let updates=0;const unsubscribe=store.subscribe(()=>updates++);await store.open();assert.equal(store.getSnapshot().target,'main');await store.ask('progress?');assert.equal(store.getSnapshot().busy,true);assert.equal(store.getSnapshot().messages[0].text,'partial');assert.deepEqual(calls[1],["powerpack/sidechatAsk",{args:{request:{targetSessionId:'main',prompt:'progress?'}}}]);const [key,fn]=[...timers.entries()][0];timers.delete(key);fn();await tick();assert.equal(store.getSnapshot().busy,false);assert.equal(store.getSnapshot().messages[0].text,'complete');await store.close();assert.equal(store.getSnapshot().open,false);assert.equal(calls.at(-1)[0],'powerpack/sidechatClose');assert.ok(updates>3);unsubscribe();store.dispose();});
test('closing while admission is in flight disposes late sidecar and does not resurrect UI',async()=>{let settle;const calls=[];const {store}=await loadStore(async(_p,method,payload)=>{calls.push([method,plain(payload)]);if(method.endsWith('Sessions'))return {ok:true,value:[{id:'main'}]};if(method.endsWith('Ask'))return new Promise(resolve=>settle=resolve);if(method.endsWith('Close'))return {ok:true,value:true};assert.fail(method);});await store.open();const pending=store.ask('question');await tick();await store.close();settle({ok:true,value:{sideSessionId:'late'}});await pending;assert.equal(store.getSnapshot().open,false);assert.equal(store.getSnapshot().id,null);assert.deepEqual(calls.at(-1),['powerpack/sidechatClose',{args:{request:{sideSessionId:'late'}}}]);});
test('client rejects unauthorized gateway and never sends main-session followup',async()=>{const calls=[];const {store}=await loadStore(async(_p,method)=>{calls.push(method);return {ok:false};});await store.open();assert.equal(store.getSnapshot().phase,'offline');await store.ask('ignored');assert.deepEqual(calls,['powerpack/sidechatSessions']);const a=store.claim('header'),b=store.claim('overlay');assert.equal(store.getSnapshot().location,'overlay');b();assert.equal(store.getSnapshot().location,'header');a();assert.equal(store.getSnapshot().location,'page');await store.close();});

test('closing aborts the in-flight poll and disposes the live companion', async () => {
  let pollSignal;
  const methods = [];
  const { store, timers } = await loadStore(async (_path, method, _payload, signal) => {
    methods.push(method.split('/')[1]);
    if (method.endsWith('Sessions')) return { ok: true, value: [{ id: 'main' }, { id: 'other' }] };
    if (method.endsWith('Ask')) return { ok: true, value: { sideSessionId: 'side:1' } };
    if (method.endsWith('Close')) return { ok: true, value: true };
    assert.ok(method.endsWith('Poll'));
    pollSignal = signal;
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  });
  await store.refresh();
  assert.deepEqual(methods, []);
  await store.open();
  const asking = store.ask('progress?');
  await tick();
  await store.select('other');
  assert.equal(store.getSnapshot().target, 'main');
  const closing = store.close();
  assert.equal(pollSignal.aborted, true);
  await Promise.all([asking, closing]);
  assert.deepEqual(methods, ['sidechatSessions', 'sidechatAsk', 'sidechatPoll', 'sidechatClose']);
  assert.equal(timers.size, 0);
  assert.equal(store.getSnapshot().phase, 'idle');
});
