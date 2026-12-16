export const PRODUCTS = [
 {id:"road-trip-arcade",serviceId:"rta",name:"Road Trip Arcade",description:"Seven road-trip games for passengers, families and friends.",platforms:["android"],publication:"coming-soon",website:"/games/road-trip-arcade.html",storeLinks:{},icon:"/assets/brand/icon-48.png",active:true}
];
export const productById = id => PRODUCTS.find(p=>p.id===id && p.active);
// Registry identifiers remain stable when a product is retired.
export const productRegistry = () => PRODUCTS.map(p=>({...p,platforms:[...p.platforms],storeLinks:{...p.storeLinks}}));

