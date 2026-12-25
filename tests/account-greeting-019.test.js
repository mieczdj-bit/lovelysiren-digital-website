import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {customerName} from '../staging/customer-completion-012/shared.js';

test('welcome name uses the chosen display name before the permanent username',()=>{
 assert.equal(customerName({displayName:'Cockatiel 6119',companyUsername:'SongBird88'}),'Cockatiel 6119');
 assert.equal(customerName({displayName:'Player_5daccca2',companyUsername:'SongBird88'}),'SongBird88');
});

test('generated identity labels are hidden when no customer-facing name exists',()=>{
 assert.equal(customerName({displayName:'Player_5daccca2',companyUsername:'Siren_abcdef0123456789'}),null);
 assert.equal(customerName({displayName:'Siren_abcdef0123456789',companyUsername:'lsid_123'}),null);
});

test('account dashboard greets with a customer name and has a settings path when none is set',()=>{
 const source=readFileSync(new URL('../staging/customer-completion-012/dashboard.js',import.meta.url),'utf8');
 assert.match(source,/`Welcome, \$\{name\}!`/);
 assert.match(source,/Welcome back!/);
 assert.match(source,/Set a display name in Account Settings/);
 assert.doesNotMatch(source,/LovelySiren member/);
});
