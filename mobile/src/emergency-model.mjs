/** @typedef {{id:string,name:string,phone:string,primary:boolean}} EmergencyContact */
/** @typedef {{name:string,bloodGroup:string,allergies:string,notes:string,shareLocation:boolean,shareMedical:boolean,autoCallPrimary:boolean}} EmergencyProfile */
/** @typedef {{latitude:number,longitude:number,accuracy:number|null,timestamp:number}} EmergencyLocation */
/** @typedef {{id:string,type:string,createdAt:number,deadline:number,status:'countdown'|'activated'|'cancelled'|'resolved',location:EmergencyLocation|null,events:{at:number,status:string}[]}} EmergencyIncident */
export const emergencyDefaults=()=>({contacts:/** @type {EmergencyContact[]} */([]),profile:{name:'',bloodGroup:'',allergies:'',notes:'',shareLocation:false,shareMedical:false,autoCallPrimary:false},incidents:/** @type {EmergencyIncident[]} */([])});
export function emergencyPhone(value){const p=String(value).replace(/[\s()-]/g,'');if(!/^\+?[0-9]{7,15}$/.test(p))throw Error('Enter a valid phone number with country code.');return p}
export function emergencyProfile(input){return {name:String(input?.name||'').trim().slice(0,100),bloodGroup:['','A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown'].includes(input?.bloodGroup)?input.bloodGroup:'',allergies:String(input?.allergies||'').trim().slice(0,200),notes:String(input?.notes||'').trim().slice(0,300),shareLocation:input?.shareLocation===true,shareMedical:input?.shareMedical===true,autoCallPrimary:input?.autoCallPrimary===true}}
export function emergencyContacts(input){
 if(!Array.isArray(input)||input.length>10)throw Error('Save up to ten trusted contacts.');
 const ids=new Set(),phones=new Set();
 const contacts=input.map(c=>{if(!c||typeof c.id!=='string'||!/^[\w-]{1,80}$/.test(c.id)||ids.has(c.id))throw Error('Invalid contact reference.');ids.add(c.id);const phone=emergencyPhone(c.phone);if(phones.has(phone))throw Error('This number is already saved.');phones.add(phone);return {id:c.id,name:String(c.name||'Trusted contact').trim().slice(0,100),phone,primary:c.primary===true}});
 const primary=contacts.find(c=>c.primary)?.id||contacts[0]?.id;return contacts.map(c=>({...c,primary:c.id===primary}));
}
/** @returns {EmergencyLocation|null} */
export function emergencyLocation(fix,now=Date.now()){
 const c=fix?.coords;if(!Number.isFinite(now)||!c||!Number.isFinite(c.latitude)||Math.abs(c.latitude)>90||!Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||!Number.isFinite(fix.timestamp)||fix.timestamp<=0||fix.timestamp>now+5000)return null;
 return {latitude:c.latitude,longitude:c.longitude,timestamp:fix.timestamp,accuracy:Number.isFinite(c.accuracy)&&c.accuracy>=0?c.accuracy:null};
}
/** @returns {EmergencyIncident} */
export function emergencyCreate(id,type='manual',seconds=5,now=Date.now()){
 if(typeof id!=='string'||!/^[\w-]{1,80}$/.test(id)||!['manual','medical','accident','unsafe','possible-accident'].includes(type)||!Number.isFinite(seconds)||seconds<0||seconds>60)throw Error('Invalid emergency incident.');
 return {id,type,createdAt:now,deadline:now+seconds*1000,status:'countdown',location:null,events:[{at:now,status:'countdown'}]};
}
/** @param {EmergencyIncident} incident @param {'activate'|'cancel'|'resolve'} action @returns {EmergencyIncident} */
export function emergencyTransition(incident,action,now=Date.now()){
 let status=incident.status;
 if(action==='activate'&&status==='countdown'&&now>=incident.deadline)status='activated';
 if(action==='cancel'&&status==='countdown')status='cancelled';
 if(action==='resolve'&&status==='activated')status='resolved';
 return status===incident.status?incident:{...incident,status,events:[...incident.events,{at:now,status}]};
}
/** @param {EmergencyIncident} incident @param {EmergencyProfile} profile */
export function emergencyText(incident,profile,now=Date.now(),language='en'){
 const telugu=language==='te';
 const reason=incident.type==='accident'?(telugu?'ప్రమాదం జరిగిందని తెలియజేస్తున్నాను. ':'An accident has been reported. '):incident.type==='possible-accident'?(telugu?'ప్రమాదం జరిగి ఉండవచ్చని ఫోన్ గుర్తించింది; ఇంకా నిర్ధారణ కాలేదు. ':'Possible accident detected by the phone; not confirmed. '):'';
 const recordedAt=Number.isFinite(incident.createdAt)&&Number.isFinite(new Date(incident.createdAt).getTime())?new Date(incident.createdAt).toISOString():'Time unavailable';
 const pin=profile.shareLocation&&incident.location?emergencyLocation({coords:incident.location,timestamp:incident.location.timestamp},now):null;
 const lines=[reason+(telugu?`అత్యవసరం: ${profile.name||'నాకు'} సహాయం కావాలి. దయచేసి ఫోన్ చేయండి.`:`Emergency: ${profile.name||'I'} may need help. Please call and coordinate emergency assistance.`),`Incident: ${incident.id} · ${incident.type} · ${recordedAt}`];
 if(pin){const p=pin;lines.push(`${now-p.timestamp>120000?'LAST KNOWN LOCATION':'Location'}: https://www.google.com/maps?q=${p.latitude},${p.longitude}`,`Recorded: ${new Date(p.timestamp).toISOString()} · age ${Math.max(0,Math.floor((now-p.timestamp)/1000))}s · accuracy ${p.accuracy===null?'unknown':`±${Math.round(p.accuracy)} m`}`)}else lines.push('Location not included.');
 if(profile.shareMedical){lines.push('User-provided medical details (unverified):');if(profile.bloodGroup)lines.push(`Blood group: ${profile.bloodGroup}`);if(profile.allergies)lines.push(`Allergies: ${profile.allergies}`);if(profile.notes)lines.push(`Notes: ${profile.notes}`)}
 if(pin)lines.push(telugu?'ఈ పిన్ రికార్డ్ చేసిన సమయానికి చెందినది; ఇది లైవ్ ట్రాకింగ్ లింక్ కాదు.':'This pin is a recorded location snapshot, not a live tracking link.');
 return lines.join('\n');
}
/** @returns {ReturnType<typeof emergencyDefaults>} */
export function emergencyParse(raw){
 const empty=emergencyDefaults();try{const v=JSON.parse(raw||'null');if(!v||typeof v!=='object')return empty;const contacts=emergencyContacts(v.contacts||[]);const incidents=Array.isArray(v.incidents)?v.incidents.filter(i=>i&&typeof i.id==='string'&&/^[\w-]{1,80}$/.test(i.id)&&['manual','medical','accident','unsafe','possible-accident'].includes(i.type)&&Number.isFinite(i.createdAt)&&i.createdAt>0&&Number.isFinite(i.deadline)&&i.deadline>=i.createdAt&&i.deadline-i.createdAt<=60000&&['countdown','activated','cancelled','resolved'].includes(i.status)&&Array.isArray(i.events)).slice(0,20).map(i=>({...i,location:i.location?emergencyLocation({coords:i.location,timestamp:i.location.timestamp}):null,events:i.events.filter(e=>e&&Number.isFinite(e.at)&&typeof e.status==='string').slice(0,10)})):[];return {contacts,profile:emergencyProfile(v.profile),incidents}}catch{return empty}
}

function emergencyCallCandidate(state,id,now){
 const incident=state.incidents.find(i=>i.id===id);
 const contact=state.contacts.find(c=>c.primary)||state.contacts[0];
 if(!state.profile.autoCallPrimary||!contact||incident?.status!=='activated'||!Number.isFinite(now)||!Number.isFinite(incident.deadline)||now<incident.deadline||now-incident.deadline>120000)return null;
 return contact;
}
/** Reserve one contact-call attempt before opening a phone activity. Never retry silently. */
export function reserveEmergencyCall(state,id,now=Date.now()){
 const contact=emergencyCallCandidate(state,id,now),incident=state.incidents.find(i=>i.id===id);
 if(!contact||incident.events.some(e=>e.status==='contact-call-reserved'))return {state,contact:null};
 return {contact,state:{...state,incidents:state.incidents.map(i=>i.id===id?{...i,events:[...i.events,{at:now,status:'contact-call-reserved'}]}:i)}};
}
/** Recheck consent, current primary contact and incident after asynchronous native permission checks. */
export function reservedEmergencyCallContact(state,id,phone,now=Date.now()){
 const contact=emergencyCallCandidate(state,id,now),incident=state.incidents.find(i=>i.id===id);
 return contact&&contact.phone===phone&&incident.events.some(e=>e.status==='contact-call-reserved')?contact:null;
}
