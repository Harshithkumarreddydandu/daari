import {parsePhoneNumberFromString} from 'libphonenumber-js';
/** @param {import('libphonenumber-js').CountryCode} country @param {string} input */
export function contactPhone(country,input){
 const text=input.trim();
 if(!text||!/^\+?[\d\s().-]+$/.test(text))throw Error('Enter a valid phone number.');
 const phone=parsePhoneNumberFromString(text,country);
 if(!phone||!phone.isPossible())throw Error('Check the phone number and selected country code.');
 return phone.number;
}
/** @param {string} input @param {import('libphonenumber-js').CountryCode} fallback */
export function splitContactPhone(input,fallback='IN'){
 const parsed=input.trim().startsWith('+')?parsePhoneNumberFromString(input):undefined;
 if(parsed?.country)return {country:parsed.country,national:String(parsed.nationalNumber)};
 return {country:fallback,national:input};
}
