import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
const schedulerSource = source.slice(source.indexOf('function createFrameScheduler('), source.indexOf('function installStyles('));

function animationFrames() {
  const pending = new Map();
  let id = 0;
  return {
    pending,
    win: {
      requestAnimationFrame(fn) { pending.set(++id, fn); return id; },
      cancelAnimationFrame(id) { pending.delete(id); },
    },
    flush() {
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback();
    },
  };
}

test('frame scheduler coalesces a burst and cancels pending callbacks on disposal', () => {
  const createFrameScheduler = runInNewContext(schedulerSource + '\ncreateFrameScheduler');
  const frames = animationFrames();
  let calls = 0;
  const scheduler = createFrameScheduler(frames.win, () => calls++);
  scheduler.schedule();
  scheduler.schedule();
  assert.equal(frames.pending.size, 1);
  frames.flush();
  assert.equal(calls, 1);

  scheduler.schedule();
  const late = [...frames.pending.values()][0];
  scheduler.cancel();
  assert.equal(frames.pending.size, 0);
  late();
  scheduler.schedule();
  frames.flush();
  assert.equal(calls, 1);
});

test('frame scheduler coalesces microtasks and skips callbacks after disposal', () => {
  const tasks = [];
  const createFrameScheduler = runInNewContext(schedulerSource + '\ncreateFrameScheduler', { queueMicrotask: fn => tasks.push(fn) });
  let calls = 0;
  const scheduler = createFrameScheduler(undefined, () => calls++);
  scheduler.schedule();
  scheduler.schedule();
  assert.equal(tasks.length, 1);
  tasks.shift()();
  assert.equal(calls, 1);
  scheduler.schedule();
  scheduler.cancel();
  tasks.shift()();
  assert.equal(calls, 1);
});

test('hero placeholder narrows its scope, discards its own writes and restores detached and current inputs', () => {
  const original = 'Native prompt', replacement = 'Chat prompt';
  const tasks = [];
  let observer;
  class MutationObserver {
    targets = new Map();
    records = [];
    drained = 0;
    constructor(callback) { this.callback = callback; observer = this; }
    observe(node, options) { this.targets.set(node, options); }
    disconnect() { this.targets.clear(); this.records = []; }
    takeRecords() {
      const records = this.records.splice(0);
      this.drained += records.length;
      return records;
    }
    deliver() {
      if (this.records.length) this.callback(this.records.splice(0));
    }
  }
  function composer() {
    const attributes = new Map([['aria-label', original], ['data-placeholder', original]]);
    let value = original;
    const editor = {
      getAttribute: key => attributes.get(key),
      setAttribute(key, value) { attributes.set(key, value); observer.records.push({ type: 'attributes' }); },
    };
    const text = {
      nodeType: 3,
      get data() { return value; },
      set data(next) { value = next; observer.records.push({ type: 'characterData' }); },
    };
    const hint = { childNodes: [text], firstChild: text };
    const card = { querySelector: selector => selector === '[data-composer-placeholder]' ? hint : editor };
    return { bar: { querySelector: () => card }, editor, text };
  }
  const first = composer();
  let currentBar = null;
  const hero = { querySelector: () => currentBar };
  const placeholderSource = source.slice(source.indexOf('function adaptHeroPlaceholder('), source.indexOf('function BlankModes('));
  const adapt = runInNewContext(schedulerSource + '\n' + placeholderSource + '\nadaptHeroPlaceholder', {
    MutationObserver, queueMicrotask: fn => tasks.push(fn),
  });
  const dispose = adapt(hero, original, replacement);
  assert.equal(observer.targets.get(hero).subtree, true, 'deep fallback while the composer bar is missing');

  currentBar = first.bar;
  observer.records.push({ type: 'childList' });
  observer.deliver();
  observer.records.push({ type: 'childList' });
  observer.deliver();
  assert.equal(tasks.length, 1);
  tasks.shift()();
  assert.equal(observer.targets.get(hero).subtree, undefined, 'only direct children are watched outside the bar');
  assert.equal(observer.targets.get(first.bar).subtree, true);
  assert.equal(first.editor.getAttribute('aria-label'), replacement);
  assert.equal(first.text.data, replacement);
  assert.equal(observer.drained, 2, 'ARIA and text writes are taken before observer delivery');
  observer.deliver();
  assert.equal(tasks.length, 0);

  const second = composer();
  currentBar = second.bar;
  observer.records.push({ type: 'childList' });
  observer.deliver();
  tasks.shift()();
  assert.equal(observer.targets.has(first.bar), false);
  assert.equal(first.editor.getAttribute('aria-label'), original);
  assert.equal(first.text.data, original);
  assert.equal(second.editor.getAttribute('aria-label'), replacement);
  assert.equal(second.text.data, replacement);

  observer.records.push({ type: 'childList' });
  observer.deliver();
  dispose();
  tasks.shift()();
  assert.equal(observer.targets.size, 0);
  assert.equal(second.editor.getAttribute('aria-label'), original);
  assert.equal(second.text.data, original);
});

function fixture(routes = {}) {
  const calls=[],timers=new Map(); let next=0;
  const body=source.slice(source.indexOf('function createSideChatStore(ctx)'),source.indexOf('const cardStyle ='));
  const envelope=(options={})=>({targetSessionId:'main',sideSessionId:'side:1',requestId:'one',running:false,messages:[],tools:[],...options});
  const store=runInNewContext('const NAMESPACE="powerpack";\n'+body+'\ncreateSideChatStore(ctx)',{
    ctx:{get:key=>key==='connection'?{rpc:{call:async(path,name,payload,signal)=>{
      assert.equal(path,'/api');const op=name.split('/').at(-1);const request=JSON.parse(JSON.stringify(payload.args.request??null));calls.push([op,request]);
      const defaults={sidechatSessions:()=>[{id:'main'},{id:'other'}],sidechatModels:()=>({groups:[]}),
        sidechatResolve:r=>({targetSessionId:r.targetSessionId,sideSessionId:null}),
        sidechatAsk:()=>envelope({accepted:true}),sidechatPoll:()=>envelope(),sidechatReset:r=>({accepted:true,targetSessionId:r.targetSessionId})};
      assert.ok(routes[op]||defaults[op],name);
      return {ok:true,value:await (routes[op]||defaults[op])(request,signal)};
    }}}:undefined},AbortController,AbortSignal,
    setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),
  });
  const open=async()=>{store.bind('main',{title:'A'});store.authorize('owner');await store.open()};
  const fire=async()=>{const [key,fn]=[...timers.entries()][0];timers.delete(key);fn();await tick()};
  return {store,calls,timers,open,fire,envelope};
}
test('explicit binding resolves before sending, polls only exact instance, and collapse does not delete it',async()=>{
  let count=0;const f=fixture({sidechatPoll:()=>f.envelope({running:++count===1,messages:[{role:'assistant',text:count===1?'partial':'complete'}]})});
  await f.open();assert.equal(f.store.getSnapshot().target,'main');await f.store.ask('progress?');
  assert.deepEqual(f.calls.find(([x])=>x==='sidechatAsk')[1],{targetSessionId:'main',sideSessionId:null,expectedRequestId:null,prompt:'progress?'});
  assert.equal(f.store.getSnapshot().messages[0].text,'partial');await f.fire();
  assert.equal(f.store.getSnapshot().messages[0].text,'complete');
  f.store.close();assert.equal(f.store.getSnapshot().open,false);assert.equal(f.store.getSnapshot().id,'side:1');
  assert.equal(f.calls.some(([m])=>m==='sidechatClose'),false);
});
test('late admission after collapse stays on host; reopening resolves to that exact instance without resending',async()=>{
  let settle,started=false;
  const f=fixture({sidechatAsk:()=>new Promise(r=>{settle=x=>{started=true;r(x)}}),
    sidechatResolve:r=>started?f.envelope({messages:[{role:'assistant',text:'late'}]}):({targetSessionId:r.targetSessionId,sideSessionId:null})});
  await f.open();const ask=f.store.ask('one');f.store.close();settle(f.envelope({accepted:true}));await ask;
  assert.equal(f.store.getSnapshot().open,false);
  await f.store.open();assert.equal(f.store.getSnapshot().messages[0].text,'late');
  assert.equal(f.calls.filter(([m])=>m==='sidechatAsk').length,1);
});
test('revoked authority forgets private drafts, and no-sidechat binding never sends main-session followup',async()=>{
  const f=fixture();await f.open();f.store.setDraft('private');f.store.authorize(null);
  await f.store.ask('cannot send');assert.equal(f.store.getSnapshot().draft,'');assert.equal(f.store.getSnapshot().open,false);
  assert.ok(f.calls.every(([m])=>m.startsWith('sidechat')));assert.equal(f.calls.some(([m])=>m==='sidechatAsk'),false);
});
test('switching conversations aborts old poll; late events cannot overwrite another draft',async()=>{
  let signal;
  const f=fixture({sidechatPoll:(_r,s)=>new Promise((_,reject)=>{signal=s;s.addEventListener('abort',()=>reject(s.reason),{once:true})})});
  await f.open();const sending=f.store.ask('A question');await tick();f.store.bind('other',{title:'B'});await sending;
  assert.ok(signal.aborted);await tick();f.store.setDraft('B draft');
  assert.equal(f.store.getSnapshot().target,'other');assert.equal(f.store.getSnapshot().draft,'B draft');
  assert.equal(f.store.getSnapshot().messages.length,0);
  f.store.close();assert.equal(f.timers.size,0);
});
test('model reset is guarded by instance and request and preserves private unsent draft',async()=>{
  const provider='proxy:one',id='family/name:v2',model=JSON.stringify([provider,id]);
  const f=fixture({sidechatModels:()=>({groups:[{id:provider,models:[{id}]}]}),
    sidechatPoll:()=>f.envelope({messages:[{role:'assistant',text:'previous'}]})});
  await f.open();await f.store.ask('old question');f.store.setDraft('new draft');
  await f.store.selectModel('unknown');assert.equal(f.store.getSnapshot().modelKey,'');
  await f.store.selectModel(model);
  assert.deepEqual(f.calls.find(([m])=>m==='sidechatReset')[1],{targetSessionId:'main',sideSessionId:'side:1',requestId:'one'});
  assert.equal(f.store.getSnapshot().id,null);assert.equal(f.store.getSnapshot().draft,'new draft');
  assert.equal(f.store.getSnapshot().modelKey,model);assert.equal(f.store.getSnapshot().messages.length,0);
});
test('Stop waits for the next Ask receipt and uses its exact binding once', async () => {
  const ask = Promise.withResolvers();
  const stop = Promise.withResolvers();
  const f = fixture({
    sidechatResolve: () => f.envelope(),
    sidechatAsk: () => ask.promise,
    sidechatPoll: () => f.envelope({ requestId: 'two', running: true }),
    sidechatStop: () => stop.promise,
  });
  await f.open();
  const sending = f.store.ask('next question');
  assert.equal(f.store.getSnapshot().sending, true);
  assert.equal(f.store.getSnapshot().canStop, false);
  await f.store.stopTurn();
  await f.store.ask('duplicate click');
  assert.equal(f.calls.filter(([method]) => method === 'sidechatStop').length, 0);
  assert.equal(f.calls.filter(([method]) => method === 'sidechatAsk').length, 1);
  ask.resolve(f.envelope({ accepted: true, requestId: 'two', messages: undefined }));
  await sending;
  assert.equal(f.store.getSnapshot().canStop, true);
  const stopping = f.store.stopTurn();
  await f.store.stopTurn();
  assert.deepEqual(f.calls.filter(([method]) => method === 'sidechatStop'), [
    ['sidechatStop', { targetSessionId: 'main', sideSessionId: 'side:1', requestId: 'two' }],
  ]);
  stop.resolve(f.envelope({ requestId: 'two', stopped: true }));
  await stopping;
  assert.equal(f.store.getSnapshot().canStop, false);
});
test('an unconfirmed Ask is retained separately while Resolve displays the actual running turn', async () => {
  const ask = Promise.withResolvers();
  let remote;
  const f = fixture({
    sidechatResolve: r => remote && r.targetSessionId === 'main' ? remote : { targetSessionId: r.targetSessionId, sideSessionId: null },
    sidechatAsk: () => ask.promise,
  });
  await f.open();
  const sending = f.store.ask('unconfirmed question');
  f.store.bind('other');
  await tick();
  f.store.setDraft('other draft');
  remote = f.envelope({ requestId: 'other-window', running: true });
  f.store.bind('main');
  await tick();
  assert.equal(f.store.getSnapshot().canStop, false);
  ask.reject(new DOMException('timeout', 'TimeoutError'));
  await sending;
  assert.equal(f.store.getSnapshot().notice, 'uncertain');
  assert.equal(f.store.getSnapshot().recovery[0].text, 'unconfirmed question');
  assert.equal(f.store.getSnapshot().draft, '');
  assert.equal(f.store.getSnapshot().requestId, 'other-window');
  assert.equal(f.store.getSnapshot().canStop, true);
  assert.equal(f.calls.filter(([method]) => method === 'sidechatAsk').length, 1);
  assert.equal(f.calls.filter(([method]) => method === 'sidechatStop').length, 0);
  f.store.bind('other');
  assert.equal(f.store.getSnapshot().draft, 'other draft');
});
test('switching away after the receipt and back ignores an old poll frame', async () => {
  const poll = Promise.withResolvers();
  let remote;
  const f = fixture({
    sidechatResolve: r => remote && r.targetSessionId === 'main' ? remote : { targetSessionId: r.targetSessionId, sideSessionId: null },
    sidechatAsk: () => f.envelope({ accepted: true, running: true }),
    sidechatPoll: () => poll.promise,
  });
  await f.open();
  const sending = f.store.ask('question in A');
  await tick();
  assert.equal(f.store.getSnapshot().canStop, true);
  f.store.setDraft('draft A');
  f.store.bind('other');
  await tick();
  f.store.setDraft('draft B');
  assert.equal(f.store.getSnapshot().requestId, null);
  remote = f.envelope({ requestId: 'two', messages: [{ role: 'assistant', text: 'new response' }] });
  f.store.bind('main');
  await tick();
  poll.resolve(f.envelope({ running: true, messages: [{ role: 'assistant', text: 'old frame' }] }));
  await sending;
  assert.equal(f.store.getSnapshot().requestId, 'two');
  assert.equal(f.store.getSnapshot().messages[0].text, 'new response');
  assert.equal(f.store.getSnapshot().draft, 'draft A');
  assert.equal(f.store.getSnapshot().canStop, false);
  f.store.bind('other');
  assert.equal(f.store.getSnapshot().draft, 'draft B');
});
