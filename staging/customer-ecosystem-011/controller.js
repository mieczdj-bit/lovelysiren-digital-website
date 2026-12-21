import {element,renderOverview,renderAchievements,renderStatistics} from './view.js';
export function createDashboard(root,status,call){
 let generation=0,controller;
 function clear(){generation++;controller?.abort();controller=new AbortController();root.replaceChildren();status.textContent='';return generation;}
 async function pages(kind,signal){
  const items=[],seen=new Set();let after;
  do{
   const page=await call('customer.ecosystem-read.v1',{section:kind,...(after?{after}:{})},signal);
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
   let state;
   try{state=await call('customer.ecosystem-read.v1',{section:'summary'},signal);}
   catch{
    const profile=await call('profile.read.v1',{},signal);
    if(current!==generation)return;
    renderOverview(root,{...profile,balance:null,ownedAvatars:[],availableStandardAvatars:(profile.avatars||[]).filter(a=>/^cartoon-(?:[1-9]|1[0-6])$/.test(a.id))});
    status.textContent='Ecosystem records are unavailable until customer read access is approved.';
    return;
   }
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
