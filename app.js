import {stops,places,journeyState,planJourney} from './route.mjs';
import {readStored,writeStored,validProgress,cleanHistory} from './storage.mjs';
const $=selector=>document.querySelector(selector);
let storage;try{storage=window.localStorage}catch{}
let selected=null,active=null,position=0,currentView='plan';
const settings=readStored(storage,'daari-settings',{});
let alerts=settings?.alerts!==false,telugu=settings?.telugu===true;
const storedSaved=readStored(storage,'daari-saved',[]);
let saved=Array.isArray(storedSaved)?[...new Set(storedSaved.filter(name=>places.some(place=>place.name===name)))]:[];
let history=cleanHistory(readStored(storage,'daari-history',[]));
const origin=$('#origin');
for(const [index,name] of stops.entries()){
  const option=document.createElement('option');option.value=index;option.textContent=name;origin.append(option);
}
function toast(message){
  const element=$('#toast');element.textContent=message;element.hidden=false;
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>element.hidden=true,4200);
}
function save(key,value){const success=writeStored(storage,key,value);if(!success)toast('Browser storage is unavailable. Changes will last only while this tab is open.');return success}
function persistSettings(){save('daari-settings',{alerts,telugu})}
function persistJourney(){
  save('daari-journey',active?{start:active.start,destination:active.destination,position,startedAt:active.startedAt}:null);
  $('#resume').hidden=!active||currentView==='journey';
  if(active)$('#resume-label').textContent=`Continue to ${active.name}`;
}
function syncSettings(){
  $('#alerts').classList.toggle('on',alerts);$('#alerts').setAttribute('aria-checked',String(alerts));
  $('#language').textContent=telugu?'అ  Telugu':'అ  English';
  $('#language').setAttribute('aria-label',`Voice language: ${telugu?'Telugu':'English'}. Switch to ${telugu?'English':'Telugu'}`);
}
function view(name,focus=true){
  if(name==='journey'&&!active)return;
  currentView=name;
  $('#welcome').hidden=name!=='plan';
  for(const item of ['plan','saved','guide','history','journey','map'])$('#'+item+'-view').hidden=item!==name;
  document.querySelectorAll('.nav').forEach(button=>{
    const isActive=button.dataset.view===name;button.classList.toggle('active',isActive);
    if(isActive)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  });
  if(name==='map')initIndiaMap();
  if(name==='saved')renderSaved();
  if(name==='history')renderHistory();
  if(name==='journey')renderJourney();
  $('#resume').hidden=!active||name==='journey';
  if(focus){const heading=$('#'+name+'-view').querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest',behavior:'smooth'})}}
}
document.querySelectorAll('.nav').forEach(button=>button.onclick=()=>view(button.dataset.view));
$('.brand').onclick=event=>{event.preventDefault();view('plan')};
$('#resume').onclick=()=>view('journey');
$('#explore-india').onclick=()=>view('map');
function validatePlanner(){
  const same=selected&&selected.end===Number(origin.value);
  $('#find').disabled=!selected||same;
  $('#planner-error').textContent=same?'Choose a destination different from your starting stop.':'';
  $('#destination').setAttribute('aria-invalid',String(Boolean(same)));
}
origin.onchange=()=>{$('#results').hidden=true;validatePlanner()};
function choose(place){
  selected=place;$('#destination').value=place.name;$('#suggestions').replaceChildren();
  $('#results').hidden=true;validatePlanner();
}
for(const place of [places[6],places[5],places[3]]){
  const button=document.createElement('button');button.className='chip';button.textContent=place.name;button.onclick=()=>choose(place);$('#chips').append(button);
}
$('#swap').onclick=()=>{
  if(!selected){toast('Choose a destination first to swap stops.');return}
  const previousOrigin=Number(origin.value);origin.value=String(selected.end);choose(places[previousOrigin]);
};
$('#destination').oninput=()=>{
  selected=null;validatePlanner();$('#results').hidden=true;
  const query=$('#destination').value.trim().toLowerCase();$('#suggestions').replaceChildren();
  if(!query)return;
  const matches=places.filter(place=>(place.name+' '+place.area).toLowerCase().includes(query));
  if(!matches.length){const empty=document.createElement('p');empty.className='empty';empty.textContent='No sample stop found. Try NIMS, Paradise or Begumpet.';$('#suggestions').append(empty)}
  for(const place of matches){
    const button=document.createElement('button');button.className='search-item';button.textContent=place.icon+'  '+place.name+' — '+place.area;
    button.onclick=()=>{choose(place);$('#destination').focus()};$('#suggestions').append(button);
  }
};
$('#destination').onkeydown=event=>{
  if(event.key==='Escape')$('#suggestions').replaceChildren();
  if(event.key==='Enter'){event.preventDefault();$('#suggestions button')?.click()}
  if(event.key==='ArrowDown'){event.preventDefault();$('#suggestions button')?.focus()}
};
$('#suggestions').onkeydown=event=>{
  const buttons=[...$('#suggestions').querySelectorAll('button')],index=buttons.indexOf(document.activeElement);
  if(event.key==='Escape'){$('#suggestions').replaceChildren();$('#destination').focus()}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const next=index+(event.key==='ArrowDown'?1:-1);if(next<0)$('#destination').focus();else buttons[Math.min(next,buttons.length-1)]?.focus()}
};
$('#alerts').onclick=()=>{alerts=!alerts;syncSettings();persistSettings();if(!alerts&&'speechSynthesis'in window)speechSynthesis.cancel();toast(alerts?'Stop alerts enabled':'Stop alerts disabled')};
$('#language').onclick=()=>{telugu=!telugu;syncSettings();persistSettings();if(currentView==='journey')renderJourney();toast(telugu?'Telugu voice selected. Availability depends on your device.':'English voice selected.')};
$('#locate').onclick=()=>{
  if(!navigator.geolocation){toast('Location is not supported in this browser.');return}
  $('#locate').disabled=true;toast('Checking your location…');
  navigator.geolocation.getCurrentPosition(result=>{
    $('#locate').disabled=false;const notice=$('#notice');notice.hidden=false;
    notice.textContent=`Location received (±${Math.round(result.coords.accuracy)} m). Select your starting stop manually; nearby route matching is not connected yet.`;
  },()=>{$('#locate').disabled=false;toast('Location unavailable. You can still explore the sample route.')},{timeout:10000,maximumAge:60000});
};
function toggleSave(place){saved=saved.includes(place.name)?saved.filter(name=>name!==place.name):[...saved,place.name];save('daari-saved',saved);return saved.includes(place.name)}
$('#find').onclick=()=>{
  if(!selected)return;
  const place=selected;let route;
  try{route=planJourney(Number(origin.value),place.end)}catch(error){toast(error.message);return}
  const result=$('#results');result.hidden=false;
  result.innerHTML=`<div class="card route-card"><div class="route-top"><div><span class="badge">SAMPLE ROUTE · NOT A LIVE SERVICE</span><h2 tabindex="-1">${stops[route.start]} → ${place.name}</h2><p class="muted">${route.intervals} stop intervals · arrival time unavailable</p></div><button class="secondary" id="save" aria-pressed="${saved.includes(place.name)}">${saved.includes(place.name)?'♥ Saved':'♡ Save'}</button></div><div class="route-stops">${route.stops.map(stop=>`<span>${stop}</span>`).join('')}</div><div class="sample-banner"><p>Illustrative route. Bus number, boarding side and final walking directions are not verified. Do not use this sample to travel.</p></div><button class="primary" id="start">Try journey simulator <span>→</span></button></div>`;
  $('#save').onclick=()=>{const isSaved=toggleSave(place);$('#save').textContent=isSaved?'♥ Saved':'♡ Save';$('#save').setAttribute('aria-pressed',String(isSaved))};
  $('#start').onclick=()=>{
    if(active&&!confirm('Replace your current simulated journey?'))return;
    if(active)archiveJourney();
    if('speechSynthesis'in window)speechSynthesis.cancel();
    active={name:place.name,start:route.start,destination:place.end,route:route.stops,end:route.intervals,startedAt:Date.now()};
    position=0;persistJourney();view('journey');toast('Simulation started. Use “Next stop” to test alerts.');
  };
  result.querySelector('h2').focus({preventScroll:true});result.scrollIntoView({behavior:'smooth',block:'nearest'});
};
function speak(message){
  if(!alerts)return;
  try{navigator.vibrate?.([180,90,180])}catch{}
  if('speechSynthesis'in window){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(message);utterance.lang=telugu?'te-IN':'en-IN';speechSynthesis.speak(utterance)}
}
function renderJourney(){
  const end=active.end,state=journeyState(position,end);
  const messages={travelling:['You’re on your way.',`${end-position} stop intervals to ${active.name}.`],approaching:['Your stop is coming up.',`${end-position} stop intervals left. Get ready; wait until the bus safely stops.`],arrived:['This is your stop.',`You’ve reached the simulated ${active.name} stop. Exit only once the bus has stopped safely.`],missed:['Missed your stop? Take a breath.','On a real journey, stay aboard until the next safe stop. Verified return routes are not connected in this sample.']};
  const [title,detail]=messages[state];
  $('#journey-view').innerHTML=`<div class="card secondary-panel"><div class="route-top"><span class="badge">SIMULATION · NO GPS TRACKING</span><button id="end" class="secondary">End journey ×</button></div><h2 class="journey-title">On the way to ${active.name}</h2><div class="journey-hero" role="status" aria-live="polite"><span class="eyebrow">${state==='missed'?'RECOVERY':state==='arrived'?'ARRIVAL':'JOURNEY IN PROGRESS'}</span><h3>${title}</h3><p>${detail}</p><label for="journey-progress">${Math.min(position,end)} of ${end} stop intervals</label><progress id="journey-progress" value="${Math.min(position,end)}" max="${end}"></progress></div><p>Current simulated stop: <strong>${active.route[position]||'Beyond destination'}</strong></p><ul class="timeline">${active.route.map((stop,index)=>`<li ${index===position?'aria-current="step"':''} class="${index===position?'current':index<position?'done':''}">${stop}${index===end?' · Your destination':''}</li>`).join('')}</ul><div class="route-actions"><button class="secondary" id="back" ${position===0?'disabled':''}>← Previous</button><button class="primary" id="next" ${position>end?'disabled':''}>${position===end?'Test missed stop':'Next stop'} <span>→</span></button><button class="secondary" id="repeat">♧ Test alert</button></div><p class="muted">Keep this app open for simulated voice alerts. ${alerts?'Alerts on':'Alerts off'} · ${telugu?'Telugu':'English'}. No background or live navigation is provided.</p></div>`;
  function move(delta,focusId){position+=delta;persistJourney();renderJourney();const button=$('#'+focusId);if(!button.disabled)button.focus({preventScroll:true});else $('#end').focus({preventScroll:true})}
  $('#next').onclick=()=>{move(1,'next');const next=journeyState(position,end);if(next!=='travelling')announce(next)};
  $('#back').onclick=()=>move(-1,'back');
  $('#repeat').onclick=()=>{if(!alerts){toast('Enable stop alerts in the planner first.');return}announce(state)};
  $('#end').onclick=()=>{archiveJourney();active=null;persistJourney();if('speechSynthesis'in window)speechSynthesis.cancel();view('history');toast('Sample journey saved to history.')};
}
function announce(state){
  const english={travelling:`You are travelling to ${active.name}.`,approaching:`Your stop is coming up in ${active.end-position} stop intervals. Please get ready.`,arrived:'This is your stop. Wait for the bus to stop safely before exiting.',missed:'You have passed your destination. Stay on until the next safe stop.'};
  const te={travelling:'మీ ప్రయాణం కొనసాగుతోంది.',approaching:'మీ స్టాప్ దగ్గర పడుతోంది. దిగడానికి సిద్ధంగా ఉండండి.',arrived:'మీ స్టాప్ వచ్చింది. బస్సు పూర్తిగా ఆగిన తర్వాత దిగండి.',missed:'మీ స్టాప్ దాటిపోయింది. తర్వాతి సురక్షితమైన స్టాప్‌లో దిగండి.'};
  speak(telugu?te[state]:english[state]);toast(alerts?(telugu?te[state]:english[state]):'Stop alerts are disabled.');
}
function planAgain(start,destination){origin.value=String(start);choose(places[destination]);view('plan',false);$('#find').click()}
function renderSaved(){
  const list=$('#saved-list');list.replaceChildren();
  if(!saved.length){list.innerHTML='<p class="empty">No saved places yet. Find a route and tap “Save”.</p>';return}
  for(const name of saved){
    const place=places.find(place=>place.name===name),row=document.createElement('div');row.className='saved-item';
    const text=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=place.name;small.textContent=place.area;text.append(strong,small);
    const go=document.createElement('button');go.className='secondary';go.textContent='Plan ↗';go.setAttribute('aria-label','Plan to '+place.name);
    go.onclick=()=>{const start=Number(origin.value);planAgain(start===place.end?(place.end===0?6:0):start,place.end)};
    const remove=document.createElement('button');remove.className='secondary';remove.textContent='×';remove.setAttribute('aria-label','Remove '+place.name);
    remove.onclick=()=>{toggleSave(place);renderSaved();$('#saved-view h2').focus()};row.append(text,go,remove);list.append(row);
  }
}
function archiveJourney(){
  const state=journeyState(position,active.end);
  history=[{start:active.start,destination:active.destination,position,startedAt:active.startedAt,endedAt:Date.now(),status:state==='arrived'||state==='missed'?state:'ended'},...history].slice(0,20);
  save('daari-history',history);
}
function renderHistory(){
  const list=$('#history-list');list.replaceChildren();$('#clear-history').hidden=!history.length;
  if(!history.length){list.innerHTML='<p class="empty">Your finished sample journeys will appear here. Plan a journey to get started.</p>';return}
  const labels={ended:'Ended early',arrived:'Arrived',missed:'Passed destination'};
  for(const record of history){
    const row=document.createElement('article');row.className='history-item';
    const info=document.createElement('div'),title=document.createElement('h3'),detail=document.createElement('p'),date=document.createElement('time');
    title.textContent=`${stops[record.start]} → ${stops[record.destination]}`;
    detail.textContent=`${labels[record.status]} · ${Math.min(record.position,Math.abs(record.destination-record.start))} of ${Math.abs(record.destination-record.start)} intervals · Simulation`;
    date.dateTime=new Date(record.endedAt).toISOString();date.textContent=new Date(record.endedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
    info.append(title,detail,date);
    const again=document.createElement('button');again.className='secondary';again.textContent='Plan again ↗';again.setAttribute('aria-label','Plan again to '+stops[record.destination]);again.onclick=()=>planAgain(record.start,record.destination);
    row.append(info,again);list.append(row);
  }
}
$('#clear-history').onclick=()=>{if(!confirm('Clear all journey history on this device?'))return;history=[];save('daari-history',[]);renderHistory();$('#history-view h2').focus();toast('Journey history cleared.')};
syncSettings();
const stored=readStored(storage,'daari-journey',null);
if(stored){
  // Accept the previous version's destination-name storage format.
  const destination=typeof stored.destination==='string'?places.find(place=>place.name===stored.destination)?.end:stored.destination;
  const record={...stored,destination};
  if(validProgress(record)){
    const route=planJourney(record.start,record.destination);
    active={name:stops[record.destination],start:record.start,destination:record.destination,route:route.stops,end:route.intervals,startedAt:Number.isFinite(record.startedAt)?record.startedAt:Date.now()};
    position=record.position;origin.value=String(record.start);persistJourney();view('journey',false);toast('Your sample journey has been restored.');
  }else writeStored(storage,'daari-journey',null);
}
let offlineReady=false,installPrompt=null;
function updateConnection(){
  const element=$('#connection');element.hidden=navigator.onLine&&!offlineReady;
  element.textContent=navigator.onLine?'Sample app ready offline.':'You’re offline. '+(offlineReady?'Sample routes and saved places are available.':'Reconnect once to download the sample app.');
  element.classList.toggle('is-offline',!navigator.onLine);
}
window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);updateConnection();
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;updateConnection()}).catch(()=>{
    $('#connection').hidden=false;$('#connection').textContent='Offline download unavailable. The sample still works while online.';
  });
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('#install').hidden=false});
$('#install').onclick=async()=>{
  if(!installPrompt)return;
  const prompt=installPrompt;installPrompt=null;$('#install').hidden=true;
  try{await prompt.prompt();await prompt.userChoice}catch{toast('Use your browser menu to install Daari.')}
};
window.addEventListener('appinstalled',()=>{installPrompt=null;$('#install').hidden=true;toast('Daari installed.')});
