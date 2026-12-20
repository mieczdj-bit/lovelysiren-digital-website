// Company IDs remain stable while artwork uses the Road Trip Arcade filenames.
const badges=['Sports car','Camper','Route 66','Bingo','Scavenger hunt','License plate','Music wheel','Roadblock','ABC','Trophy'];
export const AVATAR_GALLERY=Object.freeze([
 ...Array.from({length:16},(_,i)=>Object.freeze({id:`cartoon-${i+1}`,label:`Cartoon portrait ${i+1}`,image:`portrait-${i+1}.webp`,kind:'standard'})),
 ...badges.map((label,i)=>Object.freeze({id:`road-${i+1}`,label,image:`badge-${i+1}.webp`,kind:'game'}))
]);
export function availableAvatars({rtaOpened=false}={}){
 return AVATAR_GALLERY.filter(a=>a.kind==='standard'||a.kind==='game'&&rtaOpened);
}
