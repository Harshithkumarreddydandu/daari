const mapCities=[
  ['Delhi',28.6139,77.2090],['Mumbai',19.0760,72.8777],['Bengaluru',12.9716,77.5946],['Chennai',13.0827,80.2707],['Hyderabad',17.3850,78.4867],['Kolkata',22.5726,88.3639],['Ahmedabad',23.0225,72.5714],['Pune',18.5204,73.8567],['Jaipur',26.9124,75.7873],['Lucknow',26.8467,80.9462],['Kochi',9.9312,76.2673],['Thiruvananthapuram',8.5241,76.9366],['Chandigarh',30.7333,76.7794],['Srinagar',34.0837,74.7973],['Leh',34.1526,77.5771],['Guwahati',26.1445,91.7362],['Shillong',25.5788,91.8933],['Imphal',24.8170,93.9368],['Gangtok',27.3389,88.6065],['Bhubaneswar',20.2961,85.8245],['Patna',25.5941,85.1376],['Bhopal',23.2599,77.4126],['Raipur',21.2514,81.6296],['Ranchi',23.3441,85.3096],['Visakhapatnam',17.6868,83.2185],['Vijayawada',16.5062,80.6480],['Tirupati',13.6288,79.4192],['Panaji',15.4909,73.8278],['Port Blair',11.6234,92.7265],['Kavaratti',10.5593,72.6358],['Aizawl',23.7271,92.7176],['Agartala',23.8315,91.2868],['Kohima',25.6751,94.1086],['Itanagar',27.0844,93.6053],['Dehradun',30.3165,78.0322],['Shimla',31.1048,77.1734],['Puducherry',11.9416,79.8083]
];
let indiaMap=null,mapMarker=null,mapAccuracy=null,userDot=null,userWatch=null;
const mapStatus=message=>$('#map-status').textContent=message;
function selectMapPoint(lat,lng,label='Selected point'){
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180)return;
  if(mapMarker)mapMarker.remove();
  mapMarker=L.circleMarker([lat,lng],{radius:9,color:'#234e43',fillColor:'#d5b468',fillOpacity:1,weight:3}).addTo(indiaMap);
  const popup=document.createElement('div');popup.textContent=`${label} · ${lat.toFixed(5)}, ${lng.toFixed(5)}`;mapMarker.bindPopup(popup).openPopup();
  $('#map-selection').hidden=false;$('#map-point-name').textContent=label;$('#map-point-coordinates').textContent=`${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  $('#map-native-link').href=`daari://destination?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}&label=${encodeURIComponent(label)}`;
  $('#map-latitude').value=lat.toFixed(5);$('#map-longitude').value=lng.toFixed(5);
}
function initIndiaMap(){
  if(indiaMap){requestAnimationFrame(()=>indiaMap.invalidateSize());return}
  if(!window.L){mapStatus('Map library unavailable. Please restart the local server and reload.');return}
  indiaMap=L.map('india-map',{scrollWheelZoom:false,minZoom:3,maxZoom:19}).setView([22.8,80.8],4);
  L.control.scale({imperial:false}).addTo(indiaMap);
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    updateWhenIdle:true,keepBuffer:1
  });
  let loaded=0,failed=0;
  tiles.on('loading',()=>{loaded=0;failed=0;mapStatus(navigator.onLine?'Loading map…':'You’re offline. New map detail needs a connection.')});
  tiles.on('tileload',()=>loaded++);tiles.on('tileerror',()=>failed++);
  tiles.on('load',()=>mapStatus(!navigator.onLine?'You’re offline. New map detail needs a connection.':failed?(loaded?'Some map tiles could not load. Try another area or reconnect.':'Map tiles unavailable. Check your connection and try again.'):'Drag to explore India. Zoom in for streets; tap a point to select it.'));
  tiles.addTo(indiaMap);
  fetch('/api/travel/capabilities').then(r=>r.json()).then(c=>{if(typeof c.mapTileUrl==='string'&&c.mapTileUrl.startsWith('https://')&&['{x}','{y}','{z}'].every(v=>c.mapTileUrl.includes(v))){const node=document.createElement('span');node.textContent=c.mapAttribution;tiles.remove();L.tileLayer(c.mapTileUrl,{maxZoom:19,attribution:node.innerHTML,updateWhenIdle:true,keepBuffer:1}).addTo(indiaMap)}}).catch(()=>{});
  indiaMap.on('click',event=>selectMapPoint(event.latlng.lat,event.latlng.lng));
  indiaMap.on('moveend',()=>{const center=indiaMap.getCenter();$('#map-center').textContent=`${center.lat.toFixed(3)}, ${center.lng.toFixed(3)} · Zoom ${indiaMap.getZoom()}`});
  const cities=$('#map-cities');
  const searchIndiaPlaces=createPlaceSearch(indiaPlaces);
  const resultSummary=document.createElement('p');resultSummary.className='muted';resultSummary.setAttribute('role','status');cities.before(resultSummary);
  function renderCityResults(){
    const query=$('#map-city-search').value.trim();
    const matches=query?searchIndiaPlaces(query,24):mapCities.map(([name,latitude,longitude])=>({name,latitude,longitude}));
    resultSummary.textContent=query?`${matches.length===24?'Top 24':matches.length} matching cities · Check the map pin before choosing.`:`Search ${indiaPlaces.length.toLocaleString('en-IN')} places across India · Popular shortcuts below.`;
    cities.replaceChildren();
    for(const {name,latitude:lat,longitude:lng} of matches){
      const button=document.createElement('button');button.className='chip';button.textContent=name;
      button.onclick=()=>{indiaMap.setView([lat,lng],13);selectMapPoint(lat,lng,name);mapStatus(`${name}: zoom in further to explore streets.`)};cities.append(button);
    }
    $('#map-city-empty').hidden=matches.length!==0;
  }
  renderCityResults();
  $('#map-city-search').oninput=renderCityResults;
  $('#map-city-search').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();[...cities.children].find(button=>!button.hidden)?.click()}};
  $('#map-overview').onclick=()=>{indiaMap.setView([22.8,80.8],4);mapStatus('India overview. City shortcuts include the northeast and islands.')};
  $('#map-coordinates').onsubmit=event=>{
    event.preventDefault();const lat=Number($('#map-latitude').value),lng=Number($('#map-longitude').value);
    if(!$('#map-latitude').value.trim()||!$('#map-longitude').value.trim()||!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180){mapStatus('Enter valid latitude (−90 to 90) and longitude (−180 to 180).');return}
    indiaMap.setView([lat,lng],17);selectMapPoint(lat,lng);mapStatus('Showing your coordinates. Map points do not start a travel alarm.');
  };
  $('#map-locate').onclick=()=>{
    if(!navigator.geolocation){mapStatus('Your browser does not support location. Use a city shortcut or coordinates.');return}
    const button=$('#map-locate');button.disabled=true;mapStatus('Finding your location…');
    function showBlueDot(result){
      const {latitude,longitude,accuracy}=result.coords;
      if(mapAccuracy)mapAccuracy.remove();
      mapAccuracy=L.circle([latitude,longitude],{radius:accuracy,color:'#2563eb',weight:1,fillColor:'#2563eb',fillOpacity:.14}).addTo(indiaMap);
      if(userDot)userDot.remove();
      userDot=L.circleMarker([latitude,longitude],{radius:8,color:'#ffffff',fillColor:'#2563eb',fillOpacity:1,weight:3}).addTo(indiaMap);
      userDot.bindPopup('You · live browser location');
    }
    navigator.geolocation.getCurrentPosition(result=>{
      button.disabled=false;const {latitude,longitude,accuracy}=result.coords;
      showBlueDot(result);indiaMap.setView([latitude,longitude],15);
      mapStatus(`Blue dot shows you (±${Math.round(accuracy)} m). Tap anywhere on the map to choose a destination.`);
      if(userWatch===null&&typeof navigator.geolocation.watchPosition==='function'){
        userWatch=navigator.geolocation.watchPosition(showBlueDot,()=>{},{enableHighAccuracy:true,maximumAge:10000});
      }
    },()=>{button.disabled=false;mapStatus('Location unavailable. Allow browser location permission, or use a city shortcut or coordinates.')},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
  };
  window.addEventListener('offline',()=>mapStatus('You’re offline. New map detail needs a connection. The sample simulator remains available.'));
  window.addEventListener('online',()=>{tiles.redraw();mapStatus('Back online. Loading map detail…')});
  setTimeout(()=>indiaMap.invalidateSize(),0);
}
