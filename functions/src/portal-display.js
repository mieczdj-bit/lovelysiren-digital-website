import {RTA_STATISTICS} from './statistic-aggregation.js';
// Project only earned records. Registry metadata is descriptive and never grants access.
export function displayMetadata(kind,value,config,products){
 const product=products.find(p=>value.key?.startsWith((p.serviceId||p.id)+'.'));
 if(!product)return {};
 const productId=product.serviceId||product.id;
 if(kind==='achievements'){
  const definition=config.achievements?.[value.key];
  return {productId,productName:product.name,...(definition?.gameId?{gameId:definition.gameId}:{})};
 }
 if(kind==='statistics'){
  if(productId==='rta'&&value.key?.startsWith('rta.lifetime.')){const statId=value.key.slice('rta.lifetime.'.length),d=RTA_STATISTICS[statId];if(d)return {productId,productName:product.name,gameId:'lifetime',statId};}
  const games=config.stats?.[productId]||{};
  for(const [gameId,stats] of Object.entries(games))for(const stat of stats){
   if(value.key===productId+'.'+gameId+'.'+stat)return {productId,productName:product.name,gameId,statId:stat};
  }
 }
 return {};
}
