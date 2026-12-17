/* Greenspace Bus demo: Cebu South Bus Terminal – Bato via Oslob.
   - Passenger: search or pin a pick-up, choose where you're going (empty until chosen), Aircon / Ordinary tabs,
     a street map at town level with the green route and yellow buses moving along it, the nearest bus highlighted,
     the exact fare by distance, a QR ticket, and a rating after the ride.
   - Conductor: scan tickets (checked on the phone, no internet), the drop-off list with alerts before each stop,
     and the on-board count (+1 cash with an optional drop-off, -1 got off).
   - Operator: the fleet, fares recorded and feedback.
   Buses are simulated from the clock, so every phone shows the same buses. Demo only: sample fares, simulated payment,
   approximate place positions, and a ticket-signing key in the page (a real system signs tickets on the server). */
(function(){
'use strict';
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LOGO=(n=26)=>`<svg width="${n}" height="${n}" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#0E9F5B"/><path d="M18 6.5c-5 0-9 3.8-9 8.7 0 6.3 9 14.3 9 14.3s9-8 9-14.3c0-4.9-4-8.7-9-8.7z" fill="#fff"/><path d="M15.4 20.6v-9h3.4a2.9 2.9 0 0 1 0 5.8h-3.4" fill="none" stroke="#0E9F5B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27.5" cy="8.5" r="2.6" fill="#C8F5DD"/></svg>`;
const peso=n=>'₱'+Number(n).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const tfmt=ms=>new Date(ms).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
const mins=m=>m<1?'Now':m<60?`${Math.round(m)} min`:`${Math.floor(m/60)} h ${String(Math.round(m%60)).padStart(2,'0')}`;
const store={get(k,d){try{const v=localStorage.getItem('gsbus.'+k);return v==null?d:(JSON.parse(v)??d)}catch(e){return d}},set(k,v){try{localStorage.setItem('gsbus.'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- bus drawings (seen from above, nose up) ---------- */
const BUS_SVG={
  aircon:`<svg viewBox="-9 -24 18 48" width="18" height="48" aria-hidden="true"><rect x="-6" y="-21" width="16" height="46" rx="5" fill="#000" opacity=".18"/><rect x="-7" y="-22" width="14" height="44" rx="4.5" fill="#FFC72C" stroke="#9A7400" stroke-width=".9"/><path d="M-5.5 -20.5h11v5.5h-11z" fill="#22343C"/><rect x="-4.5" y="-6" width="9" height="11" rx="1.5" fill="#D9DEE0" stroke="#8C979B" stroke-width=".6"/><path d="M-3 -3.5h6M-3 -1h6M-3 1.5h6" stroke="#9AA4A8" stroke-width=".7"/><rect x="-7.4" y="-12" width="1.4" height="30" fill="#0E9F5B"/><rect x="6" y="-12" width="1.4" height="30" fill="#0E9F5B"/><rect x="-5" y="17" width="10" height="3" rx="1" fill="#E0A800"/></svg>`,
  ordinary:`<svg viewBox="-9 -24 18 48" width="18" height="48" aria-hidden="true"><rect x="-5" y="-16" width="14" height="36" rx="4" fill="#000" opacity=".18"/><rect x="-6" y="-17" width="12" height="34" rx="4" fill="#FFC72C" stroke="#9A7400" stroke-width=".9"/><path d="M-4.6 -15.6h9.2v4.6h-9.2z" fill="#22343C"/><rect x="-2.5" y="-6" width="5" height="4" rx="1" fill="#E8B400"/><rect x="-2.5" y="3" width="5" height="4" rx="1" fill="#E8B400"/><rect x="-6.4" y="-9" width="1.3" height="22" fill="#C9302C"/><rect x="5.1" y="-9" width="1.3" height="22" fill="#C9302C"/></svg>`};
const busType=b=>b.aircon?'aircon':'ordinary';

/* ---------- route geometry ---------- */
const R=(window.GSB_ROUTE||[]).map(p=>({lat:p[0],lng:p[1]}));
function hav(a,b){const r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lng-a.lng)*r,x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(x))}
const CUM=[0];for(let i=1;i<R.length;i++)CUM.push(CUM[i-1]+hav(R[i-1],R[i]));
const LEN=CUM[CUM.length-1];
function bearing(a,b){const r=Math.PI/180,y=Math.sin((b.lng-a.lng)*r)*Math.cos(b.lat*r),x=Math.cos(a.lat*r)*Math.sin(b.lat*r)-Math.sin(a.lat*r)*Math.cos(b.lat*r)*Math.cos((b.lng-a.lng)*r);return (Math.atan2(y,x)/r+360)%360}
function at(km){km=Math.max(0,Math.min(LEN,km));let lo=0,hi=CUM.length-1;while(hi-lo>1){const m=(lo+hi)>>1;CUM[m]<=km?lo=m:hi=m}
  const a=R[lo],b=R[hi],f=CUM[hi]>CUM[lo]?(km-CUM[lo])/(CUM[hi]-CUM[lo]):0;
  // heading smoothed over about 300 m so the bus doesn't twitch on small bends
  const a2=pointOnly(km-0.15),b2=pointOnly(km+0.15);
  return {lat:a.lat+(b.lat-a.lat)*f,lng:a.lng+(b.lng-a.lng)*f,brg:bearing(a2,b2)}}
function pointOnly(km){km=Math.max(0,Math.min(LEN,km));let lo=0,hi=CUM.length-1;while(hi-lo>1){const m=(lo+hi)>>1;CUM[m]<=km?lo=m:hi=m}const a=R[lo],b=R[hi],f=CUM[hi]>CUM[lo]?(km-CUM[lo])/(CUM[hi]-CUM[lo]):0;return {lat:a.lat+(b.lat-a.lat)*f,lng:a.lng+(b.lng-a.lng)*f}}
// nearest point on the route to any spot: the km along the road, and how far the spot is from the road (m)
function snap(p){const k=111.32,cx=Math.cos(p.lat*Math.PI/180);let best={d:1e9,km:0};
  for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i],ax=a.lng*k*cx,ay=a.lat*k,bx=b.lng*k*cx,by=b.lat*k,px=p.lng*k*cx,py=p.lat*k,dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;
    const t=L?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/L)):0,d=Math.hypot(px-ax-t*dx,py-ay-t*dy);if(d<best.d)best={d,km:CUM[i-1]+t*(CUM[i]-CUM[i-1])}}
  return {km:best.km,m:Math.round(best.d*1000)}}

/* ---------- towns and places (positions approximate in the demo) ---------- */
const TOWN_PTS=[['Cebu City','South Bus Terminal',10.2953,123.8939],['Talisay','Tabunok',10.2626,123.8384],['Minglanilla','Poblacion',10.2455,123.796],['Naga','Poblacion',10.2088,123.7588],
  ['San Fernando','Poblacion',10.1627,123.7069],['Carcar','Poblacion',10.1057,123.6405],['Sibonga','Poblacion',10.018,123.6169],['Argao','Poblacion',9.8813,123.6075],
  ['Dalaguete','Poblacion',9.7617,123.5333],['Alcoy','Poblacion',9.7087,123.5067],['Boljoon','Poblacion',9.6293,123.4799],['Oslob','Poblacion',9.5201,123.4308],
  ['Santander','Poblacion',9.4170,123.3340],['Bato','Bus Terminal',9.4555,123.3017]];
const TOWNS=TOWN_PTS.map(([t,b,lat,lng])=>({town:t,name:t==='Cebu City'?'Cebu City · South Bus Terminal':`${b}, ${t}`,km:snap({lat,lng}).km}));
const townKm=t=>TOWNS.find(x=>x.town===t).km;
// [name, town, km from that town's centre along the road (- toward Cebu), kind]
const PLACE_DEFS=[
  ['South Bus Terminal','Cebu City',0,'terminal'],['Basak Pardo','Cebu City',2.4,'area'],['Tabunok Public Market','Talisay',0,'market'],['Lawaan','Talisay',1.5,'area'],
  ['Minglanilla Plaza','Minglanilla',0,'plaza'],['Tungkop','Minglanilla',-1.4,'area'],['Naga City Hall','Naga',0.2,'hall'],['Tinaan','Naga',2.6,'area'],
  ['San Fernando Church','San Fernando',0,'church'],['Pitalo','San Fernando',3.2,'area'],['Carcar Rotunda','Carcar',-0.3,'plaza'],['Carcar Public Market','Carcar',0.2,'market'],
  ['Sibonga Church','Sibonga',0,'church'],['Bahay','Sibonga',4,'area'],['Taloot','Argao',-3.5,'area'],['Taloot Chapel','Argao',-3.4,'church'],['Taloot Elementary School','Argao',-3.7,'school'],
  ['Argao Church (St. Michael)','Argao',0,'church'],['Argao Public Market','Argao',0.3,'market'],['Lamacan','Argao',3.5,'area'],['Dalaguete Church','Dalaguete',0,'church'],['Casay','Dalaguete',-4,'area'],
  ['Alcoy Church','Alcoy',0,'church'],['Tingko Beach','Alcoy',1.8,'beach'],['Boljoon Church','Boljoon',0,'church'],['Granada','Boljoon',-2.5,'area'],
  ['Oslob Church','Oslob',0,'church'],['Oslob Public Market','Oslob',0.2,'market'],['Tan-awan','Oslob',-9.5,'area'],
  ['Santander Church','Santander',0,'church'],['Bato Public Market','Bato',-0.2,'market'],['Bato Church','Bato',-0.4,'church']];
const ICON={terminal:'🏙️',area:'📍',market:'🏪',plaza:'🌳',hall:'🏛️',church:'⛪',school:'🏫',beach:'🏖️',pin:'📌',town:'📍',gps:'◎'};
const PLACES=[...TOWNS.map(t=>({name:t.name,area:t.town,km:t.km,kind:t.town==='Cebu City'||t.town==='Bato'?'terminal':'town'})),
  ...PLACE_DEFS.filter(d=>!(d[1]==='Cebu City'&&d[2]===0)).map(([n,t,o,k])=>({name:n,area:t,km:Math.max(0,Math.min(LEN,townKm(t)+o)),kind:k}))];
const placeAt=km=>{let b=PLACES[0];PLACES.forEach(p=>{if(Math.abs(p.km-km)<Math.abs(b.km-km))b=p});return b};
const nearText=km=>{const p=placeAt(km),d=Math.abs(p.km-km);if(d<0.6)return `at ${p.name}`;if(d<2)return `near ${p.name}`;
  // far from any landmark: name the towns on either side
  const before=[...TOWNS].reverse().find(t=>t.km<=km),after=TOWNS.find(t=>t.km>=km);return before&&after?`between ${before.town} and ${after.town}`:`near ${p.name}`};
const POPULAR_DEST=['Cebu City · South Bus Terminal','Bus Terminal, Bato','Carcar Public Market','Argao Church (St. Michael)'];
const POPULAR_PICK=['Poblacion, Oslob','Poblacion, Argao','Poblacion, Carcar'];

/* ---------- buses (simulated from the clock) ---------- */
const SPEED=0.8;                                  // km per minute, average with stops
const RUN=LEN/SPEED, DWELL=120, CYCLE=2*(RUN+DWELL);   // buses queue and load at each terminal for about 2 h, so 3–4 of each type are boarding, leaving one after another
const GAP_KM=30, PER_TYPE=Math.round(CYCLE/(GAP_KM/SPEED)), N_BUS=PER_TYPE*2;   // each type runs about every 30 km; aircon and ordinary alternate, 15 km apart
const WEAK=[townKm('Alcoy')+1.5,townKm('Boljoon')-1.5];   // weak signal over the hills between Alcoy and Boljoon
// Fleet is based at the Bato terminal. Offsets are in minutes along the loop (Cebu → Bato → Cebu); even ids aircon, odd ordinary.
const BUSES=Array.from({length:N_BUS},(_,i)=>({id:String(2401+i),aircon:i%2===0,cap:i%2===0?49:55,offset:i*(CYCLE/N_BUS)}));
const speedFactor=()=>store.get('demoSpeed',10);   // demo runs 10× faster by default so buses visibly move
// Fast time is counted from today's midnight, so every phone shows the same buses in the same places.
function now(){const f=speedFactor(),r=Date.now();if(f===1)return r;const d=new Date(r);d.setHours(0,0,0,0);const m=d.getTime();return m+(r-m)*f}
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return ((h>>>0)%1000)/1000}
const ease=p=>p;   // steady average speed, so arrival times match positions exactly
function busState(bus,t=now()){
  const total=t/60000+bus.offset,m=((total%CYCLE)+CYCLE)%CYCLE,trip=Math.floor(total/CYCLE);
  let dir,km,status='moving',left=0;
  if(m<RUN){dir='S';km=LEN*ease(m/RUN)}
  else if(m<RUN+DWELL){dir='N';km=LEN;status='terminal';left=RUN+DWELL-m}
  else if(m<2*RUN+DWELL){dir='N';km=LEN*(1-ease((m-RUN-DWELL)/RUN))}
  else {dir='S';km=0;status='terminal';left=CYCLE-m}
  const leg=m>=2*RUN+DWELL?trip+1:trip,tripId=`${bus.id}-${leg}-${dir}`;  // waiting at Cebu counts as the next trip south
  let rep=km,lastSeen=0,estimated=false;
  if(status==='moving'&&km>WEAK[0]&&km<WEAK[1]){estimated=true;const edge=dir==='S'?WEAK[0]:WEAK[1];rep=edge;lastSeen=Math.abs(km-edge)/SPEED}
  return {bus,dir,km,status,left,tripId,leg,phase:m,estimated,reportedKm:rep,lastSeenMin:lastSeen,...occupancy(bus,tripId,dir,km,status)};
}
function occupancy(bus,tripId,dir,km,status){
  const seed=hash(tripId),p=dir==='N'?(LEN-km)/LEN:km/LEN;
  let f=dir==='N'?0.3+0.6*Math.min(1,p*1.2):0.9-0.65*p;if(status==='terminal')f=dir==='N'?0.2:0.4;
  let on=Math.round(bus.cap*f*(0.72+0.45*seed))+store.get('adj.'+tripId,0)+store.get('board.'+tripId,0);
  on=Math.max(0,Math.min(bus.cap+15,on));const free=bus.cap-on;
  return {onboard:on,free,level:free>=15?'plenty':free>=1?'few':'full'};
}
const LEVEL={plenty:['Plenty of seats',''],few:['Few seats','am'],full:['Standing only','rd']};
// minutes until this bus next passes a point going in dir, including turning back at Bato or Cebu
function eta(st,km,dir){const target=dir==='S'?(km/LEN)*RUN:RUN+DWELL+(1-km/LEN)*RUN;let d=((target-st.phase)%CYCLE+CYCLE)%CYCLE;if(d>CYCLE-0.5)d=0;return d}
const bestDir=(st,km)=>eta(st,km,'N')<=eta(st,km,'S')?'N':'S';
const END='Bato';
const otherEnd=st=>st.dir==='S'?END:'Cebu City';
const dirName=d=>d==='N'?'To Cebu City':'To '+END;
function fromName(st){return st.dir==='N'?END:'Cebu City'}

/* ---------- fares (sample rates; the pilot uses the operator's fare matrix) ---------- */
const DISC=0.2,TYPE={regular:'Regular',student:'Student',senior:'Senior / PWD'};
function fare(aircon,fromKm,toKm,type){const d=Math.abs(fromKm-toKm);let f=aircon?15+Math.max(0,d-5)*2.2:13+Math.max(0,d-5)*1.8;f=Math.round(f);
  const disc=type!=='regular'?Math.round(f*DISC*100)/100:0;return {km:d,base:f,disc,fare:f-disc,total:f-disc}}

/* ---------- tickets: signed so the conductor can check them offline ---------- */
const DEMO_KEY='greenspace-bus-demo-signing-key';
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64uStr=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
let keyP=null;const key=()=>keyP||(keyP=crypto.subtle.importKey('raw',new TextEncoder().encode(DEMO_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']));
async function sign(s){return b64u(await crypto.subtle.sign('HMAC',await key(),new TextEncoder().encode(s))).slice(0,16)}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
// A ticket is for a trip (from → to, aircon or ordinary), not a bus. Valid on any bus going that way for 24 hours.
const VALID_MS=24*3600*1000;
async function makeToken(t){const body=b64uStr(JSON.stringify({i:t.id,c:t.aircon?'a':'o',d:t.dir,fn:t.fromName,fk:+t.fromKm.toFixed(2),tn:t.toName,tk:+t.toKm.toFixed(2),p:t.type,n:t.name||'',a:t.total,x:t.exp,iv:t.idValid||''}));return `GSB2.${body}.${await sign(body)}`}
const dayTime=ms=>new Date(ms).toLocaleString('en-PH',{weekday:'short',hour:'numeric',minute:'2-digit'});
// Ticket status on this phone: paid (waiting to board), confirmed (scanned, with the bus), credited (unused after 24 h).
function ticketsNow(){const list=store.get('tickets',[]),used=store.get('used',{});let credit=store.get('credit',0),changed=false;
  list.forEach(t=>{if(!t.exp){t.exp=(t.at||Date.now())+VALID_MS;changed=true}
    if(!t.bus&&used[t.id]){t.bus=used[t.id].bus;t.boardedAt=used[t.id].at;changed=true}
    if(!t.bus&&!t.credited&&Date.now()>t.exp){t.credited=true;credit=Math.round((credit+t.total)*100)/100;changed=true}});
  if(changed){store.set('tickets',list);store.set('credit',credit)}return list}
const ticketState=t=>t.bus?'confirmed':t.credited?'credited':'paid';
async function readToken(tok){const m=/^GSB2\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(tok||'').trim());if(!m)return {error:'Not a Greenspace ticket'};
  if(await sign(m[1])!==m[2])return {error:'Not a valid Greenspace ticket'};try{return {t:JSON.parse(unb64u(m[1]))}}catch(e){return {error:'Not a valid Greenspace ticket'}}}
const shortCode=id=>`GSB-${id.slice(0,3)}-${id.slice(3,7)}`.toUpperCase();
const initials=n=>(n||'').trim().split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();

/* ---------- state ---------- */
const S={role:store.get('role','passenger'),tab:'buses',view:'home',type:store.get('type','aircon'),
  pick:store.get('pick',{name:'Poblacion, Oslob',km:TOWNS.find(t=>t.town==='Oslob').km}),dest:null,
  searchFor:'dest',q:'',busId:null,ptype:'regular',pm:store.get('pm','gcash'),ticketId:null,
  condBus:store.get('condBus','2401'),ctab:'scan',scan:null,camera:false,rate:{stars:0,tags:[],text:''},alert:null};
let stream=null,scanRaf=null,MAP=null;
function toast(msg){document.querySelectorAll('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.textContent=msg;document.body.appendChild(d);setTimeout(()=>d.remove(),2800)}

/* ---------- map (Leaflet) ---------- */
// street map: OpenStreetMap tiles (free for a demo, with credit; the official app uses a paid map service)
const tiles=()=>L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
function destroyMap(){if(MAP){MAP.map.remove();MAP=null}}
function busIcon(st,opts={}){const t=busType(st.bus),rot=(st.dir==='N'?(at(st.km).brg+180):at(st.km).brg)%360,near=opts.nearest;
  return L.divIcon({className:'bm-wrap',iconSize:[60,60],iconAnchor:[30,30],html:`<div class="bm ${near?'near':''} ${opts.faded?'faded':''} ${st.estimated?'est':''}">
    ${near?'<span class="ring"></span>':''}<div class="rot" style="transform:rotate(${rot}deg) scale(${t==='aircon'?1.05:0.9})">${BUS_SVG[t]}</div>
    ${near?`<span class="tag">${esc(opts.tag||'Nearest')} · ${esc(opts.label||'')}</span>`:''}</div>`})}
function mountMap(id,opts){
  destroyMap();const el=document.getElementById(id);if(!el||!window.L)return;
  const map=L.map(el,{zoomControl:true,attributionControl:true,minZoom:9,maxZoom:18,zoomSnap:0.5});
  tiles().addTo(map);
  const line=R.map(p=>[p.lat,p.lng]);
  L.polyline(line,{color:'#fff',weight:11,opacity:.95,interactive:false}).addTo(map);
  L.polyline(line,{color:'#0E9F5B',weight:6.5,opacity:1,interactive:false}).addTo(map);
  L.polyline(line,{color:'#C8F5DD',weight:1.5,dashArray:'6 9',interactive:false}).addTo(map);
  const weak=[];for(let k=WEAK[0];k<=WEAK[1];k+=0.2){const p=pointOnly(k);weak.push([p.lat,p.lng])}
  L.polyline(weak,{color:'#E9B44C',weight:14,opacity:.45,interactive:false}).addTo(map).bindTooltip('Weak signal: positions estimated',{sticky:true});
  MAP={map,markers:{},opts};
  if(opts.pick){const p=pointOnly(opts.pick.km);L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',iconSize:[30,30],iconAnchor:[15,15],html:'<div class="you"><span></span></div>'}),zIndexOffset:500,interactive:false}).addTo(map)
    .bindTooltip('Pick-up',{permanent:true,direction:'left',className:'tip-you',offset:[-10,0]})}
  if(opts.dest){const p=pointOnly(opts.dest.km);L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',iconSize:[26,34],iconAnchor:[13,32],html:'<svg width="26" height="34" viewBox="0 0 26 34"><path d="M13 33C5 21 1 16 1 11a12 12 0 0 1 24 0c0 5-4 10-12 22z" fill="#0E9F5B" stroke="#fff" stroke-width="2"/><circle cx="13" cy="11" r="4.5" fill="#fff"/></svg>'}),interactive:false}).addTo(map)}
  updateMap(true);
}
function updateMap(fit){
  if(!MAP)return;const o=MAP.opts,sts=o.states();const ids=new Set(sts.map(x=>x.st.bus.id));
  Object.keys(MAP.markers).forEach(id=>{if(!ids.has(id)){MAP.map.removeLayer(MAP.markers[id]);delete MAP.markers[id]}});
  sts.forEach(({st,nearest,faded,label,tag})=>{const p=at(st.km),k=st.bus.id,ic=busIcon(st,{nearest,faded,label,tag});
    if(!MAP.markers[k]){MAP.markers[k]=L.marker([p.lat,p.lng],{icon:ic,zIndexOffset:nearest?1000:0,keyboard:false}).addTo(MAP.map);
    }
    else {const mk=MAP.markers[k];mk.setLatLng([p.lat,p.lng]);const key=`${nearest}|${faded}|${label}|${st.estimated}`;
      if(mk._gsKey!==key){mk.setIcon(ic);mk.setZIndexOffset(nearest?1000:0)}}
    MAP.markers[k]._gsKey=`${nearest}|${faded}|${label}|${st.estimated}`;MAP.markers[k]._gsBus=st.bus});
  if(fit){const pts=[];if(o.pick){const p=pointOnly(o.pick.km);pts.push([p.lat,p.lng])}
    const n=sts.find(x=>x.nearest);if(n){const p=at(n.st.km);pts.push([p.lat,p.lng])}
    if(o.pick){const pk=o.pick.km;sts.filter(x=>!x.nearest&&Math.abs(x.st.km-pk)<=35).sort((a,b)=>Math.abs(a.st.km-pk)-Math.abs(b.st.km-pk)).slice(0,3).forEach(x=>{const p=at(x.st.km);pts.push([p.lat,p.lng])})}  // show a few buses moving nearby
    if(o.fitRoute)MAP.map.fitBounds(R.map(p=>[p.lat,p.lng]),{padding:[16,16],animate:false});
    else if(pts.length>1){MAP.map.fitBounds(pts,{padding:[48,48],maxZoom:13,animate:false});if(MAP.map.getZoom()<10.5)MAP.map.setView(pts[0],10.5,{animate:false})}
    else if(pts.length)MAP.map.setView(pts[0],13,{animate:false})}
}

/* ---------- passenger: home ---------- */
const tripDir=()=>S.dest?(S.dest.km<S.pick.km?'N':'S'):null;
// Buses only show once the rider says where they're going, and only buses already heading that way
// (including ones waiting at the terminal to leave that way).
function upcoming(t=now()){const dir=tripDir();if(!dir)return [];const pk=S.pick.km;
  return BUSES.filter(b=>busType(b)===S.type).map(b=>busState(b,t))
    .filter(st=>st.dir===dir&&(dir==='S'?st.km<=pk+0.1:st.km>=pk-0.1))
    .map(st=>({st,m:eta(st,pk,dir),dir})).filter(x=>x.m<=150).sort((a,b)=>a.m-b.m)}
// When none is on the road yet: the next bus that will turn around at the terminal and start the rider's way.
function nextDeparture(t=now()){const dir=tripDir();if(!dir)return null;const pk=S.pick.km,term=dir==='N'?LEN:0;
  const c=BUSES.filter(b=>busType(b)===S.type).map(b=>busState(b,t)).filter(st=>st.dir!==dir)
    .map(st=>({st,m:eta(st,pk,dir),leaves:eta(st,term,dir),dir})).sort((a,b)=>a.m-b.m);return c[0]||null}
// ---- terminal departures: when the pick-up is a terminal, list buses by when they leave it ----
const atTerminal=()=>{const d=tripDir();if(!d)return false;return d==='S'?S.pick.km<=1.5:S.pick.km>=LEN-1.5};
const termKmFor=d=>d==='S'?0:LEN;
const bayOf=st=>1+Math.floor(hash(st.bus.id+'-'+st.leg)*8);   // demo bays 1–8; the pilot uses the terminal's real bay plan
function departures(type=S.type,t=now()){const dir=tripDir(),tk=termKmFor(dir);
  return BUSES.filter(b=>busType(b)===type).map(b=>busState(b,t)).map(st=>{const leaves=eta(st,tk,dir),boarding=st.status==='terminal'&&st.dir===dir;
    return {st,leaves,boarding,arrivesIn:boarding?0:Math.max(0,leaves-DWELL)}}).filter(x=>x.leaves<=120).sort((a,b)=>a.leaves-b.leaves)}
function boardingNow(type=S.type,t=now()){const dir=tripDir(),tk=termKmFor(dir);
  return BUSES.filter(b=>busType(b)===type).map(b=>busState(b,t)).filter(st=>st.status==='terminal'&&st.dir===dir)
    .map(st=>({st,leaves:eta(st,tk,dir),boarding:true,arrivesIn:0})).sort((a,b)=>a.leaves-b.leaves)}
// At a terminal: only the buses boarding now, for information. Nothing to tap; the ticket is for the trip, not a bus.
function departureRows(){const dir=tripDir(),b=boardingNow(),tn=S.type==='aircon'?'Aircon':'Ordinary',term=dir==='S'?'Cebu South Bus Terminal':'the Bato terminal';
  if(!b.length){const n=departures().find(d=>!d.boarding);return `<div class="card"><p class="fine">No ${S.type} bus is boarding right now.${n?` The next one starts boarding in about ${mins(n.arrivesIn)}.`:''}</p></div>`}
  return `<p class="dh2">Boarding now · ${tn}</p>`+b.map(d=>{const [lv,cl]=LEVEL[d.st.level],at=now()+d.leaves*60000;
    return `<div class="dep"><div class="tm">${esc(tfmt(at).replace(/\s?[AP]M$/i,''))}<small>${/PM/i.test(tfmt(at))?'PM':'AM'} · ${d.leaves<1?'leaving':'in '+mins(d.leaves)}</small></div>
      <span class="bno">Bus ${esc(d.st.bus.id)}</span>
      <span class="t"><b>Boarding · Bay ${bayOf(d.st)}</b><span>${d.st.onboard} on board · ${d.st.bus.cap} seats</span><br><span class="pill ${cl}">${lv}</span></span></div>`}).join('')
}
function viewHome(){const dir=tripDir(),held=dir&&ticketsNow().find(t=>ticketState(t)==='paid'&&Math.abs(t.fromKm-S.pick.km)<0.3&&Math.abs(t.toKm-S.dest.km)<0.3&&t.aircon===(S.type==='aircon'));
  const f=dir?fare(S.type==='aircon',S.pick.km,S.dest.km,'regular'):null,credit=store.get('credit',0);
  return `<div class="stack">
    <div class="fld">
      <button class="fr" data-act="searchPick"><span class="dot" style="background:#0B1A13"></span><span class="ft"><small>Pick-up</small><b>${esc(S.pick.name)}</b></span><span class="ic">📍</span></button>
      <button class="fr" data-act="searchDest"><span class="dot" style="background:#0E9F5B"></span><span class="ft"><small>Going to</small>${S.dest?`<b>${esc(S.dest.name)}</b>`:'<b class="empty">Where are you going?</b>'}</span><span class="ic">🔍</span></button>
    </div>
    ${credit>0?`<div class="credit">You have <b>${peso(credit)}</b> credit from an unused ticket. It comes off your next trip.</div>`:''}
    <div class="mapcard"><div id="map" class="map" role="region" aria-label="Map of buses heading your way"></div><button class="recenter" data-act="recenter" aria-label="Show my pick-up and the nearest bus">◎</button></div>
    ${dir?`<div class="seg tabs2" role="tablist" aria-label="Bus type"><button role="tab" data-btype="aircon" aria-selected="${S.type==='aircon'}">Aircon${atTerminal()?`<small>${boardingNow('aircon').length} boarding</small>`:''}</button><button role="tab" data-btype="ordinary" aria-selected="${S.type==='ordinary'}">Ordinary${atTerminal()?`<small>${boardingNow('ordinary').length} boarding</small>`:''}</button></div>`:''}
    <div class="stack" id="busList">${atTerminal()?departureRows():busRows()}</div>
    ${!dir?'':held?`<button class="btn" data-ticket="${held.id}">Show my ticket for this trip</button><p class="fine" style="text-align:center">Already paid · valid until ${esc(dayTime(held.exp))}</p>`
      :`<div class="card trip"><div><p class="fine">${S.type==='aircon'?'Aircon':'Ordinary'} trip · ${f.km.toFixed(1)} km</p><b>${esc(S.pick.name)} → ${esc(S.dest.name)}</b></div><div class="tp">${peso(f.total)}</div></div>
      <button class="btn buy" data-act="toPay">Buy a Ticket</button>
`}
  </div>`}
// Buses heading the rider's way. No bus numbers here: the rider learns their bus when the conductor scans the ticket.
function busRows(){const ups=upcoming();const dir=tripDir();
  if(!dir)return `<button class="card pickdest" data-act="searchDest"><b>Where are you going?</b></button>`;
  const tn=S.type==='aircon'?'Aircon':'Ordinary';
  if(!ups.length){const n=nextDeparture(),term=dir==='N'?'the Bato terminal':'Cebu South Bus Terminal';
    if(!n)return `<div class="card"><p class="fine">No ${S.type} buses heading your way right now.</p></div>`;
    return `<div class="card"><p class="fine" style="margin:0 0 8px">No ${S.type} bus is heading ${dir==='N'?'to Cebu City':'to '+END} on the road yet.</p>
      <div class="bus near"><span class="bico">${BUS_SVG[busType(n.st.bus)]}</span>
      <span class="t"><b>${tn} <span class="ntag">Next</span></b><span>Leaves ${term} in about ${mins(n.leaves)}.</span></span>
      <span class="eta"><b>${mins(n.m)}</b><span>to you</span></span></div></div>`}
  return `<p class="dh2">Coming your way · ${esc(dirName(dir))}</p>`+ups.slice(0,5).map(({st,m},i)=>{const [lv,cl]=LEVEL[st.level];
    const where=st.status==='terminal'?`At ${st.dir==='N'?'the Bato terminal':'Cebu South Bus Terminal'}, leaves in ${Math.ceil(st.left)} min`:st.estimated?`<span class="est">Last seen ${Math.round(st.lastSeenMin)} min ago ${esc(nearText(st.reportedKm))} · estimated</span>`:`Now ${esc(nearText(st.km))}`;
    return `<div class="bus ${i===0?'near':''}"><span class="bico">${BUS_SVG[busType(st.bus)]}</span>
      <span class="t"><b>${tn}${i===0?' <span class="ntag">Nearest</span>':''}</b><span>${where}</span><br><span class="pill ${cl}" style="margin-top:4px">${lv}</span></span>
      <span class="eta"><b>${mins(m)}</b><span>${st.estimated?'about · ':''}to you</span></span></div>`}).join('')}
function homeMap(){
  mountMap('map',{pick:S.pick,dest:S.dest,states:()=>{if(atTerminal())return boardingNow().map((d,i)=>({st:d.st,nearest:i===0,faded:false,tag:'Boarding',label:d.leaves<1?'leaving':'leaves in '+mins(d.leaves)}));
    const ups=upcoming();if(!ups.length){const n=nextDeparture();return n?[{st:n.st,nearest:true,faded:false,tag:'Next',label:'leaves in '+mins(n.leaves)}]:[]}
    return ups.slice(0,8).map((u,i)=>({st:u.st,nearest:i===0,faded:i>0,label:mins(u.m)}))}});
}

/* ---------- passenger: search and pin ---------- */
function viewSearch(){
  const forPick=S.searchFor==='pick',q=S.q.trim().toLowerCase();
  const res=q?PLACES.filter(p=>(p.name+' '+p.area).toLowerCase().includes(q)).slice(0,12):null;
  const pop=(forPick?POPULAR_PICK:POPULAR_DEST).map(n=>PLACES.find(p=>p.name===n)).filter(Boolean);
  const row=p=>`<button class="sg" data-place="${esc(p.name)}"><span class="sgi">${ICON[p.kind]||'📍'}</span><span><b>${esc(p.name)}</b><small>${p.kind==='terminal'?'Most trips end here':esc(p.area)}</small></span></button>`;
  return `<div class="stack">
    <button class="back" data-act="home">‹ Back</button>
    <h1>${forPick?'Where should the bus pick you up?':'Where are you going?'}</h1>
    <input type="search" id="q" value="${esc(S.q)}" placeholder="Search a town, barangay or landmark" autocomplete="off" aria-label="Search">
    <div class="list">
      ${forPick?`<button class="sg" data-act="gps"><span class="sgi gn">◎</span><span><b style="color:var(--deep)">Use my location</b><small>Find the nearest point on the bus route</small></span></button>`:''}
      ${res?(res.length?res.map(row).join(''):'<p class="fine" style="padding:10px 4px">No place found along the route. Try a town name, or pin it on the map.</p>')
        :`<p class="hd">Popular</p>${pop.map(row).join('')}`}
      <button class="sg" data-act="pin"><span class="sgi gn">📌</span><span><b style="color:var(--deep)">Pin it on the map</b><small>For a house or a spot not listed</small></span></button>
    </div>
    <p class="fine">Places along the bus route only. Your ${forPick?'pick-up':'drop-off'} is matched to the nearest point on the highway. Place positions are approximate in this demo.</p>
  </div>`}
function viewPin(){
  return `<div class="stack">
    <button class="back" data-act="search">‹ Back</button>
    <h1>Pin your ${S.searchFor==='pick'?'pick-up':'drop-off'}</h1>
    <div class="mapcard"><div id="map" class="map tall"></div><div class="pin" aria-hidden="true"><svg width="34" height="44" viewBox="0 0 26 34"><path d="M13 33C5 21 1 16 1 11a12 12 0 0 1 24 0c0 5-4 10-12 22z" fill="#0E9F5B" stroke="#fff" stroke-width="2"/><circle cx="13" cy="11" r="4.5" fill="#fff"/></svg></div>
      <button class="mylock" data-act="pinGps">◎ Use my location</button></div>
    <div class="card" id="pinInfo"><p class="fine">Drag the map to put the pin on your spot.</p></div>
    <button class="btn" data-act="pinSet">Set ${S.searchFor==='pick'?'pick-up':'drop-off'} here</button>
  </div>`}
function pinMap(){
  destroyMap();const el=document.getElementById('map');if(!el||!window.L)return;
  const start=pointOnly((S.searchFor==='pick'?S.pick:S.dest||S.pick).km);
  const map=L.map(el,{zoomControl:true,minZoom:9,maxZoom:19}).setView([start.lat,start.lng],16);
  tiles().addTo(map);
  const line=R.map(p=>[p.lat,p.lng]);L.polyline(line,{color:'#fff',weight:11,interactive:false}).addTo(map);L.polyline(line,{color:'#0E9F5B',weight:6.5,interactive:false}).addTo(map);
  const link=L.polyline([],{color:'#0E9F5B',weight:2,dashArray:'4 5',interactive:false}).addTo(map);
  const dot=L.circleMarker([0,0],{radius:6,color:'#0E9F5B',weight:3,fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(map);
  MAP={map,markers:{},opts:{states:()=>[]}};
  const upd=()=>{const c=map.getCenter(),s=snap({lat:c.lat,lng:c.lng}),p=pointOnly(s.km);link.setLatLngs([[c.lat,c.lng],[p.lat,p.lng]]);dot.setLatLng([p.lat,p.lng]);
    S.pinAt={km:s.km,m:s.m};const info=document.getElementById('pinInfo');if(info)info.innerHTML=`<b style="color:var(--ink)">${esc(nearText(s.km).replace(/^at /,'At ').replace(/^near /,'Near '))}</b>
      <p class="fine">${s.m>2500?`This spot is ${(s.m/1000).toFixed(1)} km from the bus route. The bus stops on the highway, at the green dot.`:`The bus stops on the highway, about ${s.m<30?'right here':s.m+' m from your pin'} (green dot).`}</p>`};
  map.on('move',upd);upd();
}
function chosePlace(name,km,extra){
  const p={name,km};
  if(S.searchFor==='pick'){S.pick=p;store.set('pick',p)}else S.dest=p;
  if(S.dest&&Math.abs(S.dest.km-S.pick.km)<0.3){S.dest=null;toast('Pick-up and drop-off are the same place. Choose another destination.')}
  S.q='';S.view='home';render();if(extra)toast(extra)}
function useGps(onPin){
  if(!navigator.geolocation)return toast('Location is not available on this device.');
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(pos=>{const c={lat:pos.coords.latitude,lng:pos.coords.longitude};
    if(onPin&&MAP){MAP.map.setView([c.lat,c.lng],17);return}
    const s=snap(c);chosePlace(`My location · ${nearText(s.km).replace(/^(at|near) /,'near ')}`,s.km,s.m>2500?`You're ${(s.m/1000).toFixed(1)} km from the bus route. We used the nearest point on the highway.`:'')},
   ()=>toast('Could not get your location. Search or pin it instead.'),{enableHighAccuracy:true,timeout:10000});
}

/* ---------- passenger: bus, fare, pay ---------- */
// ---- discount IDs: Student, Senior Citizen or PWD; the discount applies only while the ID is valid ----
const ids=()=>store.get('ids',{});
const dfmt=d=>new Date(d+'T00:00:00').toLocaleDateString('en-PH',{day:'numeric',month:'short',year:'numeric'});
// The system checks each new ID (in the pilot: photo, name, number and date against the ID); the demo takes a few seconds.
const ID_CHECK_MS=8000;
function idStatus(k){const v=ids()[k];if(!v)return 'none';if(!v.noExpiry&&new Date(v.validUntil+'T23:59:59').getTime()<Date.now())return 'expired';return Date.now()<(v.checkAt||0)?'checking':'verified'}
const idValid=k=>idStatus(k)==='verified';
const effType=()=>S.ptype!=='regular'&&idValid(S.ptype)?S.ptype:'regular';   // discount only once the ID is confirmed
function viewIdForm(){const k=S.idFor,old=ids()[k]||{},d=S.idDraft||(S.idDraft={kind:old.kind||(k==='student'?'Student ID':'Senior Citizen ID'),name:old.name||'',num:old.num||'',issuer:old.issuer||'',validUntil:old.validUntil||'',noExpiry:!!old.noExpiry,photo:old.photo||''});
  const sen=k==='senior',expired=old.kind&&!idValid(k);
  return `<div class="stack"><button class="back" data-act="idCancel">‹ Back</button><h1>${sen?'Senior or PWD ID':'Student ID'}</h1>
    ${expired?`<p class="err">Your ID expired on ${esc(dfmt(old.validUntil))}. Add your new one.</p>`:''}
    ${sen?`<div class="seg">${['Senior Citizen ID','PWD ID'].map(x=>`<button data-idkind="${x}" aria-pressed="${d.kind===x}">${x.replace(' ID','')}</button>`).join('')}</div>`:''}
    <label class="upload ${d.photo?'has':''}" id="idUp"><input type="file" accept="image/*" capture="environment" id="idPhoto" hidden>${d.photo?`<img src="${d.photo}" alt="Photo of your ID">`:'<span class="ui">📷</span><b>Photo of your ID</b><span class="fine">Front side, all corners showing</span>'}</label>
    <label class="lbl" for="idName">Full name on the ID</label><input type="text" id="idName" maxlength="60" value="${esc(d.name)}" autocomplete="name">
    <label class="lbl" for="idNum">ID number</label><input type="text" id="idNum" maxlength="30" value="${esc(d.num)}">
    <label class="lbl" for="idIssuer">${sen?'Issued by (city or municipality)':'School'}</label><input type="text" id="idIssuer" maxlength="60" value="${esc(d.issuer)}">
    <label class="lbl" for="idValid">Valid until</label><input type="date" id="idValid" value="${esc(d.validUntil)}" ${d.noExpiry?'disabled':''}>
    ${sen&&d.kind==='Senior Citizen ID'?`<label class="chk"><input type="checkbox" id="idNoExp" ${d.noExpiry?'checked':''}> No expiry date on the ID</label>`:''}
    <p class="err" id="idErr" role="alert"></p>
    <button class="btn" data-act="idSave">Save ID</button></div>`}
function readIdForm(){const d=S.idDraft,g=id=>(document.getElementById(id)||{}).value;d.name=(g('idName')||'').trim();d.num=(g('idNum')||'').trim();d.issuer=(g('idIssuer')||'').trim();d.validUntil=g('idValid')||'';
  const ne=document.getElementById('idNoExp');d.noExpiry=!!(ne&&ne.checked&&d.kind==='Senior Citizen ID');return d}
function saveId(){const d=readIdForm(),err=m=>{const e=document.getElementById('idErr');if(e)e.textContent=m};
  if(!d.photo)return err('Add a photo of your ID.');if(!d.name||!d.num||!d.issuer)return err('Fill in all the fields.');
  if(!d.noExpiry){if(!d.validUntil)return err('Add the date your ID is valid until.');if(new Date(d.validUntil+'T23:59:59').getTime()<Date.now())return err('This ID has expired.')}
  const all=ids();all[S.idFor]={...d,at:Date.now(),checkAt:Date.now()+ID_CHECK_MS};store.set('ids',all);S.ptype=S.idFor;S.idDraft=null;S.view='pay';S.idSeen=idStatus(S.ptype);render()}
// shrink the photo before keeping it on the phone
function loadIdPhoto(file){if(!file)return;const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{const sc=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    readIdForm();S.idDraft.photo=c.toDataURL('image/jpeg',0.8);render()};img.src=r.result};r.readAsDataURL(file)}
function viewPay(){if(!tripDir()){S.view='home';return viewHome()}
  if(S.ptype!=='regular'&&!['verified','checking'].includes(idStatus(S.ptype)))S.ptype='regular';
  const ac=S.type==='aircon',f=fare(ac,S.pick.km,S.dest.km,effType()),credit=store.get('credit',0),use=Math.min(credit,f.total),due=Math.round((f.total-use)*100)/100;
  return `<div class="stack"><button class="back" data-act="home">‹ Back</button><h1>Pay for your trip</h1>
    <div class="fld"><div class="fr static"><span class="dot" style="background:#0B1A13"></span><span class="ft"><small>From</small><b>${esc(S.pick.name)}</b></span></div>
      <div class="fr static"><span class="dot" style="background:#0E9F5B"></span><span class="ft"><small>To</small><b>${esc(S.dest.name)}</b></span></div></div>
    <div class="card stack" style="gap:10px">
      <div><p class="lbl">Bus type</p><div class="seg">${['aircon','ordinary'].map(k=>`<button data-btype="${k}" aria-pressed="${S.type===k}">${k==='aircon'?'Aircon':'Ordinary'}<small>${peso(fare(k==='aircon',S.pick.km,S.dest.km,effType()).total)}</small></button>`).join('')}</div></div>
      <div><p class="lbl">Passenger</p><div class="seg">${Object.entries(TYPE).map(([k,v])=>`<button data-ptype="${k}" aria-pressed="${S.ptype===k}">${v}</button>`).join('')}</div>
        ${S.ptype!=='regular'?(()=>{const v=ids()[S.ptype];return idStatus(S.ptype)==='checking'
          ?`<div class="idok wait"><span><i class="spin"></i>Checking your ${esc(v.kind)}…</span></div>`
          :`<div class="idok"><span>✓ ${esc(v.kind)} confirmed · ${v.noExpiry?'no expiry':'valid until '+esc(dfmt(v.validUntil))}</span><button class="linkbtn" data-act="editId">Change</button></div>`})():''}</div>
      <div><div class="kv"><span>Distance on the route</span><b>${f.km.toFixed(1)} km</b></div><div class="kv"><span>Fare, ${ac?'aircon':'ordinary'}</span><b>${peso(f.base)}</b></div>
        ${f.disc?`<div class="kv"><span>${TYPE[effType()]} discount</span><b>−${peso(f.disc)}</b></div>`:''}
        ${use?`<div class="kv"><span>Credit from an unused ticket</span><b>−${peso(use)}</b></div>`:''}
        <div class="kv"><span><b>To pay</b></span><b>${peso(due)}</b></div></div>
</div>
    <label class="lbl" for="pname">First name (optional)</label><input type="text" id="pname" maxlength="24" placeholder="e.g. Juan" value="${esc(store.get('name',''))}">
    ${due?`<div><p class="lbl">Pay with</p><div class="pms">${PM.map(m=>`<button class="pm" data-pm="${m.k}" aria-pressed="${S.pm===m.k}"><span class="pmi pmi-${m.k}">${m.i}</span>${m.n}</button>`).join('')}</div></div>
      ${S.pm==='card'?`<div class="card stack" style="gap:8px"><input type="text" id="ccNum" inputmode="numeric" autocomplete="cc-number" placeholder="Card number" maxlength="23">
        <div class="row" style="gap:8px"><input type="text" id="ccExp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"><input type="text" id="ccCvc" inputmode="numeric" autocomplete="cc-csc" placeholder="CVC" maxlength="4"></div></div>`
       :S.pm==='bank'?`<select id="bankSel" aria-label="Bank"><option value="">Choose your bank</option>${BANKS.map(b=>`<option${store.get('bank','')===b?' selected':''}>${b}</option>`).join('')}</select>`:''}
      <p class="err" id="payErr" role="alert"></p>`:''}
    <button class="btn" id="confirmPay" data-act="confirmPay">${due?'Pay '+peso(due):'Use credit · '+peso(use)}</button></div>`}
const PM=[{k:'gcash',n:'GCash',i:'G'},{k:'maya',n:'Maya',i:'maya'},{k:'card',n:'Card',i:'💳'},{k:'bank',n:'Bank',i:'🏦'}];
const BANKS=['AUB','BDO','BPI','China Bank','Landbank','Metrobank','PNB','RCBC','Security Bank','UnionBank'];
// returns the label to show on the ticket, or null after showing what's missing
function payMethod(){const err=m=>{const e=document.getElementById('payErr');if(e)e.textContent=m;return null},v=id=>((document.getElementById(id)||{}).value||'').trim();
  if(S.pm==='card'){const n=v('ccNum').replace(/\D/g,''),x=v('ccExp'),c=v('ccCvc');if(n.length<13||n.length>19)return err('Check the card number.');if(!/^(0[1-9]|1[0-2])\/\d{2}$/.test(x))return err('Expiry as MM/YY.');
    const [mm,yy]=x.split('/').map(Number);if(new Date(2000+yy,mm,1)<=new Date())return err('This card has expired.');if(!/^\d{3,4}$/.test(c))return err('Check the CVC.');return 'Card ···· '+n.slice(-4)}
  if(S.pm==='bank'){const b=v('bankSel');if(!b)return err('Choose your bank.');store.set('bank',b);return b}
  return S.pm==='maya'?'Maya':'GCash'}
async function confirmPay(btn){
  const ac=S.type==='aircon',ptype=effType(),f=fare(ac,S.pick.km,S.dest.km,ptype),credit=store.get('credit',0),use=Math.min(credit,f.total),due=Math.round((f.total-use)*100)/100;
  const method=due?payMethod():'Credit';if(!method)return;
  btn.disabled=true;btn.textContent='Paying…';const name=(document.getElementById('pname')||{}).value?.trim()||'';store.set('name',name);
  const id=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>x.toString(36).padStart(2,'0')).join('').slice(0,10),at=Date.now();
  const idv=ptype!=='regular'?ids()[ptype]:null;
  const t={id,idValid:idv?(idv.noExpiry?'none':idv.validUntil):'',idKind:idv?idv.kind:'',aircon:ac,dir:tripDir(),fromName:S.pick.name,fromKm:S.pick.km,toName:S.dest.name,toKm:S.dest.km,type:ptype,method,name,total:f.total,credit:use,charged:Math.round((f.total-use)*100)/100,at,exp:at+VALID_MS};
  t.token=await makeToken(t);store.set('credit',Math.round((credit-use)*100)/100);const list=store.get('tickets',[]);list.unshift(t);store.set('tickets',list.slice(0,50));
  setTimeout(()=>{S.tab='tickets';S.view='ticket';S.ticketId=id;render();window.scrollTo(0,0)},600)}

/* ---------- passenger: tickets and rating ---------- */
function qrSVG(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})}
const statusPill=t=>({paid:`<span class="pill">Paid · valid till ${esc(dayTime(t.exp))}</span>`,confirmed:t.rated?'<span class="pill gy">Rated</span>':`<span class="pill">Bus ${esc(t.bus)}</span>`,credited:`<span class="pill gy">Credited ${peso(t.total)}</span>`})[ticketState(t)];
function viewTickets(){const list=ticketsNow(),credit=store.get('credit',0);
  return `<div class="stack"><h1>My tickets</h1>${credit>0?`<div class="credit">Credit: <b>${peso(credit)}</b>. It comes off your next trip.</div>`:''}
    ${list.length?list.map(t=>`<button class="tk" data-ticket="${t.id}"><span class="bico">${BUS_SVG[t.aircon?'aircon':'ordinary']}</span>
      <span style="flex:1;min-width:0"><b style="color:#0B1A13;display:block">${esc(t.fromName)} → ${esc(t.toName)}</b><span class="fine">${t.aircon?'Aircon':'Ordinary'} · ${peso(t.total)}</span></span>${statusPill(t)}</button>`).join('')
    :`<div class="card"><p class="fine">No tickets yet. Choose where you're going on the Buses tab and pay for your trip.</p></div>`}</div>`}
function viewTicket(){const t=ticketsNow().find(x=>x.id===S.ticketId);if(!t){S.view='list';return viewTickets()}
  const st=ticketState(t),kind=t.aircon?'aircon':'ordinary',way=t.dir==='N'?'to Cebu City':'to '+END;
  const head=st==='confirmed'
    ?`<div class="card confirmed" style="text-align:center"><div class="ck"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
       <h2>Ticket confirmed</h2><p class="busno">Bus ${esc(t.bus)} · ${t.aircon?'Aircon':'Ordinary'}</p><p>Enjoy the ride! We'll get you to ${esc(t.toName)}.</p><p class="fine2">Boarded at ${esc(tfmt(t.boardedAt))}</p></div>`
    :st==='credited'
    ?`<div class="card" style="text-align:center"><h2>Not used · ${peso(t.total)} credited</h2><p class="fine">This ticket wasn't scanned within 24 hours, so the full amount went to your credit. It comes off your next trip.</p></div>`
    :`<div class="card" style="text-align:center"><span class="pill">Paid</span><h2 style="margin-top:8px">Your ticket from ${esc(t.fromName)} to ${esc(t.toName)} is paid</h2>
       <div class="qrbox" aria-label="Ticket QR code">${qrSVG(t.token)}</div><div class="code">${shortCode(t.id)}</div>
</div>`;
  return `<div class="stack"><button class="back" data-act="tickets">‹ My tickets</button>${head}
    <div class="card"><div class="kv"><span>Trip</span><b>${esc(t.fromName)} → ${esc(t.toName)}</b></div><div class="kv"><span>Bus type</span><b>${t.aircon?'Aircon':'Ordinary'}</b></div>
      <div class="kv"><span>Passenger</span><b>${esc(t.name||'')}${t.name?' · ':''}${TYPE[t.type]}</b></div>
      <div class="kv"><span>Paid</span><b>${peso(t.total)} · ${esc(t.method||'GCash')}${t.credit&&t.method!=='Credit'?` + ${peso(t.credit)} credit`:''}</b></div>
      <div class="kv"><span>${st==='paid'?'Valid until':'Was valid until'}</span><b>${esc(dayTime(t.exp))}</b></div></div>
    ${st==='confirmed'?(t.rated?`<div class="card"><p class="fine">You rated this ride <span class="stars">${'★'.repeat(t.rated)}</span>. Thank you!</p></div>`:`<button class="btn g" data-act="rate">I've arrived · rate this ride</button>`)
      :st==='paid'?`<button class="linkbtn" data-act="expire" style="align-self:center">Demo: pretend 24 hours passed without riding</button>`:''}</div>`}
const TAGS=['On time','Clean bus','Polite crew','Safe driving','Too crowded','Aircon too weak','Rough driving','Late'];
function viewRate(){const t=store.get('tickets',[]).find(x=>x.id===S.ticketId),r=S.rate;
  return `<div class="stack"><button class="back" data-act="ticketBack">‹ Ticket</button>
    <div class="card" style="text-align:center"><h1>How was your ride?</h1><p class="fine">Bus ${esc(t.bus)} · ${esc(t.fromName)} → ${esc(t.toName)}</p>
      <div class="rate" style="margin-top:12px">${[1,2,3,4,5].map(n=>`<button data-star="${n}" class="${n<=r.stars?'on':''}" aria-label="${n} star${n>1?'s':''}">★</button>`).join('')}</div></div>
    <div><p class="lbl">What stood out?</p><div class="chips">${TAGS.map(g=>`<button data-tag="${esc(g)}" aria-pressed="${r.tags.includes(g)}">${esc(g)}</button>`).join('')}</div></div>
    <div><p class="lbl">Anything else? (optional)</p><textarea id="rtext" rows="3" maxlength="400">${esc(r.text)}</textarea></div>
    <p class="fine">Only passengers with a paid ticket can rate, so every review comes from a real ride.</p>
    <button class="btn" data-act="sendRate" ${r.stars?'':'disabled'}>Send feedback</button></div>`}

/* ---------- conductor ---------- */
const condBus=()=>BUSES.find(b=>b.id===S.condBus);
function dropoffs(st){ // passengers on this trip who haven't reached their stop yet
  const used=store.get('used',{}),cash=store.get('cashpax',[]),done=store.get('dropped',{});
  const list=[...Object.entries(used).filter(([,u])=>u.trip===st.tripId).map(([id,u])=>({id,name:u.name||'Passenger',type:TYPE[u.type]||'Regular',to:u.toName,km:u.toKm,cash:false})),
    ...cash.filter(c=>c.trip===st.tripId&&c.toKm!=null).map(c=>({id:c.id,name:'Cash passenger',type:'Cash',to:c.toName,km:c.toKm,cash:true}))].filter(p=>!done[p.id]);
  return list.map(p=>{const kmLeft=st.dir==='N'?st.km-p.km:p.km-st.km;return {...p,kmLeft,min:Math.max(0,kmLeft)/SPEED}}).sort((a,b)=>a.kmLeft-b.kmLeft)}
const nextTrip=st=>`${st.bus.id}-${st.dir==='S'?st.leg:st.leg+1}-${st.dir==='S'?'N':'S'}`;
function boardingLater(st){ // scanned before the turnaround; they ride the return trip
  const used=store.get('used',{}),done=store.get('dropped',{}),nt=nextTrip(st);
  return Object.entries(used).filter(([id,u])=>u.trip===nt&&!done[id]).map(([id,u])=>({id,name:u.name||'Passenger',type:TYPE[u.type]||'Regular',to:u.toName}))}
function viewConductor(){
  const bus=condBus(),st=busState(bus),[lv]=LEVEL[st.level],drops=dropoffs(st),later=boardingLater(st),online=navigator.onLine,queue=store.get('queue',0),soon=store.get('firstAlert',15);
  const tabs=`<div class="ctabs" role="tablist">${[['scan','Scan'],['drops',`Drop-offs${drops.length+later.length?' · '+(drops.length+later.length):''}`],['count','Count']].map(([k,l])=>`<button role="tab" data-ctab="${k}" aria-selected="${S.ctab===k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(S.ctab==='scan') body=`${S.camera?`<div><video id="cam" playsinline muted></video><p class="fine" style="color:#93AA9E;margin-top:6px;text-align:center">Point at the passenger's ticket QR</p></div>`:resultBox(S.scan)}
    <button class="btn" data-act="${S.camera?'stopScan':'scan'}">${S.camera?'Stop':'Scan a ticket'}</button>
    <details class="dark"><summary style="cursor:pointer;font-weight:600">No camera? Check a ticket another way</summary>
      <div class="stack" style="margin-top:10px"><button class="btn sm" data-act="scanLocal">Check the latest ticket bought on this phone (demo)</button>
      <input type="text" id="tokIn" placeholder="Or paste a ticket code (GSB2.…)" class="dkin"><button class="btn sm g" data-act="checkTok">Check</button></div></details>`;
  else if(S.ctab==='drops') body=`${drops.length?`<p class="dh">Getting off next</p>`+drops.map(p=>`<div class="pax ${p.min<=soon?'soon':''}"><span class="av">${p.cash?'₱':esc(initials(p.name)||'P')}</span>
      <div style="min-width:0"><b>${esc(p.name)} · ${esc(p.type)}</b><small>${esc(p.to)}</small></div><div class="km"><b>${p.kmLeft<0.05?'Here':p.kmLeft.toFixed(p.kmLeft<10?1:0)+' km'}</b><small>${p.kmLeft<0.05?'':'~'+mins(p.min)}</small></div>
      <button class="x" data-drop="${esc(p.id)}" aria-label="Mark ${esc(p.name)} as dropped off">✓</button></div>`).join('')
      :later.length?'':`<div class="dark"><p class="fine">No drop-offs yet. Passengers appear here when you scan their ticket, or add a cash passenger's stop on the Count tab.</p></div>`}
    ${later.length?`<p class="dh">Riding after the turnaround · to ${st.dir==='S'?'Cebu City':END}</p>`+later.map(p=>`<div class="pax later"><span class="av">${esc(initials(p.name)||'P')}</span>
      <div style="min-width:0"><b>${esc(p.name)} · ${esc(p.type)}</b><small>${esc(p.to)}</small></div><div class="km"><small>Alerts start after the turn</small></div></div>`).join(''):''}
    <div class="dark row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><span class="fine">First alert before each stop</span>
      <span class="seg sm">${[10,15,20].map(n=>`<button data-first="${n}" aria-pressed="${soon===n}">${n} min</button>`).join('')}</span></div>
    <button class="btn sm g dkg" data-act="allowAlerts">${'Notification' in window&&Notification.permission==='granted'?'Alerts are on: sound, vibration and notification':'Turn on alerts (sound, vibration, notification)'}</button>
    <p class="fine" style="color:#93AA9E">Alerts at ${soon} minutes and again about 2 minutes (or 1 km) before each stop. In the official Android app they also work with the phone locked and without internet.</p>`;
  else body=`<div class="cnt"><button data-act="cash">+1 cash</button><button data-act="off">−1 got off</button></div>
    <div class="dark"><p class="fine">+1 cash asks for the passenger's stop (optional), so they appear in Drop-offs too.</p></div>`;
  return `<div class="stack">
    <select id="condBus" aria-label="Your bus">${BUSES.map(b=>`<option value="${b.id}" ${b.id===S.condBus?'selected':''}>Bus ${b.id} · ${b.aircon?'Aircon':'Ordinary'}</option>`).join('')}</select>
    <div class="dark row" style="justify-content:space-between"><div><b>${esc(dirName(st.dir))}</b><p class="fine">${st.status==='terminal'?'At the terminal':esc(nearText(st.km))}</p></div>
      <div style="text-align:right"><b style="font:800 24px var(--fd)" id="onb">${st.onboard}</b><span style="color:#93AA9E"> / ${bus.cap}</span><p class="fine">${lv}</p></div></div>
    ${S.alert?`<div class="alert" role="alert"><span>🔔</span><div><b>${esc(S.alert.title)}</b><br>${esc(S.alert.text)}</div><button data-act="dismiss" aria-label="Dismiss">✕</button></div>`:''}
    ${tabs}${body}
    <p class="fine" style="color:#93AA9E;text-align:center">${online?'Online':'Offline'} · tickets are checked on this phone${queue?` · ${queue} update${queue>1?'s':''} saved`:''}</p>
  </div>`}
function resultBox(sc){
  if(!sc)return `<div class="result idle"><div style="font:700 18px var(--fd);color:#fff">Ready to scan</div><p style="margin:0;font-size:14px">Tap Scan and point the camera at a passenger's ticket.</p></div>`;
  if(!sc.ok)return `<div class="result no"><div class="ck"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#C2412D" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div><h2>${esc(sc.title)}</h2><p style="margin:0">${esc(sc.msg)}</p></div>`;
  return `<div class="result ok"><div class="ck"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0E9F5B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>Paid</h2><p style="margin:0;font-size:15px">${esc(sc.who)}</p><p style="margin:0;font-size:14px">${esc(sc.route)}</p>${sc.note?`<p style="margin:0;font-size:13px;opacity:.9">${esc(sc.note)}</p>`:''}
    <div style="background:rgba(255,255,255,.16);border-radius:12px;padding:6px 12px;font-size:13px">${esc(sc.code)} · first scan · added to Drop-offs</div></div>`}
async function checkTicket(tok){
  const bus=condBus(),st=busState(bus),r=await readToken(tok);let sc;
  if(r.error)sc={ok:false,title:'Not valid',msg:r.error};
  else{const t=r.t,used=store.get('used',{});
    const tAc=t.c?t.c==='a':true;
    if(!t.x||Date.now()>t.x)sc={ok:false,title:'Expired',msg:t.x?`This ticket was valid until ${dayTime(t.x)}. Any unused amount went to the passenger's credit.`:'Old ticket format.'};
    else if(used[t.i])sc={ok:false,title:'Used already',msg:`Scanned at ${tfmt(used[t.i].at)} on Bus ${used[t.i].bus}.`};
    else if(t.d!==st.dir&&eta(st,t.fk,t.d)>30)sc={ok:false,title:'Wrong direction',msg:`This ticket is for the trip ${t.d==='N'?'to Cebu City':'to '+END}.`};
    else if(!tAc&&bus.aircon)sc={ok:false,title:'Ordinary ticket',msg:`This ticket is for an ordinary bus. Collect the difference of ${peso(fare(true,t.fk,t.tk,t.p).total-fare(false,t.fk,t.tk,t.p).total)} in cash, or let the passenger wait for an ordinary bus.`};
    else{const trip=t.d===st.dir?st.tripId:nextTrip(st); // about to turn back: file under the return trip
      used[t.i]={at:Date.now(),bus:bus.id,trip,amount:t.a,name:t.n,type:t.p,toName:t.tn,toKm:t.tk};store.set('used',used);
      store.set('board.'+trip,store.get('board.'+trip,0)+1);store.set('queue',store.get('queue',0)+1);
      sc={ok:true,who:`${t.n?t.n+' · ':''}${TYPE[t.p]||'Regular'}`,route:`${t.fn} → ${t.tn}`,code:shortCode(t.i),
        note:[tAc&&!bus.aircon?'Aircon ticket on an ordinary bus: OK.':'',t.p!=='regular'?(t.iv==='none'?'ID on file, no expiry. Check it matches.':t.iv?`ID on file, valid until ${dfmt(t.iv)}. Check it matches.`:'Check the passenger\'s ID.'):''].filter(Boolean).join(' ')}}}
  S.scan=sc;stopCamera();render();try{navigator.vibrate&&navigator.vibrate(sc.ok?80:[60,60,60])}catch(e){}
}
async function startCamera(){
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){toast('Camera not available. Use "Check a ticket another way".');return}
  S.camera=true;render();const v=document.getElementById('cam');v.srcObject=stream;await v.play();
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  const tick=()=>{if(!S.camera)return;if(v.readyState>=2){c.width=v.videoWidth;c.height=v.videoHeight;x.drawImage(v,0,0);const img=x.getImageData(0,0,c.width,c.height),code=jsQR(img.data,img.width,img.height,{inversionAttempts:'dontInvert'});
      if(code&&code.data){checkTicket(code.data);return}}scanRaf=requestAnimationFrame(tick)};scanRaf=requestAnimationFrame(tick)}
function stopCamera(){S.camera=false;cancelAnimationFrame(scanRaf);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
function cashSheet(){
  const st=busState(condBus()),ahead=PLACES.filter(p=>st.dir==='N'?p.km<st.km-0.3:p.km>st.km+0.3).sort((a,b)=>st.dir==='N'?b.km-a.km:a.km-b.km);
  const d=document.createElement('div');d.className='sheet dk';d.innerHTML=`<div class="panel" role="dialog" aria-label="Cash passenger">
    <h2>Cash passenger</h2><label class="lbl" for="cashTo">Getting off at (optional)</label>
    <select id="cashTo"><option value="">Don't add a stop</option>${ahead.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}${p.area&&!p.name.includes(p.area)?' · '+esc(p.area):''}</option>`).join('')}</select>
    <button class="btn" id="cashOk">Add passenger</button><button class="btn g" id="cashNo">Cancel</button></div>`;
  document.body.appendChild(d);d.querySelector('#cashNo').onclick=()=>d.remove();
  d.querySelector('#cashOk').onclick=()=>{const v=d.querySelector('#cashTo').value,p=PLACES.find(x=>x.name===v);
    store.set('adj.'+st.tripId,store.get('adj.'+st.tripId,0)+1);const k='cash.'+today(),c=store.get(k,{});c[S.condBus]=(c[S.condBus]||0)+1;store.set(k,c);
    if(p){const l=store.get('cashpax',[]);l.push({id:'c'+Date.now(),trip:st.tripId,toName:p.name,toKm:p.km});store.set('cashpax',l.slice(-300))}
    store.set('queue',store.get('queue',0)+1);d.remove();render();toast(p?`Added. ${p.name} is in Drop-offs.`:'Added a cash passenger.')};
}
/* drop-off alerts: about N minutes before each stop, and again about 2 minutes or 1 km before */
let audioCtx=null;
function beep(){try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();const t=audioCtx.currentTime;[0,0.22].forEach(o=>{const g=audioCtx.createGain(),osc=audioCtx.createOscillator();osc.frequency.value=880;g.gain.setValueAtTime(0.0001,t+o);g.gain.exponentialRampToValueAtTime(0.4,t+o+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+o+0.18);osc.connect(g).connect(audioCtx.destination);osc.start(t+o);osc.stop(t+o+0.2)})}catch(e){}}
function checkAlerts(){
  const st=busState(condBus()),first=store.get('firstAlert',15),done=store.get('alerted',{}),dropped=store.get('dropped',{});let fired=null,changed=false;
  dropoffs(st).forEach(p=>{
    if(p.kmLeft<-0.3){dropped[p.id]=true;store.set('adj.'+st.tripId,store.get('adj.'+st.tripId,0)-1);changed=true;return}
    const a=done[p.id]||{};
    if(!a.second&&(p.min<=2||p.kmLeft<=1)){a.second=a.first=true;fired={title:`Stop for ${p.name}`,text:`${p.to} · ${p.kmLeft<0.05?'now':p.kmLeft.toFixed(1)+' km'}`}}
    else if(!a.first&&p.min<=first){a.first=true;fired={title:`Drop-off in about ${Math.max(1,Math.round(p.min))} min`,text:`${p.name} · ${p.type} · ${p.to} · ${p.kmLeft.toFixed(1)} km`}}
    done[p.id]=a});
  store.set('alerted',done);if(changed)store.set('dropped',dropped);
  if(fired){S.alert=fired;beep();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}
    try{if('Notification' in window&&Notification.permission==='granted'&&document.hidden)new Notification('Greenspace Conductor',{body:`${fired.title}: ${fired.text}`,icon:'icons/icon-192.png',tag:'gsb-drop'})}catch(e){}
    return true}
  return changed}

/* ---------- operator ---------- */
function viewOperator(){
  const sts=BUSES.map(b=>busState(b)),used=Object.values(store.get('used',{})),ratings=store.get('ratings',[]),cash=store.get('cash.'+today(),{});
  const onRoad=sts.filter(s=>s.status==='moving').length,pax=sts.reduce((a,s)=>a+s.onboard,0),todayStr=new Date().toDateString(),appToday=used.filter(u=>new Date(u.at).toDateString()===todayStr);
  const avg=ratings.length?(ratings.reduce((a,r)=>a+r.stars,0)/ratings.length).toFixed(1):'–';
  return `<div class="stack">
    <div class="ophead"><div><h1>Fleet today · Cebu South Bus Terminal – Bato via Oslob</h1><p class="fine">Live positions, passengers on board, fares recorded and feedback. Demo data.</p></div><a class="btn replink" href="reports.html">Reports ›</a></div>
    <div class="tiles"><div class="tile"><span>Buses on the road</span><b>${onRoad} / ${BUSES.length}</b></div><div class="tile"><span>Passengers on board now</span><b>${pax.toLocaleString('en-PH')}</b></div>
      <div class="tile"><span>App tickets scanned today</span><b>${appToday.length}</b></div><div class="tile"><span>Average rating</span><b>${avg}${ratings.length?' ★':''}</b></div></div>
    <div class="card"><h2>Live map</h2><div id="map" class="map op" style="margin-top:8px"></div></div>
    <div class="grid2">
      <div class="card"><h2 style="margin-bottom:8px">Buses</h2><div class="tw"><table><thead><tr><th>Bus</th><th>Heading</th><th>Where</th><th>Signal</th><th class="n">On board</th><th>Seats</th><th class="n">App tickets</th><th class="n">Cash</th></tr></thead><tbody>
        ${sts.map(s=>{const [lv,cl]=LEVEL[s.level];return `<tr><td><b>${s.bus.id}</b> <span class="fine">${s.bus.aircon?'Aircon':'Ordinary'}</span></td><td>${s.dir==='N'?'To Cebu':'To '+END}</td>
          <td>${s.status==='terminal'?`Terminal · leaves in ${Math.ceil(s.left)} min`:esc(nearText(s.km))}</td><td>${s.estimated?`<span class="pill am">Last seen ${Math.round(s.lastSeenMin)} min</span>`:'<span class="pill">Live</span>'}</td>
          <td class="n">${s.onboard} / ${s.bus.cap}</td><td><span class="pill ${cl}">${lv}</span></td><td class="n">${appToday.filter(u=>u.bus===s.bus.id).length}</td><td class="n">${cash[s.bus.id]||0}</td></tr>`}).join('')}
      </tbody></table></div></div>
      <div class="stack"><div class="card"><h2>Passenger feedback</h2>${ratings.length?ratings.slice(0,8).map(r=>`<div class="fb"><span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5-r.stars)}</span> <span class="fine">Bus ${esc(r.bus)} · ${tfmt(r.at)}</span>
          ${r.tags.length?`<div class="chips" style="margin-top:6px">${r.tags.map(g=>`<span class="pill gy">${esc(g)}</span>`).join('')}</div>`:''}${r.text?`<p style="margin:6px 0 0">${esc(r.text)}</p>`:''}</div>`).join(''):'<p class="fine">No feedback yet. Ratings appear here after passengers rate their ride.</p>'}</div></div>
    </div></div>`}

/* ---------- render ---------- */
function render(){
  const roleBtn=(r,l)=>`<button data-role="${r}" aria-pressed="${S.role===r}">${l}</button>`,sp=speedFactor();let body='';
  if(S.role==='passenger'){
    if(S.tab==='buses')body=S.view==='idForm'?viewIdForm():S.view==='pay'?viewPay():S.view==='search'?viewSearch():S.view==='pin'?viewPin():viewHome();
    else body=S.view==='ticket'?viewTicket():S.view==='rate'?viewRate():viewTickets();
  } else if(S.role==='conductor')body=viewConductor();else body=viewOperator();
  destroyMap();document.body.classList.toggle('cond',S.role==='conductor');document.body.classList.toggle('op',S.role==='operator');
  document.getElementById('outer').innerHTML=`<div class="roles" role="group" aria-label="Demo views">${roleBtn('passenger','Passenger')}${roleBtn('conductor','Conductor')}${roleBtn('operator','Operator')}</div>
    <p>${S.role==='passenger'?'What a rider sees on their phone':S.role==='conductor'?'What the conductor sees on the bus':''}</p>`;
  app.innerHTML=`<header class="top">${LOGO()}<span class="wm">Green<b>space</b> ${S.role==='conductor'?'Conductor':'Bus'}</span>
    <div class="roles" role="group" aria-label="Demo views">${roleBtn('passenger','Passenger')}${roleBtn('conductor','Conductor')}${roleBtn('operator','Operator')}</div></header>
    <main class="${S.role==='operator'?'wide':''}"><div class="demo"><span>${sp===1?'Demo: simulated buses, real-time speed.':'Demo: simulated buses, running 10× faster.'}</span><button data-act="speed">${sp===1?'Speed up ×10':'Real time'}</button></div>${body}</main>
    ${S.role==='passenger'?`<nav class="tabs"><button data-tab="buses" aria-pressed="${S.tab==='buses'}"><span class="ti">${BUS_SVG.aircon}</span>Buses</button><button data-tab="tickets" aria-pressed="${S.tab==='tickets'}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/></svg>My tickets</button></nav>`:''}`;
  if(S.role==='passenger'&&S.tab==='buses'&&S.view==='home')homeMap();
  if(S.role==='passenger'&&S.view==='pin')pinMap();
  if(S.role==='operator')mountMap('map',{fitRoute:true,states:()=>BUSES.map(b=>({st:busState(b),nearest:false,faded:false}))});
  if(S.role==='conductor'&&S.camera){const v=document.getElementById('cam');if(v&&stream){v.srcObject=stream;v.play().catch(()=>{})}}
  const q=document.getElementById('q');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}
}
// live updates without disturbing what the user is doing
let lastFull=0;
function tick(){
  if(document.hidden&&S.role!=='conductor')return;
  if(S.role==='conductor'){const changed=checkAlerts();const busy=S.camera||document.querySelector('.sheet')||(document.activeElement&&['INPUT','SELECT'].includes(document.activeElement.tagName))||document.querySelector('details[open]');
    if(!busy&&(changed||S.ctab==='drops'||Date.now()-lastFull>4000)){lastFull=Date.now();render()}return}
  if(S.role==='passenger'&&S.tab==='buses'&&S.view==='home'){updateMap(false);if(Date.now()-lastFull>3000){lastFull=Date.now();const l=document.getElementById('busList');if(l)l.innerHTML=atTerminal()?departureRows():busRows()}return}
  // the passenger's screen flips to "Ticket confirmed" as soon as the conductor scans (same phone in this demo; over the network in the pilot)
  if(S.role==='passenger'&&S.tab==='tickets'){const before=JSON.stringify(store.get('tickets',[]).map(ticketState));const after=JSON.stringify(ticketsNow().map(ticketState));
    if(before!==after){render();const t=ticketsNow().find(x=>x.id===S.ticketId);if(t&&ticketState(t)==='confirmed'){toast(`Ticket confirmed · Bus ${t.bus}. Enjoy the ride!`);try{navigator.vibrate&&navigator.vibrate(120)}catch(e){}}}return}
  if(S.role==='operator'){updateMap(false)}
  // payment page: when the ID check finishes, apply the discount
  if(S.role==='passenger'&&S.view==='pay'&&S.ptype!=='regular'){const st=idStatus(S.ptype);if(S.idSeen==='checking'&&st==='verified'){const keep=['ccNum','ccExp','ccCvc','pname','bankSel'].map(id=>[id,(document.getElementById(id)||{}).value]);render();keep.forEach(([id,v])=>{const e=document.getElementById(id);if(e&&v!=null)e.value=v});toast(`${ids()[S.ptype].kind} confirmed · 20% off`)}S.idSeen=st}
}

/* ---------- events ---------- */
document.getElementById('outer').addEventListener('click',e=>{const b=e.target.closest('[data-role]');if(b){stopCamera();S.role=b.dataset.role;store.set('role',S.role);S.scan=null;S.view=S.role==='passenger'?'home':S.view;render()}});
app.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.role){stopCamera();S.role=d.role;store.set('role',d.role);S.scan=null;S.view=d.role==='passenger'?'home':S.view;return render()}
  if(d.tab){S.tab=d.tab;S.view=d.tab==='buses'?'home':'list';return render()}
  if(d.btype){S.type=d.btype;store.set('type',S.type);return render()}
  if(d.place){const p=PLACES.find(x=>x.name===d.place);return chosePlace(p.kind==='town'||p.kind==='terminal'?p.name:`${p.name}${p.name.includes(p.area)?'':', '+p.area}`,p.km)}
  if(d.pm){S.pm=d.pm;store.set('pm',d.pm);return render()}
  if(d.ptype){if(d.ptype!=='regular'&&!['verified','checking'].includes(idStatus(d.ptype))){S.idFor=d.ptype;S.idDraft=null;S.view='idForm';render();window.scrollTo(0,0);return}S.ptype=d.ptype;return render()}
  if(d.idkind){readIdForm();S.idDraft.kind=d.idkind;if(d.idkind!=='Senior Citizen ID')S.idDraft.noExpiry=false;return render()}
  if(d.ticket){S.ticketId=d.ticket;S.tab='tickets';S.view='ticket';render();window.scrollTo(0,0);return}
  if(d.star){S.rate.stars=+d.star;return render()}
  if(d.tag){S.rate.text=(document.getElementById('rtext')||{}).value??S.rate.text;const i=S.rate.tags.indexOf(d.tag);i<0?S.rate.tags.push(d.tag):S.rate.tags.splice(i,1);return render()}
  if(d.ctab){S.ctab=d.ctab;return render()}
  if(d.first){store.set('firstAlert',+d.first);return render()}
  if(d.drop){const dr=store.get('dropped',{});dr[d.drop]=true;store.set('dropped',dr);const st=busState(condBus());store.set('adj.'+st.tripId,store.get('adj.'+st.tripId,0)-1);return render()}
  switch(d.act){
    case 'home':S.view='home';S.q='';return render();
    case 'searchPick':S.searchFor='pick';S.q='';S.view='search';return render();
    case 'searchDest':S.searchFor='dest';S.q='';S.view='search';return render();
    case 'search':S.view='search';return render();
    case 'pin':S.view='pin';return render();
    case 'gps':return useGps(false);
    case 'pinGps':return useGps(true);
    case 'pinSet':{const p=S.pinAt;if(!p)return;const base=nearText(p.km).replace(/^(at|near) /,'');return chosePlace(`Pinned spot · near ${base}`,p.km)}
    case 'recenter':return updateMap(true);
    case 'tickets':S.view='list';return render();
    case 'ticketBack':S.view='ticket';return render();
    case 'toPay':S.ptype='regular';S.view='pay';render();window.scrollTo(0,0);return;
    case 'confirmPay':return confirmPay(t);
    case 'editId':S.idFor=S.ptype;S.idDraft=null;S.view='idForm';render();window.scrollTo(0,0);return;
    case 'idCancel':S.idDraft=null;S.view='pay';return render();
    case 'idSave':return saveId();
    case 'expire':{const list=store.get('tickets',[]),tk=list.find(x=>x.id===S.ticketId);if(tk){tk.exp=Date.now()-1;store.set('tickets',list)}render();const k=ticketsNow().find(x=>x.id===S.ticketId);return toast(k&&k.credited?`${peso(k.total)} added to your credit`:'Done')}
    case 'rate':S.rate={stars:0,tags:[],text:''};S.view='rate';return render();
    case 'sendRate':{const list=store.get('tickets',[]),tk=list.find(x=>x.id===S.ticketId);tk.rated=S.rate.stars;store.set('tickets',list);
      const rs=store.get('ratings',[]);rs.unshift({bus:tk.bus||'',stars:S.rate.stars,tags:S.rate.tags,text:(document.getElementById('rtext')||{}).value||'',at:Date.now()});store.set('ratings',rs.slice(0,200));
      S.view='ticket';render();return toast('Thanks for your feedback!')}
    case 'scan':S.scan=null;return startCamera();
    case 'stopScan':stopCamera();return render();
    case 'scanLocal':{const tk=store.get('tickets',[])[0];if(!tk)return toast('No ticket bought on this phone yet.');return checkTicket(tk.token)}
    case 'checkTok':return checkTicket((document.getElementById('tokIn')||{}).value);
    case 'cash':return cashSheet();
    case 'off':{const st=busState(condBus());if(st.onboard<=0)return toast('No one on board.');store.set('adj.'+st.tripId,store.get('adj.'+st.tripId,0)-1);store.set('queue',store.get('queue',0)+1);return render()}
    case 'dismiss':S.alert=null;return render();
    case 'allowAlerts':{beep();try{if('Notification' in window&&Notification.permission!=='granted')await Notification.requestPermission()}catch(e){}return render()}
    case 'speed':{store.set('demoSpeed',speedFactor()===1?10:1);return render()}
  }
});
app.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;const pos=e.target.selectionStart;render();const q=document.getElementById('q');if(q)q.setSelectionRange(pos,pos)}if(e.target.id==='rtext')S.rate.text=e.target.value});
app.addEventListener('change',e=>{if(e.target.id==='idPhoto')return loadIdPhoto(e.target.files[0]);if(e.target.id==='idNoExp'){readIdForm();return render()}if(e.target.id==='condBus'){S.condBus=e.target.value;store.set('condBus',S.condBus);S.scan=null;S.alert=null;render()}});
window.addEventListener('online',()=>render());window.addEventListener('offline',()=>render());

render();setInterval(tick,1000);
// Glide the buses between ticks (about 30 times a second) so they move smoothly.
let lastGlide=0;
function glide(ts){requestAnimationFrame(glide);if(!MAP||document.hidden||ts-lastGlide<33)return;lastGlide=ts;const t=now();
  for(const k in MAP.markers){const mk=MAP.markers[k],b=mk._gsBus;if(!b)continue;const st=busState(b,t),p=at(st.km);mk.setLatLng([p.lat,p.lng]);
    const r=mk.getElement()&&mk.getElement().querySelector('.rot');if(r){const rot=(st.dir==='N'?p.brg+180:p.brg)%360;r.style.transform=r.style.transform.replace(/rotate\([^)]*\)/,`rotate(${rot}deg)`)}}}
requestAnimationFrame(glide);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__gsbus={ids,idValid,idStatus,busState,eta,upcoming,nextDeparture,departures,boardingNow,atTerminal,BUSES,PLACES,TOWNS,LEN,fare,readToken,snap,S,render,dropoffs,checkAlerts};
})();
