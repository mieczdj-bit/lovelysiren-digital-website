import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('RTA candidate advertises BLE, 5+5 Music Wheel and launch availability',()=>{
 const html=read('games/road-trip-arcade.html');
 assert.match(html,/Bluetooth Low Energy/);
 assert.match(html,/Music Wheel:<\/strong> 40 prompts, 5 plays per day, then a rewarded video for 5 more/);
 assert.match(html,/Coming at launch/);
 assert.doesNotMatch(html,/Available now|December 14|Music Wheel:<\/strong> 40 prompts, 3/);
});
test('privacy candidate is unpublished and published records remain unchanged',()=>{
 const draft=read('drafts/road-trip-arcade-privacy-012a.html'),published=read('games/road-trip-arcade-privacy.html');
 assert.match(draft,/Review Candidate/);assert.match(draft,/Bluetooth Low Energy/);
 assert.doesNotMatch(draft,/lovelysirenstudios@gmail.com/);
 assert.match(published,/lovelysirenstudios@gmail.com/);
 assert.match(read('legal/rta-privacy/v1.2/source.md'),/To be assigned upon approved publication/);
});
