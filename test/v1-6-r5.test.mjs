import { extractDeclarations } from './client-extract.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const s=await readFile(new URL('../lib/client.js',import.meta.url),'utf8');
const extract=(...names)=>extractDeclarations(s,names);
test('each Dot RPC dispatches while its predecessor is unconfirmed',async()=>{
 const id='fedcba98-7654-3210-9876-543210abcdef';
 const wait=Promise.withResolvers(), seen=[];
 const create=runInNewContext(extract('createDotNavigation')+'\ncreateDotNavigation',
   {validDotId:x=>x===id, NAMESPACE:'powerpack',AbortSignal});
 const dot=create({get:()=>({rpc:{call:async (_path,_method,{args:{request}})=>{
   if (request.action==='binding') return {ok:true,value:{dotSessionId:id}};
   seen.push(request.requestId);
   if (request.requestId==='A') await wait.promise;
   return {ok:true,value:{accepted:true}};
 }}})});
 await dot.binding(new AbortController().signal);
 const a=dot.sendFenced(id,{requestId:'A'},()=>true);
 const b=dot.sendFenced(id,{requestId:'B'},()=>true);
 assert.equal((await b).accepted,true);
 assert.deepEqual(seen,['A','B']);
 const failure=assert.rejects(a,/timeout/);
 wait.reject(Error('timeout'));
 await failure;
 assert.equal(dot.sendFenced(id,{requestId:'C'},()=>false).reason,'binding-changed');
 assert.deepEqual(seen,['A','B']);
});
test('native bubble seats keep send order through out-of-order inbox and transcript handoffs',()=>{
 const {dotPendingInputs,dotOrderedRows}=runInNewContext(extract('dotPendingInputs','dotOrderedRows')+'\n({dotPendingInputs,dotOrderedRows})');
 const a={requestId:'A',placement:'steering'},b={requestId:'B',placement:'steering'};
 const echo=id=>({source:{kind:'user',rpcId:id}});
 const inbox={'next-step':[echo('B')]};
 const rank=row=>({A:1,B:2})[row.requestId??row.source?.rpcId];
 const initial=dotPendingInputs([a,b],inbox,new Set());
 assert.deepEqual(Array.from(initial),[b,a]);
 assert.deepEqual(Array.from(dotOrderedRows(initial,rank)),[a,b]);
 const reply={kind:'assistant'};
 assert.deepEqual(Array.from(dotOrderedRows([echo('B'),reply,a],rank)),[a,reply,echo('B')]);
 assert.deepEqual(Array.from(dotOrderedRows([echo('B'),reply,echo('A')],rank)),[echo('A'),reply,echo('B')]);
});
test('literal email may steer and restore; a real native reference is not flattened',()=>{
 const {dotCanRoute,dotQueueText}=runInNewContext(extract('dotCanRouteOrdinary','dotCanRoute','dotQueueText')+'\n({dotCanRoute,dotQueueText})');
 const card={querySelector:()=>null},input={phase:'plain',draft:'name@example.com',attachmentIds:[],occurrences:[]};
 const item={source:{kind:'user'},content:[{type:'text',text:input.draft}]};
 assert.ok(dotCanRoute(input,card));assert.equal(dotQueueText(item),input.draft);
 assert.equal(dotCanRoute({...input,occurrences:[{}]},card),false);
 assert.equal(dotQueueText({...item,content:[...item.content,{type:'file'}]}),null);
});
test('handoff includes scoped title, user question, limited excerpts and evidence, without copying the whole reply',()=>{
 const f=runInNewContext(extract('sideHandoffBrief')+'\nsideHandoffBrief');
 const brief=f(k=>k+':','Actual title','uuid',[{role:'user',text:'question here'}],[{tool:'read'},{tool:'read'}],'- first point\n- second point\n- third point\nDo not include this\n'+'x'.repeat(3000));
 assert.match(brief,/Actual title/);assert.match(brief,/uuid/);assert.match(brief,/question here/);assert.match(brief,/• third point/);
 assert.match(brief,/handoffEvidence:read/);assert.doesNotMatch(brief,/Do not include this/);assert.ok(brief.length<1000);
});
