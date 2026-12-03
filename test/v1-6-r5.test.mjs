import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
const s=await readFile(new URL('../lib/client.js',import.meta.url),'utf8');
const extract=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const serial=runInNewContext(extract('serialDotRequests','createDotNavigation')+'\nserialDotRequests');
test('three fast plain sends dispatch in submission order even while the first transport waits',async()=>{
 const wait=Promise.withResolvers(),seen=[];
 const run=serial(async n=>{seen.push(n);if(n===1)await wait.promise;return n});
 const sends=[run(1),run(2),run(3)];await tick();assert.deepEqual(seen,[1]);
 wait.resolve();assert.deepEqual(await Promise.all(sends),[1,2,3]);assert.deepEqual(seen,[1,2,3]);
});
test('unknown prior transport never causes waiting submissions to be sent automatically',async()=>{
 const wait=Promise.withResolvers(),seen=[];
 const run=serial(async n=>{seen.push(n);if(n===1)await wait.promise;return n});
 const a=run(1), b=run(2), c=run(3);const failure=assert.rejects(a,/offline/);
 wait.reject(Error('offline'));await failure;
 assert.equal((await b).reason,'predecessor-unconfirmed');assert.equal((await c).accepted,false);
 assert.deepEqual(seen,[1]);assert.equal(await run(4),4);
});
test('literal email may steer and restore; a real native reference is not flattened',()=>{
 const {dotCanRoute,dotQueueText}=runInNewContext(extract('dotSubmissionMode','dotDeliveryFence')+'\n({dotCanRoute,dotQueueText})');
 const card={querySelector:()=>null},input={phase:'plain',draft:'name@example.com',attachmentIds:[],occurrences:[]};
 const item={source:{kind:'user'},content:[{type:'text',text:input.draft}]};
 assert.ok(dotCanRoute(input,card));assert.equal(dotQueueText(item),input.draft);
 assert.equal(dotCanRoute({...input,occurrences:[{}]},card),false);
 assert.equal(dotQueueText({...item,content:[...item.content,{type:'file'}]}),null);
});
test('handoff includes scoped title, user question, limited excerpts and evidence, without copying the whole reply',()=>{
 const f=runInNewContext(extract('sideHandoffBrief','mountSideChat')+'\nsideHandoffBrief');
 const brief=f(k=>k+':','Actual title','uuid',[{role:'user',text:'question here'}],[{tool:'read'},{tool:'read'}],'- first point\n- second point\n- third point\nDo not include this\n'+'x'.repeat(3000));
 assert.match(brief,/Actual title/);assert.match(brief,/uuid/);assert.match(brief,/question here/);assert.match(brief,/• third point/);
 assert.match(brief,/handoffEvidence:read/);assert.doesNotMatch(brief,/Do not include this/);assert.ok(brief.length<1000);
});
