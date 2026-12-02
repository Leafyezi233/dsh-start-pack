import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isAbsolute } from 'node:path';
import { effectivePreset } from './sandbox-pin.js';
export const name='powerpack-fs-observation';
export const inject=['ppRuntime'];
const INTENTS=new Set(['fs/write-intent','fs/edit-intent','fs/delete-intent']);
// Adapt only the optional observation plugin's documented event registration.
// The actual observation state, decisions, version checks, filesystem provider
// and OS sandbox stay native. Other sessions retain the default native policy.
export function installNativeObservation(ctx,native,runtime){
  if(typeof native?.apply!=='function'||typeof ctx.on!=='function'||typeof ctx.effect!=='function')throw new Error('Native observation policy unavailable');
  const registrations=[],effects=[];
  const adapter={on(event,handler,...options){if(typeof handler!=='function'||(!INTENTS.has(event)&&event!=='fs/observed'))throw new Error('Unknown native observation contract');registrations.push([event,handler,options]);},effect(fn,...options){effects.push([fn,options]);}};
  const result=native.apply(adapter);
  if(result?.then)throw new Error('Unsupported asynchronous native observation setup');
  if(!['fs/write-intent','fs/edit-intent','fs/observed'].every(event=>registrations.some(r=>r[0]===event)))throw new Error('Incomplete native observation hooks');
  const shouldDisable=actor=>{
    const agent=actor?.agent;
    return agent?.session&&effectivePreset(agent)?.startsWith('pp-')&&runtime.feature('fsObservation')===false;
  };
  for(const [fn,options] of effects)ctx.effect(fn,...options);
  for(const [event,handler,options] of registrations){
    if(INTENTS.has(event))ctx.on(event,async function(target,actor,next){
      const agent=actor?.agent;
      if(agent?.session&&(runtime.isManaged(agent.session.id)||effectivePreset(agent)?.startsWith('pp-'))){
        const fs=agent.ctx.get('fs');
        if(typeof fs?.processPath!=='function')throw new Error('Powerpack cannot verify native write target');
        const resolved=fs.processPath(target);
        if(typeof resolved!=='string'||!isAbsolute(resolved))throw new Error('Powerpack cannot verify native absolute write target');
        const denial=runtime.guard({agent,name:event==='fs/delete-intent'?'delete':event==='fs/edit-intent'?'edit':'write',arguments:{file_path:resolved}});
        if(denial)throw new Error(denial);
      }
      if(shouldDisable(actor)&&typeof next==='function')return next();
      return handler.call(this,target,actor,next);
    },...options);
    else ctx.on(event,handler,...options);
  }
  runtime.setCapability?.('fsObservationToggle',true);
  ctx.effect(()=>()=>runtime.setCapability?.('fsObservationToggle',false));
}
export async function apply(ctx){
  const requireHost=createRequire(ctx.get('profileContext')?.installAnchor??import.meta.url);
  const native=await import(pathToFileURL(requireHost.resolve('@deepseek-ai/dsh-fs-observation-policy')).href);
  installNativeObservation(ctx,native,ctx.get('ppRuntime'));
}
