// Store IDs are external identifiers. Ledger ownership uses the stable internal SKU.
export const RTA_PLAY_CATALOG = Object.freeze({
  road_trip_arcade_expanded_content: Object.freeze({sku:'rta.base-content', purchaseOptionId:'buy'}),
  road_trip_arcade_christmas_theme: Object.freeze({sku:'rta.theme-holiday', purchaseOptionId:'buy'}),
});
export const RTA_SKUS = Object.freeze(Object.values(RTA_PLAY_CATALOG).map(p=>p.sku));

// Trusted backends may send the canonical SKU or the verified store product ID.
// Store-ID assertions must include the verified purchase option.
export function canonicalPurchaseSku(product, sku, option) {
  if(product!=='rta')return sku;
  if(RTA_SKUS.includes(sku))return option===undefined||option==='buy'?sku:null;
  const entry=Object.hasOwn(RTA_PLAY_CATALOG,sku)?RTA_PLAY_CATALOG[sku]:null;
  return entry&&option===entry.purchaseOptionId?entry.sku:null;
}
