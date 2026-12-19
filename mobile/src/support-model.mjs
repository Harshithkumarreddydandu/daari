export function supportChannels({email,phone,url,privacy}={}){
 const text=value=>typeof value==='string'?value.trim():'';
 const address=text(email),number=text(phone);
 const https=value=>{try{const u=new URL(text(value));return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
 return {
  email:/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(address)?address:null,
  phone:/^\+[1-9]\d{7,14}$/.test(number)?number:null,
  url:https(url),privacy:https(privacy)
 };
}
export function supportReport({version,platform,os}){
 return `Daari support request\n\nApp: ${version}\nDevice: ${platform} ${os}\n\nWhat happened?\n\nWhat did you expect?\n\nSteps to reproduce:\n1. \n2. \n\nPlease remove personal details before sending. Do not include passwords, verification codes, exact locations or emergency/medical information.`;
}
