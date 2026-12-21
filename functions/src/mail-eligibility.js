import {PRODUCTS} from './admin-products.js';

export function mailActive(m,now){
 return !!m&&['published','scheduled'].includes(m.status)&&Number.isFinite(m.publishedAt)&&m.publishedAt<=now&&
  Number.isFinite(m.data?.expiresAt)&&m.data.expiresAt>now;
}
export function mailEligible(a,{account=null,record=null,products=[],purchases=[],product=null}={}){
 if(!a)return false;
 if(a.kind==='all')return true;
 if(a.kind==='account')return !!account&&a.accountId===account;
 if(a.kind==='products')return Array.isArray(a.products)&&a.products.some(p=>products.includes(p)&&(!product||p===product));
 if(a.kind==='created')return !!record&&Number.isFinite(record.createdAt)&&record.createdAt>=a.from&&record.createdAt<=a.to;
 if(a.kind==='entitlements')return !!account&&purchases.some(p=>p.state==='active'&&(!product||p.product===PRODUCTS.find(g=>g.id===product)?.serviceId||p.product===product)&&a.skus?.includes(p.product+':'+p.sku));
 return false;
}
export function linkedMailProducts(index){return PRODUCTS.filter(p=>p.active&&index?.[p.serviceId||p.id]).map(p=>p.id);}
