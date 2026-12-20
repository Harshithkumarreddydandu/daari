import {emergencyPhone,emergencyText} from './emergency-model.mjs';
/** Prepare one explicit SMS draft; never sends a message or starts an incident. */
export function emergencySmsDraft(state,recipient,platform='android',now=Date.now(),language='en'){
 const incident=state.incidents.find(i=>['countdown','activated'].includes(i.status));
 if(!incident)throw Error('Activate SOS first, then review the message.');
 const phone=emergencyPhone(recipient.phone),message=emergencyText(incident,state.profile,now,language);
 return {phone,name:String(recipient.name||'Selected recipient').slice(0,100),incidentId:incident.id,message,sharing:{location:state.profile.shareLocation,medical:state.profile.shareMedical},url:`sms:${phone}${platform==='ios'?'&':'?'}body=${encodeURIComponent(message)}`};
}
export function emergencySmsDraftAllowed(state,draft){
 return state.incidents.some(i=>i.id===draft.incidentId&&['countdown','activated'].includes(i.status))&&(!draft.sharing.location||state.profile.shareLocation)&&(!draft.sharing.medical||state.profile.shareMedical);
}
