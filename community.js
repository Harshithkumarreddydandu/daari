const feedbackForm=document.querySelector('#feedback-form');
fetch('/api/coverage').then(response=>{if(!response.ok)throw Error();return response.json()}).then(data=>{document.querySelector('#coverage-status').textContent=`${data.cities} city shortcuts across India · ${data.verifiedTransitFeeds} verified transit feeds connected.`}).catch(()=>{});
feedbackForm.addEventListener('submit',async event=>{
  event.preventDefault();const status=document.querySelector('#feedback-status'),button=feedbackForm.querySelector('button');button.disabled=true;status.textContent='Sending…';
  try{const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:document.querySelector('#feedback-category').value,message:document.querySelector('#feedback-message').value})});const data=await response.json();if(!response.ok)throw Error(data.error||'Could not send feedback.');status.textContent=data.message;feedbackForm.reset()}catch(error){status.textContent=error.message==='Failed to fetch'?'You appear to be offline. Try sending again when connected.':error.message}finally{button.disabled=false}
});

const sampleMode=new URLSearchParams(location.search).has('sample');
for(const button of document.querySelectorAll('.sample-only'))button.hidden=!sampleMode;
if(!active&&!sampleMode)view('map',false);
