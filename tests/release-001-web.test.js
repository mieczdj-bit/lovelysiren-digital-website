import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('published RTA page retains approved release messaging',()=>{
 const html=read('games/road-trip-arcade.html');
 assert.match(html,/Coming Soon/);
 assert.match(html,/Android First/);
 assert.match(html,/\$6\.99/);
 assert.doesNotMatch(html,/December 14, 2026/);
});
test('privacy candidate is unpublished and published records remain unchanged',()=>{
 const draft=read('drafts/road-trip-arcade-privacy-012a.html'),published=read('games/road-trip-arcade-privacy.html');
 assert.match(draft,/Review Candidate/);assert.match(draft,/Bluetooth Low Energy/);
 assert.doesNotMatch(draft,/lovelysirenstudios@gmail.com/);
 assert.match(published,/lovelysirenstudios@gmail.com/);
 assert.match(read('legal/rta-privacy/v1.2/source.md'),/To be assigned upon approved publication/);
});
