(async()=>{
 const $=id=>document.getElementById(id);
 try{
  const r=await fetch('/api/public-config',{cache:'no-store',redirect:'error'});if(!r.ok)throw Error();const data=await r.json();
  if(data.policyConfigured){$('policy-state').textContent='Effective '+data.effectiveDate+'. Operator: '+data.operatorName+'.';$('policy-state').classList.remove('warning')}
  else $('policy-state').textContent='Development notice: operator details or retention terms are incomplete. This service is not ready for a public store listing.';
  if(data.operatorName)$('operator').textContent='Operated by '+data.operatorName;
  if(data.retentionNotice&&$('retention'))$('retention').textContent=data.retentionNotice;
  if(typeof data.supportPhone==='string'&&/^\+[1-9]\d{7,14}$/.test(data.supportPhone)&&$('support-phone')){const a=$('support-phone');a.textContent='Support number: '+data.supportPhone;a.href='tel:'+data.supportPhone;a.hidden=false;$('contact-state').textContent='For support or privacy questions, contact:'}
  if(data.supportEmail&&$('support-email')){const a=$('support-email');a.textContent=data.supportEmail;a.href='mailto:'+encodeURIComponent(data.supportEmail).replace('%40','@');a.hidden=false;$('contact-state').textContent='For support or privacy questions, contact:'}
 }catch{$('policy-state').textContent='Operator information is temporarily unavailable. This development notice must be verified before release.'}
})();
