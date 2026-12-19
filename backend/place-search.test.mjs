import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlaceSearch} from '../place-search.mjs';
const places=JSON.parse(readFileSync(new URL('../data/india-places.json',import.meta.url),'utf8'));
const search=createPlaceSearch(places);
test('real dataset supports historical names, local scripts, and misspellings',()=>{
 assert.equal(search('Mumbai')[0].name,'Mumbai');
 assert.equal(search('Bombay')[0].name,'Mumbai');
 assert.equal(search('Hyderbad')[0].name,'Hyderabad');
 assert.equal(search('Bangalore')[0].name,'Bengaluru');
 assert.equal(search('मुंबई')[0].name,'Mumbai');
 assert.equal(search('unlisted village').length,0);
 assert.equal(search('x'.repeat(121)).length,0);
 assert.ok(search('').length<=40);
});
test('dataset has unique IDs, finite coordinates and provenance',()=>{
 assert.ok(places.length>3000);
 assert.equal(new Set(places.map(p=>p.id)).size,places.length);
 for(const p of places){assert.ok(Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90);assert.ok(Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180)}
 const metadata=JSON.parse(readFileSync(new URL('../data/india-places.metadata.json',import.meta.url),'utf8'));
 assert.equal(metadata.records,places.length);assert.equal(metadata.sha256.length,64);
});
