import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {AVATAR_GALLERY,availableAvatars} from '../functions/src/avatar-gallery.js';
import {AVATARS} from '../functions/src/ecosystem-catalog.js';
test('gallery artwork matches the company catalog and is bundled WebP',()=>{
 assert.equal(AVATAR_GALLERY.length,26);assert.equal(new Set(AVATAR_GALLERY.map(a=>a.id)).size,26);
 for(const a of AVATAR_GALLERY){assert.ok(AVATARS.some(v=>v.id===a.id&&v.kind===a.kind));
  const image=readFileSync(new URL('../assets/avatars/'+a.image,import.meta.url));
  assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');}
});
test('game avatars require a verified RTA launch while standard portraits are available',()=>{
 assert.equal(availableAvatars().length,16);
 assert.equal(availableAvatars({rtaOpened:true}).length,26);
});
