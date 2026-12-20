import {element,renderOverview,renderAchievements,renderStatistics} from './view.js';
export function createDashboard(root,status,call){
 let generation=0,controller;
 function clear(){generation++;controller?.abort();controller=new AbortController();root.replaceChildren();status.textContent='';return generation;}
 async function pages(kind,signal){
  const items=[],seen=new Set();let after;
  do{
   const page=await call('portal.features-page.v1',{kind,...(after?{after}:{})},signal);
   items.push(...page.items);after=page.next;
   if(after&&seen.has(after))throw Error('Invalid page cursor');
   if(after)seen.add(after);
   if(seen.size>100)throw Error('Too many results');
  }while(after);
  return items;
 }
 async function load(){
  const current=clear(),signal=controller.signal;
  status.textContent='Loading ecosystem information…';
  try{
   const state=await call('portal.account.v1',{},signal);
   if(current!==generation)return;
   status.textContent='';renderOverview(root,state);
   const achievements=element('div'),statistics=element('div');root.append(achievements,statistics);
   const fetchSection=async(node,kind,render)=>{
    try{const items=await pages(kind,signal);if(current===generation)render(node,items,state.products||[]);}
    catch{if(current===generation)node.replaceChildren(element('p',kind==='statistics'?'Statistics are unavailable.':'Achievements are unavailable.'));}
   };
   await Promise.all([fetchSection(achievements,'achievements',renderAchievements),fetchSection(statistics,'statistics',renderStatistics)]);
  }catch{
   if(current===generation){root.replaceChildren();status.textContent='Ecosystem information is unavailable right now. Please try again later.';}
  }
 }
 return {load,clear};
}
