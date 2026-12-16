export const WEBSITE_ACHIEVEMENTS=Object.freeze({
 'company.welcome-aboard':{title:'Welcome Aboard',description:'First authenticated website sign-in.',event:'sign-in',points:15,version:1,origin:'company',artwork:'welcome-aboard.svg'},
 'company.window-shopper':{title:'Window Shopper',description:'First authenticated visit to a company game page.',event:'game-page',points:15,version:1,origin:'company',artwork:'window-shopper.svg'},
 'company.the-achiever':{title:'The Achiever',description:'First authenticated visit to the achievements page.',event:'achievements-page',points:15,version:1,origin:'company',artwork:'the-achiever.svg'}
});
export const AVATARS=Object.freeze([
 ...Array.from({length:16},(_,i)=>({id:'cartoon-'+(i+1),collection:'cartoon',kind:'standard',artwork:'cartoon-'+(i+1)+'.webp'})),
 ...Array.from({length:10},(_,i)=>({id:'road-'+(i+1),collection:'road-trip-arcade',kind:'game',product:'rta',artwork:'road-'+(i+1)+'.webp'}))
]);
export const avatarById=(id,extra=[])=>[...AVATARS,...extra].find(a=>a.id===id);
export const approvedArtwork=(name,registered=[])=>typeof name==='string'&&(/^(welcome-aboard|window-shopper|the-achiever)\.svg$/.test(name)||registered.includes(name)||/^(cartoon-(?:[1-9]|1[0-6])|road-(?:[1-9]|10))\.webp$/.test(name));
export function achievementSnapshot(id,d,at){return {key:id,title:d.title||id,description:d.description||'',origin:d.origin||d.gameId||'company',artwork:d.artwork||null,definitionVersion:d.version||1,points:d.points,completedAt:at};}
