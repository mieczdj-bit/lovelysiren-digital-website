import test from 'node:test';
import assert from 'node:assert/strict';
import {gameName,groupItems,artworkPath,dateLabel} from '../staging/customer-ecosystem-011/view.js';
import {displayMetadata} from '../functions/src/portal-display.js';
import {productRegistry} from '../functions/src/admin-products.js';
const products=productRegistry();
test('registry metadata groups earned achievements and statistics by game',()=>{
 const cfg={achievements:{'rta.first':{gameId:'bingo'}},stats:{rta:{bingo:['wins']}}};
 const a=displayMetadata('achievements',{key:'rta.first'},cfg,products);
 assert.equal(a.gameId,'bingo');assert.equal(gameName(a,products),'Road Trip Arcade · Bingo');
 const s=displayMetadata('statistics',{key:'rta.bingo.wins'},cfg,products);
 assert.equal(s.statId,'wins');assert.equal(groupItems([a,s],products).size,1);
 assert.deepEqual(displayMetadata('statistics',{key:'rta.other.wins'},cfg,products),{});
 assert.deepEqual(displayMetadata('achievements',{key:'unknown.first'},cfg,products),{});
});
test('only approved local artwork paths are accepted',()=>{
 assert.equal(artworkPath('road-10.webp'),'/account/ecosystem-art/road-10.webp');
 assert.equal(artworkPath('future-game-achievement.webp'),'/account/ecosystem-art/future-game-achievement.webp');
 for(const value of ['../private.svg','https://example.com/a.svg','javascript:alert(1)','a.svg?x=1',null])assert.equal(artworkPath(value),null);
 assert.equal(dateLabel(null),'Date unavailable');
});
