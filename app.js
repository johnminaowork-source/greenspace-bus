/* Greenspace Bus demo.
   - Buses on the Cebu South Bus Terminal – Carcar route are simulated from the clock, so every phone sees the same buses.
   - A stretch of road has weak signal: there the app shows where the bus was last seen and estimates where it is now.
   - Tickets are signed QR codes. The conductor's phone checks the signature and remembers used tickets, with no internet.
   - Seats on board come from the simulation plus the conductor's taps (+1 cash, -1 got off) and scanned app tickets.
   Demo only: sample fares, simulated payment, and a signing key in the page. A real system signs tickets on the server. */
(function(){
'use strict';
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LOGO=(n=26)=>`<svg width="${n}" height="${n}" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#0E9F5B"/><path d="M18 6.5c-5 0-9 3.8-9 8.7 0 6.3 9 14.3 9 14.3s9-8 9-14.3c0-4.9-4-8.7-9-8.7z" fill="#fff"/><path d="M15.4 20.6v-9h3.4a2.9 2.9 0 0 1 0 5.8h-3.4" fill="none" stroke="#0E9F5B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27.5" cy="8.5" r="2.6" fill="#C8F5DD"/></svg>`;
const BUS_ICON='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 10h16M8 18v2M16 18v2"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/></svg>';
const peso=n=>'₱'+Number(n).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const tfmt=ms=>new Date(ms).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
const store={get(k,d){try{const v=localStorage.getItem('gsbus.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('gsbus.'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- route ---------- */
// km along the road from the Cebu South Bus Terminal; x/y on the schematic map (sea to the east)
const STOPS=[
  {id:'csbt',name:'Cebu South Bus Terminal',short:'Cebu City',km:0,x:300,y:46},
  {id:'pardo',name:'Basak Pardo',short:'Pardo',km:4,x:286,y:92},
  {id:'talisay',name:'Talisay City',short:'Talisay',km:10,x:262,y:142},
  {id:'minglanilla',name:'Minglanilla',short:'Minglanilla',km:17,x:222,y:192},
  {id:'naga',name:'Naga, Tinaan',short:'Naga',km:24,x:184,y:246},
  {id:'sanfernando',name:'San Fernando',short:'San Fernando',km:31,x:132,y:312},
  {id:'carcar',name:'Carcar City',short:'Carcar',km:40,x:74,y:394}];
const LEN=40, WEAK=[26,33];                    // weak-signal stretch between Naga and San Fernando
const stopById=id=>STOPS.find(s=>s.id===id);
function xyAt(km){km=Math.max(0,Math.min(LEN,km));for(let i=1;i<STOPS.length;i++){const a=STOPS[i-1],b=STOPS[i];if(km<=b.km){const f=(km-a.km)/(b.km-a.km);return [a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f]}}return [STOPS[6].x,STOPS[6].y]}
function nearStop(km){let best=STOPS[0];STOPS.forEach(s=>{if(Math.abs(s.km-km)<Math.abs(best.km-km))best=s});return best}
function placeText(km){const s=nearStop(km);return Math.abs(s.km-km)<1.2?`at ${s.short}`:`near ${s.short}`}

/* ---------- buses (simulated from the clock) ---------- */
const CYCLE=180, RUN=80, DWELL=10, SPEED=LEN/RUN;   // minutes; km per minute
const BUSES=Array.from({length:14},(_,i)=>({id:String(2401+i),aircon:i%3!==2,cap:i%3!==2?49:55,offset:i*(CYCLE/14)}));
function speedFactor(){return store.get('speed',1)}
function now(){const f=speedFactor();if(f===1)return Date.now();const base=store.get('speedBase',null)||{real:Date.now(),sim:Date.now()};return base.sim+(Date.now()-base.real)*f}
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return ((h>>>0)%1000)/1000}
const ease=p=>p+0.025*Math.sin(p*Math.PI*6);  // small speed changes along the road
function busState(bus,t=now()){
  const total=t/60000+bus.offset, m=((total%CYCLE)+CYCLE)%CYCLE, trip=Math.floor(total/CYCLE);
  let dir,km,status='moving',left=0;
  if(m<RUN){dir='S';km=LEN*ease(m/RUN)}
  else if(m<RUN+DWELL){dir='N';km=LEN;status='terminal';left=RUN+DWELL-m}
  else if(m<2*RUN+DWELL){dir='N';km=LEN*(1-ease((m-RUN-DWELL)/RUN))}
  else {dir='S';km=0;status='terminal';left=CYCLE-m}
  const tripId=`${bus.id}-${trip}-${dir}`;
  // reported position: in the weak-signal stretch the last report is where the bus entered it
  let shown=km, lastSeen=0, estimated=false;
  if(status==='moving'&&km>WEAK[0]&&km<WEAK[1]){estimated=true;const edge=dir==='S'?WEAK[0]:WEAK[1];shown=edge;lastSeen=Math.abs(km-edge)/SPEED}
  return {bus,dir,km,status,left,tripId,estimated,reportedKm:shown,lastSeenMin:lastSeen,...occupancy(bus,tripId,dir,km,status)};
}
function occupancy(bus,tripId,dir,km,status){
  const seed=hash(tripId), p=dir==='N'?(LEN-km)/LEN:km/LEN;        // progress along this trip
  // northbound fills up toward the city; southbound empties toward Carcar
  let f=dir==='N'?0.25+0.65*Math.min(1,p*1.25):0.9-0.7*p;
  if(status==='terminal')f=dir==='N'?0.15:0.35;
  let onboard=Math.round(bus.cap*f*(0.75+0.45*seed));
  onboard+=store.get('adj.'+tripId,0)+store.get('board.'+tripId,0);
  onboard=Math.max(0,Math.min(bus.cap+15,onboard));
  const free=bus.cap-onboard;
  return {onboard,free,level:free>=15?'plenty':free>=1?'few':'full'};
}
const LEVEL={plenty:['Plenty of seats',''],few:['Few seats','am'],full:['Standing only','rd']};
function eta(st,stop,dir){                     // minutes until this bus reaches the stop going in dir, or null
  if(st.dir!==dir)return null;
  const d=dir==='N'?st.km-stop.km:stop.km-st.km;
  if(d<-0.05)return null;
  return (st.status==='terminal'?st.left:0)+Math.max(0,d)/SPEED;
}

/* ---------- fares (sample: the real pilot uses the operator's fare matrix) ---------- */
const FEE=3, DISC=0.2;
function fare(bus,from,to,type){const d=Math.abs(stopById(from).km-stopById(to).km);
  let f=bus.aircon?15+Math.max(0,d-5)*2.2:13+Math.max(0,d-5)*1.8; f=Math.ceil(f);
  const disc=type!=='regular'?Math.round(f*DISC*100)/100:0;return {km:d,base:f,disc,fare:f-disc,fee:FEE,total:f-disc+FEE}}

/* ---------- tickets: signed so the conductor can check them offline ---------- */
const DEMO_KEY='greenspace-bus-demo-signing-key';   // demo only; real tickets are signed on the server
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64uStr=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
let keyP=null;
function key(){return keyP||(keyP=crypto.subtle.importKey('raw',new TextEncoder().encode(DEMO_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']))}
async function sign(s){const sig=await crypto.subtle.sign('HMAC',await key(),new TextEncoder().encode(s));return b64u(sig).slice(0,16)}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
async function makeToken(t){const body=b64uStr(JSON.stringify({i:t.id,b:t.bus,d:t.dir,f:t.from,o:t.to,p:t.type,a:t.total,v:t.date}));return `GSB1.${body}.${await sign(body)}`}
async function readToken(tok){
  const m=/^GSB1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(tok||'').trim());if(!m)return {error:'Not a Greenspace ticket'};
  if(await sign(m[1])!==m[2])return {error:'Not a valid Greenspace ticket'};
  try{return {t:JSON.parse(unb64u(m[1]))}}catch(e){return {error:'Not a valid Greenspace ticket'}}
}
const shortCode=id=>`GSB-${id.slice(0,3)}-${id.slice(3,7)}`.toUpperCase();
const TYPE={regular:'Regular',student:'Student',senior:'Senior / PWD'};

/* ---------- state ---------- */
const S={role:store.get('role','passenger'),tab:'buses',view:'list',dir:store.get('dir','N'),pickup:store.get('pickup','naga'),
  busId:null,to:null,type:'regular',ticketId:null,condBus:store.get('condBus','2401'),scan:null,camera:false,rate:{stars:0,tags:[],text:''}};
let timer=null,stream=null,scanRaf=null;
function toast(msg){document.querySelectorAll('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.textContent=msg;document.body.appendChild(d);setTimeout(()=>d.remove(),2600)}

/* ---------- map ---------- */
function mapSVG(sts,opts={}){
  const pk=stopById(S.pickup);
  let s=`<svg viewBox="0 0 360 440" role="img" aria-label="Map of the route from Cebu South Bus Terminal to Carcar with live buses">`;
  s+=`<rect width="360" height="440" fill="#DCEBF2"/>`;
  s+=`<path d="M0 0H330C318 40 322 70 306 104C292 140 286 160 262 186C236 214 226 230 206 262C186 296 166 318 146 344C122 376 112 404 98 440H0Z" fill="#EEF3EF"/>`;
  s+=`<text x="330" y="250" text-anchor="end" font-size="11" fill="#7FA0B3" font-style="italic">Bohol Strait</text>`;
  const pts=STOPS.map(x=>`${x.x},${x.y}`).join(' ');
  s+=`<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  s+=`<polyline points="${pts}" fill="none" stroke="#C9D6CF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  // weak signal stretch
  const w=[];for(let k=WEAK[0];k<=WEAK[1];k+=0.5)w.push(xyAt(k).join(','));
  s+=`<polyline points="${w.join(' ')}" fill="none" stroke="#E9B44C" stroke-width="12" stroke-linecap="round" opacity=".45"/>`;
  const wm=xyAt((WEAK[0]+WEAK[1])/2);s+=`<text x="${wm[0]+16}" y="${wm[1]+4}" font-size="10" font-weight="600" fill="#9A6A12" stroke="#DCEBF2" stroke-width="3" paint-order="stroke">Weak signal</text>`;
  STOPS.forEach(x=>{const me=x.id===S.pickup;s+=`<circle cx="${x.x}" cy="${x.y}" r="${me?0:4.5}" fill="#fff" stroke="#64746C" stroke-width="2"/>`});
  s+=`<g transform="translate(${pk.x} ${pk.y})"><circle r="15" fill="#0B1A13" opacity=".12"/><circle r="7" fill="#0B1A13" stroke="#fff" stroke-width="3"/></g>`;
  sts.forEach(st=>{
    const hl=opts.highlight===st.bus.id, mine=opts.only&&!opts.only.includes(st.bus.id);if(mine)return;
    const [x,y]=xyAt(st.km), fill=st.bus.aircon?'#0E9F5B':'#4F6B5E', arrow=st.dir==='N'?'▲':'▼';
    if(st.estimated){const [rx,ry]=xyAt(st.reportedKm);s+=`<line x1="${rx}" y1="${ry}" x2="${x}" y2="${y}" stroke="${fill}" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${rx}" cy="${ry}" r="4" fill="${fill}" opacity=".5"/>`}
    s+=`<g transform="translate(${x} ${y})" data-bus="${st.bus.id}" style="cursor:pointer">${hl?'<circle r="20" fill="#0E9F5B" opacity=".18"/>':''}
      <rect x="-20" y="-11" width="40" height="22" rx="7" fill="${st.estimated?'#fff':fill}" stroke="${st.estimated?fill:'#fff'}" stroke-width="2" ${st.estimated?'stroke-dasharray="4 3"':''}/>
      <text y="4.5" text-anchor="middle" font-size="10" font-weight="700" fill="${st.estimated?fill:'#fff'}">${arrow}${st.bus.id.slice(2)}</text></g>`});
  STOPS.forEach(x=>{const me=x.id===S.pickup;s+=`<text x="${x.x-24}" y="${x.y+4}" text-anchor="end" font-size="11" font-weight="${me?700:600}" fill="#2A3A32" stroke="#EEF3EF" stroke-width="4" paint-order="stroke">${esc(x.short)}${me?' · You':''}</text>`});
  return s+'</svg>';
}

/* ---------- passenger: buses ---------- */
function upcoming(){
  const pk=stopById(S.pickup),t=now();
  return BUSES.map(b=>busState(b,t)).map(st=>({st,m:eta(st,pk,S.dir)})).filter(x=>x.m!=null&&x.m<=120).sort((a,b)=>a.m-b.m);
}
function viewList(){
  const pk=stopById(S.pickup), ups=upcoming(), all=BUSES.map(b=>busState(b));
  const dests=S.dir==='N'?'Cebu City':'Carcar';
  return `<div class="stack">
    <div><h1>Buses to ${dests}</h1><p class="fine">From your pickup point. Times update live.</p></div>
    <div class="row" style="gap:8px">
      <select id="pickup" aria-label="Your pickup point">${STOPS.map(x=>`<option value="${x.id}" ${x.id===S.pickup?'selected':''}>${esc(x.name)}</option>`).join('')}</select>
      <div class="seg" style="flex:none;width:200px"><button data-dir="N" aria-pressed="${S.dir==='N'}">To Cebu</button><button data-dir="S" aria-pressed="${S.dir==='S'}">To Carcar</button></div>
    </div>
    <div><div class="mapbox" id="map">${mapSVG(all,{only:ups.map(u=>u.st.bus.id)})}</div>
      <div class="legend"><span><i style="background:#0E9F5B"></i>Aircon</span><span><i style="background:#4F6B5E"></i>Ordinary</span><span><i style="background:#fff;border:2px dashed #0E9F5B"></i>Estimated (weak signal)</span><span>● You</span></div></div>
    <div class="stack" id="busList">${busRows(ups)}</div>
    <p class="fine" style="text-align:center">No data where you are? In the pilot, text <b>BUS ${esc(pk.short.toUpperCase())}</b> to get the next arrivals by SMS.</p>
  </div>`;
}
function busRows(ups){
  if(!ups.length)return `<div class="card"><p class="fine">No buses heading your way in the next 2 hours.</p></div>`;
  return ups.slice(0,6).map(({st,m})=>{const [lv,cl]=LEVEL[st.level];
    const when=st.status==='terminal'?`Leaves ${st.dir==='N'?'Carcar':'the terminal'} in ${Math.ceil(st.left)} min`:st.estimated?`<span class="est">Last seen ${Math.round(st.lastSeenMin)} min ago ${placeText(st.reportedKm)} · estimated</span>`:`Now ${placeText(st.km)}`;
    return `<button class="bus" data-open="${st.bus.id}"><span class="bi ${st.bus.aircon?'':'ord'}">${BUS_ICON}</span>
      <span class="t"><b>Bus ${st.bus.id} · ${st.bus.aircon?'Aircon':'Ordinary'}</b><span>${when}</span><br><span class="pill ${cl}" style="margin-top:4px">${lv}</span></span>
      <span class="eta"><b>${m<1?'Now':Math.round(m)+' min'}</b><span>${st.estimated?'about · ':''}to you</span></span></button>`}).join('');
}

/* ---------- passenger: one bus, fare and payment ---------- */
function viewBus(){
  const bus=BUSES.find(b=>b.id===S.busId), st=busState(bus), pk=stopById(S.pickup), m=eta(st,pk,S.dir);
  const dests=STOPS.filter(x=>S.dir==='N'?x.km<pk.km:x.km>pk.km);
  if(!S.to||!dests.some(d=>d.id===S.to))S.to=(dests[0]||{}).id;
  const [lv,cl]=LEVEL[st.level];
  const f=S.to?fare(bus,S.pickup,S.to,S.type):null;
  return `<div class="stack">
    <button class="back" data-act="back">‹ All buses</button>
    <div><h1>Bus ${bus.id} · ${bus.aircon?'Aircon':'Ordinary'}</h1><p class="fine">${S.dir==='N'?'Carcar → Cebu South Bus Terminal':'Cebu South Bus Terminal → Carcar'}</p></div>
    <div class="card row" style="justify-content:space-between"><div><p class="fine">Arrives at ${esc(pk.short)}</p><div class="big">${m==null?'Passed':m<1?'Now':Math.round(m)+' min'}</div>
      ${st.estimated?`<p class="est">Weak signal: last seen ${Math.round(st.lastSeenMin)} min ago, time estimated</p>`:''}</div>
      <div style="text-align:right"><span class="pill ${cl}">${lv}</span><p class="fine" style="margin-top:4px">${st.onboard} on board · ${bus.cap} seats</p></div></div>
    <div class="mapbox">${mapSVG([st],{highlight:bus.id})}</div>
    ${dests.length?`<div class="card stack" style="gap:10px">
      <div><p class="lbl">Get off at</p><select id="dest">${dests.map(d=>`<option value="${d.id}" ${d.id===S.to?'selected':''}>${esc(d.name)}</option>`).join('')}</select></div>
      <div><p class="lbl">Passenger</p><div class="seg">${Object.entries(TYPE).map(([k,v])=>`<button data-type="${k}" aria-pressed="${S.type===k}">${v}</button>`).join('')}</div>
        ${S.type!=='regular'?'<p class="fine" style="margin-top:6px">20% off. Show your ID to the conductor when you board.</p>':''}</div>
      <div><div class="kv"><span>Fare, ${f.km} km${bus.aircon?', aircon':''}</span><b>${peso(f.base)}</b></div>
        ${f.disc?`<div class="kv"><span>${TYPE[S.type]} discount</span><b>−${peso(f.disc)}</b></div>`:''}
        <div class="kv"><span>Booking fee</span><b>${peso(f.fee)}</b></div><div class="kv"><span><b>Total</b></span><b>${peso(f.total)}</b></div></div>
      <p class="fine">Sample fares for the demo. The pilot uses the bus company's official fare matrix.</p></div>
    <button class="btn" data-act="pay" ${m==null?'disabled':''}>Pay ${peso(f.total)}</button>
    <p class="fine" style="text-align:center">If this bus is full, your ticket works on the next bus on this route today.</p>`
    :`<div class="card"><p class="fine">This is the last stop in this direction.</p></div>`}
  </div>`;
}
function paySheet(){
  const bus=BUSES.find(b=>b.id===S.busId), f=fare(bus,S.pickup,S.to,S.type);
  const d=document.createElement('div');d.className='sheet';d.innerHTML=`<div class="panel" role="dialog" aria-label="Pay">
    <h2>Pay ${peso(f.total)}</h2>
    <div class="gcash"><span class="lg">G</span><div><b style="color:#0B1A13">GCash</b><p class="fine">Demo: no money is charged.</p></div></div>
    <div class="kv"><span>Bus ${bus.id} · ${esc(stopById(S.pickup).short)} → ${esc(stopById(S.to).short)}</span><b>${peso(f.total)}</b></div>
    <button class="btn" id="confirmPay">Confirm payment</button><button class="btn g" id="cancelPay">Cancel</button></div>`;
  document.body.appendChild(d);
  d.querySelector('#cancelPay').onclick=()=>d.remove();
  d.querySelector('#confirmPay').onclick=async e=>{e.target.disabled=true;e.target.textContent='Paying…';
    const id=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>x.toString(36).padStart(2,'0')).join('').slice(0,10);
    const t={id,bus:bus.id,aircon:bus.aircon,dir:S.dir,from:S.pickup,to:S.to,type:S.type,total:f.total,date:today(),at:Date.now()};
    t.token=await makeToken(t);
    const list=store.get('tickets',[]);list.unshift(t);store.set('tickets',list.slice(0,50));
    setTimeout(()=>{d.remove();S.tab='tickets';S.view='ticket';S.ticketId=id;render();toast('Paid. Show this ticket when you board.')},700)};
}

/* ---------- passenger: tickets and rating ---------- */
function qrSVG(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})}
function viewTickets(){
  const list=store.get('tickets',[]);
  return `<div class="stack"><h1>My tickets</h1>
    ${list.length?list.map(t=>`<button class="tk" data-ticket="${t.id}"><span class="bi ${t.aircon?'':'ord'}">${BUS_ICON}</span>
      <span style="flex:1;min-width:0"><b style="color:#0B1A13;display:block">${esc(stopById(t.from).short)} → ${esc(stopById(t.to).short)}</b><span class="fine">Bus ${t.bus} · ${t.date===today()?'Today':esc(t.date)} · ${peso(t.total)}</span></span>
      ${t.rated?'<span class="pill gy">Rated</span>':t.date===today()?'<span class="pill">Valid today</span>':'<span class="pill gy">Expired</span>'}</button>`).join('')
    :`<div class="card"><p class="fine">No tickets yet. Choose a bus on the Buses tab to buy one.</p></div>`}</div>`;
}
function viewTicket(){
  const t=store.get('tickets',[]).find(x=>x.id===S.ticketId);if(!t){S.view='list';return viewTickets()}
  return `<div class="stack">
    <button class="back" data-act="tickets">‹ My tickets</button>
    <div class="card" style="text-align:center"><h2>Bus ${t.bus} · ${t.aircon?'Aircon':'Ordinary'}</h2><p class="fine">${esc(stopById(t.from).name)} → ${esc(stopById(t.to).name)}</p>
      <div class="qrbox" aria-label="Ticket QR code">${qrSVG(t.token)}</div><div class="code">${shortCode(t.id)}</div></div>
    <div class="card"><div class="kv"><span>Passenger</span><b>${TYPE[t.type]}</b></div><div class="kv"><span>Paid</span><b>${peso(t.total)} · GCash</b></div>
      <div class="kv"><span>Valid</span><b>${t.date===today()?'Today, on Bus '+t.bus+' or the next bus on this route':'Expired'}</b></div></div>
    <p class="fine" style="text-align:center">Show this to the conductor when you board. It works without signal.</p>
    ${t.rated?`<div class="card"><p class="fine">You rated this ride <span class="stars">${'★'.repeat(t.rated)}</span>. Thank you!</p></div>`:`<button class="btn g" data-act="rate">I've arrived · rate this ride</button>`}
  </div>`;
}
const TAGS=['On time','Clean bus','Polite crew','Safe driving','Too crowded','Aircon too weak','Rough driving','Late'];
function viewRate(){
  const t=store.get('tickets',[]).find(x=>x.id===S.ticketId), r=S.rate;
  return `<div class="stack"><button class="back" data-act="ticketBack">‹ Ticket</button>
    <div class="card" style="text-align:center"><h1>How was your ride?</h1><p class="fine">Bus ${t.bus} · ${esc(stopById(t.from).short)} → ${esc(stopById(t.to).short)}</p>
      <div class="rate" style="margin-top:12px">${[1,2,3,4,5].map(n=>`<button data-star="${n}" class="${n<=r.stars?'on':''}" aria-label="${n} star${n>1?'s':''}">★</button>`).join('')}</div></div>
    <div><p class="lbl">What stood out?</p><div class="chips">${TAGS.map(g=>`<button data-tag="${esc(g)}" aria-pressed="${r.tags.includes(g)}">${esc(g)}</button>`).join('')}</div></div>
    <div><p class="lbl">Anything else? (optional)</p><textarea id="rtext" rows="3" maxlength="400">${esc(r.text)}</textarea></div>
    <p class="fine">Only passengers with a paid ticket can rate, so every review comes from a real ride.</p>
    <button class="btn" data-act="sendRate" ${r.stars?'':'disabled'}>Send feedback</button></div>`;
}

/* ---------- conductor ---------- */
function viewConductor(){
  const bus=BUSES.find(b=>b.id===S.condBus), st=busState(bus), sc=S.scan, online=navigator.onLine, queue=store.get('queue',0);
  const [lv]=LEVEL[st.level];
  return `<div class="stack">
    <div class="row"><select id="condBus" aria-label="Your bus">${BUSES.map(b=>`<option value="${b.id}" ${b.id===S.condBus?'selected':''}>Bus ${b.id} · ${b.aircon?'Aircon':'Ordinary'}</option>`).join('')}</select></div>
    <div class="dark row" style="justify-content:space-between"><div><b>${st.dir==='N'?'To Cebu City':'To Carcar'}</b><p class="fine">${st.status==='terminal'?'At the terminal':esc(placeText(st.km))}</p></div>
      <div style="text-align:right"><b style="font:800 24px var(--fd)">${st.onboard}</b><span style="color:#93AA9E"> / ${bus.cap}</span><p class="fine">${lv}</p></div></div>
    ${S.camera?`<div><video id="cam" playsinline muted></video><p class="fine" style="color:#93AA9E;margin-top:6px;text-align:center">Point at the passenger's ticket QR</p></div>`:resultBox(sc)}
    <div class="cnt"><button data-act="cash">+1 cash</button><button data-act="off">−1 got off</button><button class="p" data-act="${S.camera?'stopScan':'scan'}">${S.camera?'Stop':'Scan'}</button></div>
    <details class="dark"><summary style="cursor:pointer;font-weight:600">No camera? Check a ticket another way</summary>
      <div class="stack" style="margin-top:10px"><button class="btn sm" data-act="scanLocal">Check the latest ticket bought on this phone (demo)</button>
      <input type="text" id="tokIn" placeholder="Or paste a ticket code (GSB1.…)" style="background:#0B1A13;border-color:#2B4A3A;color:#fff"><button class="btn sm g" data-act="checkTok">Check</button></div></details>
    <p class="fine" style="color:#93AA9E;text-align:center">${online?'Online':'Offline'} · tickets are checked on this phone${queue?` · ${queue} update${queue>1?'s':''} saved, ${online?'synced':'will sync when online'}`:''}</p>
  </div>`;
}
function resultBox(sc){
  if(!sc)return `<div class="result idle"><div style="font:700 18px var(--fd);color:#fff">Ready to scan</div><p style="margin:0;font-size:14px">Tap Scan and point the camera at a passenger's ticket.</p></div>`;
  if(!sc.ok)return `<div class="result no"><div class="ck"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#C2412D" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div><h2>${esc(sc.title)}</h2><p style="margin:0">${esc(sc.msg)}</p></div>`;
  return `<div class="result ok"><div class="ck"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0E9F5B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>Paid</h2><p style="margin:0;font-size:15px">${esc(sc.type)} · ${esc(sc.route)}</p>${sc.note?`<p style="margin:0;font-size:13px;opacity:.9">${esc(sc.note)}</p>`:''}
    <div style="background:rgba(255,255,255,.16);border-radius:12px;padding:6px 12px;font-size:13px">${esc(sc.code)} · first scan</div></div>`;
}
async function checkTicket(tok){
  const bus=BUSES.find(b=>b.id===S.condBus), st=busState(bus), r=await readToken(tok);
  let sc;
  if(r.error) sc={ok:false,title:'Not valid',msg:r.error};
  else {const t=r.t, used=store.get('used',{});
    if(t.v!==today()) sc={ok:false,title:'Expired',msg:`This ticket was for ${t.v}.`};
    else if(used[t.i]) sc={ok:false,title:'Used already',msg:`Scanned at ${tfmt(used[t.i].at)} on Bus ${used[t.i].bus}.`};
    else if(t.d!==st.dir) sc={ok:false,title:'Wrong direction',msg:`This ticket is for the trip ${t.d==='N'?'to Cebu City':'to Carcar'}.`};
    else {used[t.i]={at:Date.now(),bus:bus.id,trip:st.tripId,amount:t.a};store.set('used',used);
      store.set('board.'+st.tripId,store.get('board.'+st.tripId,0)+1);store.set('queue',store.get('queue',0)+1);
      sc={ok:true,type:TYPE[t.p]||'Regular',route:`${stopById(t.f).short} → ${stopById(t.o).short}`,code:shortCode(t.i),
        note:t.b!==bus.id?`Bought for Bus ${t.b}: valid on the next bus on this route.`:(t.p!=='regular'?'Check the passenger\'s ID for the discount.':'')}}}
  S.scan=sc;stopCamera();render();try{navigator.vibrate&&navigator.vibrate(sc.ok?80:[60,60,60])}catch(e){}
}
async function startCamera(){
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){toast('Camera not available. Use "Check a ticket another way".');return}
  S.camera=true;render();const v=document.getElementById('cam');v.srcObject=stream;await v.play();
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  const tick=()=>{if(!S.camera)return;if(v.readyState>=2){c.width=v.videoWidth;c.height=v.videoHeight;x.drawImage(v,0,0);
      const img=x.getImageData(0,0,c.width,c.height),code=jsQR(img.data,img.width,img.height,{inversionAttempts:'dontInvert'});
      if(code&&code.data){checkTicket(code.data);return}}scanRaf=requestAnimationFrame(tick)};
  scanRaf=requestAnimationFrame(tick);
}
function stopCamera(){S.camera=false;cancelAnimationFrame(scanRaf);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}

/* ---------- operator dashboard ---------- */
function viewOperator(){
  const sts=BUSES.map(b=>busState(b)), used=Object.values(store.get('used',{})), d=today();
  const ratings=store.get('ratings',[]), cash=store.get('cash.'+d,{});
  const onRoad=sts.filter(s=>s.status==='moving').length, pax=sts.reduce((a,s)=>a+s.onboard,0);
  const appToday=used.filter(u=>new Date(u.at).toDateString()===new Date().toDateString());
  const avg=ratings.length?(ratings.reduce((a,r)=>a+r.stars,0)/ratings.length).toFixed(1):'–';
  return `<div class="stack">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap"><div><h1>Fleet today · Cebu South Bus Terminal – Carcar</h1><p class="fine">Live positions, passengers on board, fares recorded and feedback. Demo data.</p></div></div>
    <div class="tiles"><div class="tile"><span>Buses on the road</span><b>${onRoad} / ${BUSES.length}</b></div><div class="tile"><span>Passengers on board now</span><b>${pax.toLocaleString('en-PH')}</b></div>
      <div class="tile"><span>App tickets scanned today</span><b>${appToday.length}</b></div><div class="tile"><span>Average rating</span><b>${avg}${ratings.length?' ★':''}</b></div></div>
    <div class="grid2">
      <div class="card"><h2 style="margin-bottom:8px">Buses</h2><div class="tw"><table><thead><tr><th>Bus</th><th>Heading</th><th>Where</th><th>Signal</th><th class="n">On board</th><th>Seats</th><th class="n">App tickets</th><th class="n">Cash recorded</th></tr></thead><tbody>
        ${sts.map(s=>{const [lv,cl]=LEVEL[s.level];return `<tr><td><b>${s.bus.id}</b> <span class="fine">${s.bus.aircon?'Aircon':'Ordinary'}</span></td><td>${s.dir==='N'?'To Cebu':'To Carcar'}</td>
          <td>${s.status==='terminal'?`Terminal · leaves in ${Math.ceil(s.left)} min`:esc(placeText(s.km))}</td><td>${s.estimated?`<span class="pill am">Last seen ${Math.round(s.lastSeenMin)} min</span>`:'<span class="pill">Live</span>'}</td>
          <td class="n">${s.onboard} / ${s.bus.cap}</td><td><span class="pill ${cl}">${lv}</span></td><td class="n">${appToday.filter(u=>u.bus===s.bus.id).length}</td><td class="n">${cash[s.bus.id]||0}</td></tr>`}).join('')}
      </tbody></table></div></div>
      <div class="stack"><div class="card"><h2>Map</h2><div class="mapbox" style="margin-top:8px">${mapSVG(sts)}</div></div>
        <div class="card"><h2>Passenger feedback</h2>${ratings.length?ratings.slice(0,8).map(r=>`<div class="fb"><span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5-r.stars)}</span> <span class="fine">Bus ${esc(r.bus)} · ${tfmt(r.at)}</span>
          ${r.tags.length?`<div class="chips" style="margin-top:6px">${r.tags.map(g=>`<span class="pill gy">${esc(g)}</span>`).join('')}</div>`:''}${r.text?`<p style="margin:6px 0 0">${esc(r.text)}</p>`:''}</div>`).join(''):'<p class="fine">No feedback yet. Ratings appear here after passengers rate their ride.</p>'}</div></div>
    </div></div>`;
}

/* ---------- render ---------- */
function render(){
  const roleBtn=(r,l)=>`<button data-role="${r}" aria-pressed="${S.role===r}">${l}</button>`;
  const sp=speedFactor();
  let body='';
  if(S.role==='passenger'){
    if(S.tab==='buses')body=S.view==='bus'?viewBus():viewList();
    else body=S.view==='ticket'?viewTicket():S.view==='rate'?viewRate():viewTickets();
  } else if(S.role==='conductor') body=viewConductor(); else body=viewOperator();
  document.body.classList.toggle('cond',S.role==='conductor');
  app.innerHTML=`<header class="top">${LOGO()}<span class="wm">Green<b>space</b> ${S.role==='conductor'?'Conductor':'Bus'}</span>
    <div class="roles" role="group" aria-label="Demo views">${roleBtn('passenger','Passenger')}${roleBtn('conductor','Conductor')}${roleBtn('operator','Operator')}</div></header>
    <main class="${S.role==='operator'?'wide':''}"><div class="demo"><span>Demo: simulated buses and payments.</span><button data-act="speed">${sp===1?'Speed up ×10':'Normal speed'}</button></div>${body}</main>
    ${S.role==='passenger'?`<nav class="tabs"><button data-tab="buses" aria-pressed="${S.tab==='buses'}">${BUS_ICON}Buses</button><button data-tab="tickets" aria-pressed="${S.tab==='tickets'}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/></svg>My tickets</button></nav>`:''}`;
  if(S.role==='conductor'&&S.camera){const v=document.getElementById('cam');if(v&&stream){v.srcObject=stream;v.play().catch(()=>{})}}
}
// refresh the live parts without disturbing what the user is doing
function tick(){
  if(document.hidden)return;
  if(S.role==='passenger'&&S.tab==='buses'&&S.view==='list'){const all=BUSES.map(b=>busState(b)),ups=upcoming();
    const m=document.getElementById('map');if(m)m.innerHTML=mapSVG(all,{only:ups.map(u=>u.st.bus.id)});const l=document.getElementById('busList');if(l)l.innerHTML=busRows(ups);return}
  if(S.role==='passenger'&&S.view==='bus'){const sel=document.activeElement&&document.activeElement.tagName==='SELECT';if(!sel)render();return}
  if(S.role==='operator')render();
  if(S.role==='conductor'&&!S.camera&&!(document.activeElement&&['INPUT','SELECT','SUMMARY'].includes(document.activeElement.tagName))&&!document.querySelector('details[open]'))render();
}

/* ---------- events ---------- */
app.addEventListener('click',async e=>{
  const t=e.target.closest('button,[data-bus]');if(!t)return;const d=t.dataset;
  if(d.role){stopCamera();S.role=d.role;store.set('role',d.role);S.scan=null;return render()}
  if(d.tab){S.tab=d.tab;S.view='list';return render()}
  if(d.dir){S.dir=d.dir;store.set('dir',d.dir);return render()}
  if(d.open||d.bus){S.busId=d.open||d.bus;S.view='bus';S.to=null;S.role==='passenger'&&render();window.scrollTo(0,0);return}
  if(d.type){S.type=d.type;return render()}
  if(d.ticket){S.ticketId=d.ticket;S.view='ticket';return render()}
  if(d.star){S.rate.stars=+d.star;return render()}
  if(d.tag){const i=S.rate.tags.indexOf(d.tag);i<0?S.rate.tags.push(d.tag):S.rate.tags.splice(i,1);S.rate.text=(document.getElementById('rtext')||{}).value||S.rate.text;return render()}
  switch(d.act){
    case 'back':S.view='list';return render();
    case 'tickets':S.view='list';return render();
    case 'ticketBack':S.view='ticket';return render();
    case 'pay':return paySheet();
    case 'rate':S.rate={stars:0,tags:[],text:''};S.view='rate';return render();
    case 'sendRate':{const list=store.get('tickets',[]),tk=list.find(x=>x.id===S.ticketId);tk.rated=S.rate.stars;store.set('tickets',list);
      const rs=store.get('ratings',[]);rs.unshift({bus:tk.bus,stars:S.rate.stars,tags:S.rate.tags,text:(document.getElementById('rtext')||{}).value||'',at:Date.now()});store.set('ratings',rs.slice(0,200));
      S.view='ticket';render();return toast('Thanks for your feedback!')}
    case 'scan':S.scan=null;return startCamera();
    case 'stopScan':stopCamera();return render();
    case 'scanLocal':{const tk=store.get('tickets',[])[0];if(!tk)return toast('No ticket bought on this phone yet.');return checkTicket(tk.token)}
    case 'checkTok':return checkTicket((document.getElementById('tokIn')||{}).value);
    case 'cash':case 'off':{const st=busState(BUSES.find(b=>b.id===S.condBus));
      if(d.act==='off'&&st.onboard<=0)return toast('No one on board.');
      store.set('adj.'+st.tripId,store.get('adj.'+st.tripId,0)+(d.act==='cash'?1:-1));
      if(d.act==='cash'){const k='cash.'+today(),c=store.get(k,{});c[S.condBus]=(c[S.condBus]||0)+1;store.set(k,c)}
      store.set('queue',store.get('queue',0)+1);return render()}
    case 'speed':{const f=speedFactor()===1?10:1;store.set('speedBase',{real:Date.now(),sim:now()});store.set('speed',f);return render()}
  }
});
app.addEventListener('change',e=>{
  if(e.target.id==='pickup'){S.pickup=e.target.value;store.set('pickup',S.pickup);render()}
  if(e.target.id==='dest'){S.to=e.target.value;render()}
  if(e.target.id==='condBus'){S.condBus=e.target.value;store.set('condBus',S.condBus);S.scan=null;render()}
});
app.addEventListener('input',e=>{if(e.target.id==='rtext')S.rate.text=e.target.value});
window.addEventListener('online',render);window.addEventListener('offline',render);

render();timer=setInterval(tick,2000);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__gsbus={busState,BUSES,STOPS,fare,readToken,makeToken,S,render};
})();
