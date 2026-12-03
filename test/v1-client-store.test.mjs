import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
function fixture(routes = {}) {
  const calls=[],timers=new Map(); let next=0;
  const body=source.slice(source.indexOf('function createSideChatStore(ctx)'),source.indexOf('const cardStyle ='));
  const envelope=(options={})=>({targetSessionId:'main',sideSessionId:'side:1',requestId:'one',running:false,messages:[],tools:[],...options});
  const store=runInNewContext('const NAMESPACE="powerpack";\n'+body+'\ncreateSideChatStore(ctx)',{
    ctx:{get:key=>key==='connection'?{rpc:{call:async(path,name,payload,signal)=>{
      assert.equal(path,'/api');const op=name.split('/').at(-1);const request=JSON.parse(JSON.stringify(payload.args.request??null));calls.push([op,request]);
      const defaults={sidechatSessions:()=>[{id:'main'},{id:'other'}],sidechatModels:()=>({groups:[]}),
        sidechatResolve:r=>({targetSessionId:r.targetSessionId,sideSessionId:null}),
        sidechatAsk:()=>envelope(),sidechatPoll:()=>envelope(),sidechatReset:r=>({accepted:true,targetSessionId:r.targetSessionId})};
      assert.ok(routes[op]||defaults[op],name);
      return {ok:true,value:await (routes[op]||defaults[op])(request,signal)};
    }}}:undefined},AbortController,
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
  await f.open();const ask=f.store.ask('one');f.store.close();settle(f.envelope());await ask;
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
