import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactPhone,splitContactPhone} from '../src/contact-phone.mjs';
import {readFileSync} from 'node:fs';
import {getCountries,getCountryCallingCode} from 'libphonenumber-js';
test('selected country prefixes numbers once and handles national trunk prefixes',()=>{
 assert.equal(contactPhone('IN','98765 43210'),'+919876543210');
 assert.equal(contactPhone('US','(202) 555-0123'),'+12025550123');
 assert.equal(contactPhone('GB','020 7946 0018'),'+442079460018');
 assert.equal(contactPhone('IT','02 36618 300'),'+390236618300');
 assert.equal(contactPhone('IN','+44 20 7946 0018'),'+442079460018');
});
test('editing and pasting international contacts restore country and national number without doubling codes',()=>{
 for(const [number,country]of [['+919876543210','IN'],['+12025550123','US'],['+442079460018','GB'],['+390236618300','IT']]){
  const parts=splitContactPhone(number);assert.equal(parts.country,country);assert.equal(contactPhone(parts.country,parts.national),number);
 }
 assert.deepEqual(splitContactPhone('9876543210'),{country:'IN',national:'9876543210'});
 for(const value of ['','123','112','call 2025550123','+12025550123;112','*123#'])assert.throws(()=>contactPhone('US',value));
});
test('offline dropdown includes all supported countries with metadata-matched calling codes',()=>{
 const rows=JSON.parse(readFileSync(new URL('../src/phone-countries.json',import.meta.url),'utf8'));
 assert.equal(rows.length,getCountries().length);assert.equal(new Set(rows.map(r=>r.code)).size,rows.length);
 for(const row of rows){assert.equal(row.callingCode,getCountryCallingCode(row.code));assert.ok(row.name.length>0)}
});
