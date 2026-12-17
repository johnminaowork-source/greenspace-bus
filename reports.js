/* Greenspace Bus · Reports for Ceres.
   Demo: the history is simulated (the same numbers every time for the same day), and real tickets and ratings
   made in the demo on this device are added to today. In the pilot these numbers come from the ticket database. */
'use strict';
const ACCESS='CERES-DEMO';            // demo access code to share with Ceres; not a password (the pilot uses work-email sign-in)
const store={get(k,d){try{const v=localStorage.getItem('gsbus.'+k);return v==null?d:(JSON.parse(v)??d)}catch(e){return d}},set(k,v){try{localStorage.setItem('gsbus.'+k,JSON.stringify(v))}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Math.round(n).toLocaleString('en-PH');
const peso=n=>'₱'+num(n);
const pesoK=n=>n>=1e6?'₱'+(n/1e6).toFixed(2)+'M':n>=1e4?'₱'+Math.round(n/1000)+'K':peso(n);
const pct=(a,b)=>b?Math.round(a/b*100):0;

/* ---------- route and towns (same as the app) ---------- */
const R=(window.GSB_ROUTE||[]).map(p=>({lat:p[0],lng:p[1]}));
function hav(a,b){const r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lng-a.lng)*r,x=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(x))}
const CUM=[0];for(let i=1;i<R.length;i++)CUM.push(CUM[i-1]+hav(R[i-1],R[i]));
function snapKm(p){const k=111.32,cx=Math.cos(p.lat*Math.PI/180);let best={d:1e9,km:0};
  for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i],ax=a.lng*k*cx,ay=a.lat*k,bx=b.lng*k*cx,by=b.lat*k,px=p.lng*k*cx,py=p.lat*k,dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;
    const t=L?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/L)):0,d=Math.hypot(px-ax-t*dx,py-ay-t*dy);if(d<best.d)best={d,km:CUM[i-1]+t*(CUM[i]-CUM[i-1])}}
  return best.km}
// [town, stop name, lat, lng, share of riders boarding or getting off there]
const TOWN_PTS=[['Cebu City','Cebu South Bus Terminal',10.2953,123.8939,30],['Talisay','Tabunok',10.2626,123.8384,6],['Minglanilla','Minglanilla',10.2455,123.796,6],['Naga','Naga',10.2088,123.7588,6],
  ['San Fernando','San Fernando',10.1627,123.7069,4],['Carcar','Carcar',10.1057,123.6405,9],['Sibonga','Sibonga',10.018,123.6169,4],['Argao','Argao',9.8813,123.6075,7],
  ['Dalaguete','Dalaguete',9.7617,123.5333,5],['Alcoy','Alcoy',9.7087,123.5067,3],['Boljoon','Boljoon',9.6293,123.4799,3],['Oslob','Oslob',9.5201,123.4308,7],
  ['Santander','Santander',9.4170,123.3340,3],['Bato','Bato Terminal',9.4555,123.3017,10]];
const STOPS=TOWN_PTS.map(([town,name,lat,lng,w])=>({town,name,km:snapKm({lat,lng}),w}));
const W_TOTAL=STOPS.reduce((a,s)=>a+s.w,0);
const DISC=0.2;
function fare(aircon,km,type){let f=aircon?15+Math.max(0,km-5)*2.2:13+Math.max(0,km-5)*1.8;f=Math.round(f);return type==='regular'?f:Math.round(f*(1-DISC)*100)/100}

/* ---------- fleet and conductors (demo names) ---------- */
const CONDUCTORS=['R. Dela Cruz','M. Santos','J. Villanueva','A. Reyes','L. Garcia','P. Mendoza','C. Bautista','E. Ramos','D. Aquino','F. Navarro','G. Castillo','H. Flores',
  'I. Torres','K. Morales','N. Gonzales','O. Fernandez','Q. Lopez','S. Rivera','T. Jimenez','U. Cruz','V. Mercado','W. Pascual','Y. Salazar','Z. Domingo',
  'B. Ocampo','R. Tan','M. Lim','J. Uy','A. Sy','L. Co','P. Go','C. Ong'];
const BUSES=Array.from({length:32},(_,i)=>({id:String(2401+i),aircon:i%2===0,cap:i%2===0?49:55,conductor:CONDUCTORS[i]}));
const LEAK={'2405':.085,'2414':.035,'2427':.05};        // demo: three conductors whose cash often comes up short
const QUALITY=Object.fromEntries(BUSES.map((b,i)=>[b.id,[4.6,4.4,4.7,4.0,4.5,4.3,4.6,4.8][i%8]]));
const HOURS=[0,0,0,0,90,260,410,380,300,210,170,160,175,165,180,240,330,360,250,140,80,40,0,0];
const HOURS_SUM=HOURS.reduce((a,b)=>a+b,0);
const DOW=[1.15,.95,.93,.97,1,1.12,1.2];                // Sun..Sat
const METHODS=['GCash','Maya','Card','Bank'],M_W=[.55,.24,.13,.08];
const COMMENTS={5:['Cold aircon and the conductor woke me before {t}.','Bus came when the app said. Easy.','Paid with GCash, no need for coins.','Comfortable ride all the way to {t}.','Friendly conductor, clean bus.'],
  4:['Easy to pay with Maya. Seats were full until {t}.','Good ride, a bit warm near the back.','App was right about the time, give or take 5 minutes.','Clean bus. Music was a bit loud.'],
  3:['Waited 20 minutes at {t}, the app said 8.','Bus was full from Carcar, had to stand.','Okay ride, aircon weak.'],
  2:['Conductor asked for cash even though I had the app ticket.','Very crowded and hot. Bus stopped a long time at {t}.'],
  1:['Bus never came at {t}. Took the next one an hour later.','Driver was rude and drove too fast.']};

/* ---------- deterministic random numbers per day and bus ---------- */
function rng(seed){let h=1779033703^seed.length;for(let i=0;i<seed.length;i++){h=Math.imul(h^seed.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  let a=h>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pick=(r,arr,w)=>{let x=r()*(w?w.reduce((a,b)=>a+b,0):arr.length);if(!w)return arr[Math.floor(x)];for(let i=0;i<arr.length;i++){x-=w[i];if(x<0)return arr[i]}return arr[arr.length-1]};
const pickStop=(r,not)=>{for(;;){let x=r()*W_TOTAL;for(const s of STOPS){x-=s.w;if(x<0){if(s!==not)return s;break}}}};
const HOUR_IDX=HOURS.map((_,i)=>i),HOUR_W=HOURS;

/* ---------- dates ---------- */
const dkey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fromKey=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=fromKey(k);d.setDate(d.getDate()+n);return dkey(d)};
const todayKey=()=>dkey(new Date());
const daysBetween=(a,b)=>Math.round((fromKey(b)-fromKey(a))/864e5);
const fmtDay=k=>fromKey(k).toLocaleDateString('en-PH',{month:'short',day:'numeric'});
const fmtDow=k=>fromKey(k).toLocaleDateString('en-PH',{weekday:'short'})+' '+fromKey(k).getDate();
const START=addDays(todayKey(),-365);

/* ---------- one day of simulated operations ---------- */
const memo=new Map();
function emptyBus(b){return {id:b.id,aircon:b.aircon,conductor:b.conductor,trips:0,pax:0,loadSum:0,loadN:0,fares:0,app:0,cash:0,cashIn:0,methods:{},types:{regular:0,student:0,senior:0},disc:0,km:0,stars:0,rated:0}}
function dayData(k,cut){                                 // cut: hour of day (with fraction) to stop at, for "so far today"
  const id=k+'|'+(cut==null?'':cut.toFixed(2));if(memo.has(id))return memo.get(id);
  const d=fromKey(k),dow=DOW[d.getDay()],age=daysBetween(START,k),appShare=.27+.13*Math.min(1,Math.max(0,age/365)),growth=.94+.06*Math.min(1,age/365);
  const out={k,buses:{},hours:new Array(24).fill(0),stops:{},od:{},credit:{made:0,used:0,n:0},ids:{checked:0,refused:0},ratings:[]};
  for(const s of STOPS)out.stops[s.name]={on:0,off:0};
  for(const b of BUSES){
    const r=rng(k+'#'+b.id),x=emptyBus(b);out.buses[b.id]=x;
    if(r()<.03)continue;                                  // in the garage for maintenance
    const trips=2+(r()<.22?1:0),perTrip=Math.round(b.cap*(.95+.5*r())*dow*growth),load=Math.min(98,Math.round((.55+.3*r())*dow*100));
    let kept=0;
    for(let t=0;t<trips;t++){
      let tripPax=0;
      for(let p=0;p<perTrip;p++){
        const h=pick(r,HOUR_IDX,HOUR_W),hf=h+r();
        const on=pickStop(r),off=pickStop(r,on),km=Math.max(3,Math.abs(on.km-off.km));
        const tr=r(),type=tr<.083?'student':tr<.19?'senior':'regular';
        const isApp=r()<(type==='student'?appShare*1.25:type==='senior'?appShare*.55:appShare);
        const method=isApp?pick(r,METHODS,M_W):'Cash';const f=fare(b.aircon,km,type);
        const rateR=r(),idR=r(),crR=r();
        if(cut!=null&&hf>cut)continue;
        tripPax++;x.pax++;x.fares+=f;x.km+=km;x.types[type]++;if(type!=='regular')x.disc+=fare(b.aircon,km,'regular')-f;
        x.methods[method]=(x.methods[method]||0)+f;
        if(isApp){x.app+=f;if(type!=='regular'&&idR<.12){out.ids.checked++;if(idR<.12*.02+.0003)out.ids.refused++}
          if(crR<.012){out.credit.made+=f;out.credit.n++;if(crR<.0075)out.credit.used+=f}}
        else x.cash+=f;
        out.hours[h]++;out.stops[on.name].on++;out.stops[off.name].off++;
        const a=on.km<off.km?on:off,z=on.km<off.km?off:on,odk=a.name+' – '+z.name;out.od[odk]=(out.od[odk]||0)+1;
        if(isApp&&rateR<.07){const q=QUALITY[b.id],st=Math.max(1,Math.min(5,Math.round(q+(r()-.5)*2.2+(r()<.04?-2:0))));x.stars+=st;x.rated++;
          if(r()<.25){const tpl=COMMENTS[st][Math.floor(r()*COMMENTS[st].length)];out.ratings.push({bus:b.id,aircon:b.aircon,stars:st,text:tpl.replace('{t}',on.town),at:d.getTime()+hf*36e5})}}
      }
      if(tripPax){kept++;x.loadSum+=load;x.loadN++}
    }
    x.trips=kept;
    const leak=LEAK[b.id]&&r()<.65?LEAK[b.id]*(.6+.8*r()):0;
    x.cash=Math.round(x.cash);x.cashIn=leak?Math.round(x.cash*(1-leak)/10)*10:x.cash;
  }
  if(k===todayKey())addDeviceData(out);
  memo.set(id,out);return out}

/* real tickets and ratings from the demo app on this device count toward today */
function addDeviceData(out){
  const t0=fromKey(out.k).getTime(),t1=t0+864e5;
  for(const t of store.get('tickets',[])){if(!(t.at>=t0&&t.at<t1))continue;
    const bus=out.buses[t.bus]||out.buses[Object.keys(out.buses)[0]];const m=t.method&&!/^Card/.test(t.method)&&METHODS.includes(t.method)?t.method:/^Card/.test(t.method||'')?'Card':t.method==='Credit'?'GCash':'Bank';
    bus.pax++;bus.fares+=t.total;bus.app+=t.total;bus.methods[m]=(bus.methods[m]||0)+t.total;bus.types[t.type||'regular']++;bus.km+=Math.abs((t.toKm||0)-(t.fromKm||0));
    out.hours[new Date(t.at).getHours()]++}
  for(const r of store.get('ratings',[])){if(!(r.at>=t0&&r.at<t1))continue;const bus=out.buses[r.bus];if(bus){bus.stars+=r.stars;bus.rated++}
    out.ratings.push({bus:r.bus,aircon:bus?bus.aircon:null,stars:r.stars,text:r.text||(r.tags||[]).join(', '),at:r.at,device:true})}
}

/* ---------- add up a date range ---------- */
function cutNow(){const n=new Date();return n.getHours()+n.getMinutes()/60}
function aggregate(from,to,type,cutToday,cutKey){
  const days=[],busSum={};for(const b of BUSES)if(type==='all'||(type==='aircon')===b.aircon)busSum[b.id]=emptyBus(b);
  const T={pax:0,fares:0,app:0,cash:0,cashIn:0,disc:0,km:0,trips:0,loadSum:0,loadN:0,stars:0,rated:0,methods:{},types:{regular:0,student:0,senior:0},hours:new Array(24).fill(0),stops:{},od:{},credit:{made:0,used:0,n:0},ids:{checked:0,refused:0},ratings:[],typeFares:{aircon:0,ordinary:0},typePax:{aircon:0,ordinary:0}};
  for(const s of STOPS)T.stops[s.name]={on:0,off:0};
  const today=todayKey();
  for(let k=from;k<=to;k=addDays(k,1)){
    const cut=k===cutKey?cutToday:null;const D=dayData(k,cut);const day={k,pax:0,fares:0,app:0,cash:0,cashIn:0};
    for(const id in busSum){const x=D.buses[id],s=busSum[id];
      for(const f of ['trips','pax','loadSum','loadN','fares','app','cash','cashIn','disc','km','stars','rated'])s[f]+=x[f];
      for(const m in x.methods){s.methods[m]=(s.methods[m]||0)+x.methods[m];T.methods[m]=(T.methods[m]||0)+x.methods[m]}
      for(const t in x.types){s.types[t]+=x.types[t];T.types[t]+=x.types[t]}
      const tk=x.aircon?'aircon':'ordinary';T.typeFares[tk]+=x.fares;T.typePax[tk]+=x.pax;
      day.pax+=x.pax;day.fares+=x.fares;day.app+=x.app;day.cash+=x.cash;day.cashIn+=x.cashIn}
    const share=type==='all'?1:Object.keys(busSum).length/BUSES.length;   // town, hour and trip counts are for the whole fleet; scale for one bus type
    D.hours.forEach((v,h)=>T.hours[h]+=v*share);
    for(const s in D.stops){T.stops[s].on+=D.stops[s].on*share;T.stops[s].off+=D.stops[s].off*share}
    for(const o in D.od)T.od[o]=(T.od[o]||0)+D.od[o]*share;
    T.credit.made+=D.credit.made*share;T.credit.used+=D.credit.used*share;T.credit.n+=D.credit.n*share;T.ids.checked+=D.ids.checked*share;T.ids.refused+=D.ids.refused*share;
    T.ratings.push(...D.ratings.filter(r=>r.aircon==null||type==='all'||(type==='aircon')===r.aircon));
    days.push(day)}
  for(const id in busSum){const s=busSum[id];for(const f of ['trips','pax','loadSum','loadN','fares','app','cash','cashIn','disc','km','stars','rated'])T[f]+=s[f]}
  T.days=days;T.buses=Object.values(busSum);T.ratings.sort((a,b)=>b.at-a.at);T.nDays=days.length;
  return T}

/* ---------- state ---------- */
const S={tab:store.get('rep.tab','overview')==='live'?'overview':store.get('rep.tab','overview'),preset:store.get('rep.preset','7'),from:null,to:null,type:store.get('rep.type','all'),sort:{k:'gap',dir:-1},flagged:false,pop:false};
function range(){const t=todayKey();
  if(S.preset==='today')return [t,t];if(S.preset==='7')return [addDays(t,-6),t];if(S.preset==='30')return [addDays(t,-29),t];
  if(S.preset==='month'){const d=new Date();return [dkey(new Date(d.getFullYear(),d.getMonth(),1)),t]}
  return [S.from||addDays(t,-6),S.to||t]}
function prevRange(from,to){const n=daysBetween(from,to)+1;return [addDays(from,-n),addDays(to,-n)]}
function rangeLabel(from,to){return from===to?(from===todayKey()?'Today, so far':fmtDay(from)):fmtDay(from)+' – '+fmtDay(to)}
const periodWord=()=>({today:'yesterday at this time','7':'the 7 days before','30':'the 30 days before',month:'the same days before'}[S.preset]||'the period before');

/* ---------- pieces ---------- */
function delta(a,b,{points=false,unit='',lessIsGood=false}={}){if(!b)return '<span class="d n">No data before</span>';
  if(points){const d=Math.round(a-b);return d===0?'<span class="d n">Same as before</span>':`<span class="d${d<0?' dn':''}">${d>0?'▲':'▼'} ${Math.abs(d)} point${Math.abs(d)===1?'':'s'}</span>`}
  const d=Math.round((a-b)/b*100);return d===0?'<span class="d n">Same as before</span>':`<span class="d${(lessIsGood?d>0:d<0)?' dn':''}">${d>0?'▲':'▼'} ${Math.abs(d)}%${unit}</span>`}
const kpi=(label,value,d)=>`<div class="card k"><small>${label}</small><b>${value}</b>${d||''}</div>`;
function niceMax(v){if(v<=0)return 4;const s=v/4,p=Math.pow(10,Math.floor(Math.log10(s))),m=s/p;return 4*(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p}
function cols(data,{h=230,fmt=v=>num(v),tick=v=>num(v),tipLabel=d=>d.k,every=1,id=''}={}){
  const w=640,pad={l:54,r:10,t:20,b:26},iw=w-pad.l-pad.r,ih=h-pad.t-pad.b,max=niceMax(Math.max(1,...data.map(d=>d.v)));
  const step=iw/data.length,bw=Math.max(3,Math.min(24,step*.58));let s=`<svg class="ch" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(id)}">`;
  for(let i=0;i<=4;i++){const g=max*i/4,y=pad.t+ih-ih*i/4;s+=`<line x1="${pad.l}" x2="${w-pad.r}" y1="${y}" y2="${y}" stroke="#EDF2EF"/><text x="${pad.l-8}" y="${y+4}" text-anchor="end">${i?tick(g):'0'}</text>`}
  let peak=0;data.forEach((d,i)=>{if(d.v>data[peak].v)peak=i});
  data.forEach((d,i)=>{const x=pad.l+step*i+(step-bw)/2,bh=d.v?Math.max(2,ih*d.v/max):0,y=pad.t+ih-bh,r=Math.min(4,bw/2,bh);
    s+=`<g data-tip="${esc(tipLabel(d))}: <b>${esc(fmt(d.v))}</b>"><rect class="hit" x="${pad.l+step*i}" y="${pad.t}" width="${step}" height="${ih}"/>`;
    if(bh)s+=`<path class="bar" d="M${x} ${pad.t+ih}V${y+r}a${r} ${r} 0 0 1 ${r} -${r}h${bw-2*r}a${r} ${r} 0 0 1 ${r} ${r}V${pad.t+ih}Z" fill="#0E9F5B"/>`;s+='</g>';
    if(i%every===0||i===data.length-1&&data.length<=12)s+=`<text x="${x+bw/2}" y="${h-6}" text-anchor="middle">${esc(d.label??d.k)}</text>`;
    if((i===peak||i===data.length-1)&&d.v&&data.length<=31)s+=`<text class="v" x="${x+bw/2}" y="${y-6}" text-anchor="middle">${esc(fmt(d.v))}</text>`});
  return s+'</svg>'}
const tableView=(head,rows)=>`<details class="tv"><summary>Show the numbers</summary><div class="tw"><table><thead><tr>${head.map((h,i)=>`<th${i?' class="num"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="num"':''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
function hbars(rows){const max=Math.max(1,...rows.map(r=>r.v));return `<div class="hb">${rows.map(r=>`<div class="r" data-tip="${esc(r.k)}: <b>${esc(r.tip||r.right)}</b>"><span>${esc(r.k)}</span><div class="t"><i style="width:${r.v/max*100}%"></i></div><span>${r.right}</span></div>`).join('')}</div>`}
const stars=n=>'★'.repeat(n)+'☆'.repeat(5-n);
const avgStars=T=>T.rated?(T.stars/T.rated):0;
const loadPct=x=>x.loadN?Math.round(x.loadSum/x.loadN):0;
const gapOf=x=>x.cash-x.cashIn;
const flagged=x=>x.cash>0&&gapOf(x)/x.cash>.02;
const busType=x=>x.aircon?'Aircon':'Ordinary';
function when(at){const d=new Date(at),k=dkey(d),t=todayKey();return k===t?'Today':k===addDays(t,-1)?'Yesterday':fmtDay(k)}

/* ---------- charts and cards ---------- */
function dailyFares(T,title='Fares collected per day'){
  const days=T.days,many=days.length>14;
  if(days.length===1){const hrs=T.hours.map((v,h)=>({k:h,v,label:h%3===1?hourLabel(h):''})).slice(4,22);
    return `<h2>Passengers so far today</h2><p class="sub">By hour</p>${cols(hrs,{tipLabel:d=>hourLabel(d.k),id:'Passengers by hour today'})}`}
  const data=days.map(d=>({k:d.k,v:d.fares,label:many?fmtDay(d.k):fmtDow(d.k)}));
  return `<h2>${title}</h2><p class="sub">All payment methods${days[days.length-1].k===todayKey()?' · today so far':''}</p>${cols(data,{fmt:pesoK,tick:pesoK,tipLabel:d=>fmtDay(d.k),every:many?Math.ceil(days.length/7):1,id:title})}
    ${tableView(['Day','Passengers','Fares','In the app','Cash'],days.map(d=>[fmtDay(d.k),num(d.pax),peso(d.fares),peso(d.app),peso(d.cash)]))}`}
function hourLabel(h){return ((h%12)||12)+(h<12?'am':'pm')}
function byHour(T){const n=T.nDays||1,data=T.hours.map((v,h)=>({k:h,v:Math.round(v/n),label:h%3===1?hourLabel(h):''})).slice(4,22);
  return `<h2>Passengers by hour</h2><p class="sub">Boardings${n>1?', average day':''}</p>${cols(data,{tipLabel:d=>hourLabel(d.k),id:'Passengers by hour'})}
    ${tableView(['Hour','Boardings'],data.map(d=>[hourLabel(d.k),num(d.v)]))}`}
function payMix(T){const total=Object.values(T.methods).reduce((a,b)=>a+b,0);
  const rows=['Cash',...METHODS].map(m=>({k:m,v:T.methods[m]||0})).sort((a,b)=>b.v-a.v).map(r=>({...r,right:`${pct(r.v,total)}% <em>${pesoK(r.v)}</em>`,tip:peso(r.v)}));
  return `<h2>How riders paid</h2><p class="sub">Share of fares</p>${hbars(rows)}`}
function stopsTable(T,limit){const rows=Object.entries(T.stops).map(([k,v])=>({k,on:v.on,off:v.off})).sort((a,b)=>b.on+b.off-a.on-a.off).slice(0,limit||99);
  return `<table><thead><tr><th>Stop</th><th class="num">Boarded</th><th class="num">Got off</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.k)}</td><td class="num">${num(r.on)}</td><td class="num">${num(r.off)}</td></tr>`).join('')}</tbody></table>`}
function busTable(list){
  const cols=[['id','Bus'],['type','Type'],['conductor','Conductor'],['trips','Trips',1],['pax','Passengers',1],['load','Seats filled'],['app','App fares',1],['cash','Cash expected',1],['cashIn','Cash handed in',1],['gap','Cash check'],['rating','Rating',1]];
  const val={id:x=>+x.id,type:x=>x.aircon?0:1,conductor:x=>x.conductor,trips:x=>x.trips,pax:x=>x.pax,load:loadPct,app:x=>x.app,cash:x=>x.cash,cashIn:x=>x.cashIn,gap:x=>x.cash?gapOf(x)/x.cash:0,rating:x=>x.rated?x.stars/x.rated:0};
  const f=val[S.sort.k];list=[...list].sort((a,b)=>{const p=f(a),q=f(b);return (p<q?-1:p>q?1:0)*S.sort.dir||(+a.id-+b.id)});
  const th=cols.map(([k,l,n])=>`<th${n?' class="num"':''} aria-sort="${S.sort.k===k?(S.sort.dir>0?'ascending':'descending'):'none'}"><button data-sort="${k}">${l}${S.sort.k===k?(S.sort.dir>0?' ↑':' ↓'):''}</button></th>`).join('');
  return `<div class="tw"><table><thead><tr>${th}</tr></thead><tbody>${list.map(x=>{const g=gapOf(x);
    const chk=!x.pax?'<span class="d n">In the garage</span>':flagged(x)?`<span class="flag">⚠ ${peso(g)} short</span>`:'<span class="ok">✓ Matches</span>';
    return `<tr><td><b>${x.id}</b></td><td>${busType(x)}</td><td>${esc(x.conductor)}</td><td class="num">${num(x.trips)}</td><td class="num">${num(x.pax)}</td><td><span class="mini"><i style="width:${loadPct(x)}%"></i></span>${loadPct(x)}%</td><td class="num">${peso(x.app)}</td><td class="num">${peso(x.cash)}</td><td class="num">${peso(x.cashIn)}</td><td>${chk}</td><td class="num">${x.rated?(x.stars/x.rated).toFixed(1):'–'}</td></tr>`}).join('')}</tbody></table></div>`}
function discounts(T){const st=T.types.student,se=T.types.senior;const share=T.disc/(st+se||1);
  return `<h2>Discounts</h2><p class="sub">IDs checked before the discount applies</p>
    <div class="stat"><div>Student<small>${num(st)} trips</small></div><b>${peso(share*st)}</b></div>
    <div class="stat"><div>Senior / PWD<small>${num(se)} trips</small></div><b>${peso(share*se)}</b></div>
    <div class="stat"><div>IDs checked in the app<small>${num(T.ids.refused)} refused (expired or unreadable)</small></div><b>${num(T.ids.checked)}</b></div>`}
function credits(T){return `<h2>Unused tickets</h2><p class="sub">Paid but not ridden within 24 hours</p>
    <div class="stat"><div>Turned into credit<small>${num(T.credit.n)} riders</small></div><b>${peso(T.credit.made)}</b></div>
    <div class="stat"><div>Credit used again<small>On a later trip</small></div><b>${peso(T.credit.used)}</b></div>
    <div class="stat"><div>Credit still open<small>Owed to riders</small></div><b>${peso(T.credit.made-T.credit.used)}</b></div>`}
function feedbackList(list,n){if(!list.length)return '<p class="empty">No feedback in this period.</p>';
  return list.slice(0,n).map(r=>`<div class="fb"><span class="s" aria-label="${r.stars} out of 5">${stars(r.stars)}</span> <small>Bus ${esc(r.bus||'?')}${r.aircon!=null?' · '+(r.aircon?'Aircon':'Ordinary'):''} · ${when(r.at)}</small>${r.device?'<span class="tag">From the demo</span>':''}${r.text?`<p>${esc(r.text)}</p>`:''}</div>`).join('')}

/* ---------- tabs ---------- */
function vOverview(T,P){const appPct=pct(T.app,T.fares),pAppPct=pct(P.app,P.fares);
  return `<section class="kpis">
      ${kpi('Fares collected',peso(T.fares),delta(T.fares,P.fares))}${kpi('Passengers',num(T.pax),delta(T.pax,P.pax))}
      ${kpi('Paid in the app',appPct+'%',delta(appPct,pAppPct,{points:true}))}${kpi('Average seats filled',(T.loadN?Math.round(T.loadSum/T.loadN):0)+'%',delta(T.loadN?T.loadSum/T.loadN:0,P.loadN?P.loadSum/P.loadN:0,{points:true}))}
      ${kpi('Rider rating',T.rated?avgStars(T).toFixed(1)+' ★':'–',T.rated&&P.rated?starDelta(avgStars(T),avgStars(P)):`<span class="d n">${num(T.rated)} ratings</span>`)}</section>
    <section class="row"><div class="card">${dailyFares(T)}</div><div class="card">${payMix(T)}</div></section>
    <section class="row"><div class="card">${byHour(T)}</div><div class="card"><h2>Busiest stops</h2><p class="sub">Riders boarding and getting off</p>${stopsTable(T,7)}<button class="more" data-tab="riders">All stops and trips ›</button></div></section>
    <section class="card"><h2>Buses and conductors</h2><p class="sub">Cash expected is counted from the passengers the conductor recorded. A gap over 2% is flagged.</p>
      ${busTable(T.buses.filter(flagged).concat(T.buses.filter(x=>!flagged(x)).sort((a,b)=>b.pax-a.pax)).slice(0,8))}<button class="more" data-tab="buses">All ${T.buses.length} buses ›</button></section>
    <section class="three"><div class="card">${discounts(T)}</div><div class="card">${credits(T)}</div><div class="card"><h2>Latest feedback</h2><p class="sub">From riders after their trip</p>${feedbackList(T.ratings,3)}<button class="more" data-tab="feedback">All feedback ›</button></div></section>`}
function vMoney(T,P){const short=T.buses.reduce((a,x)=>a+Math.max(0,gapOf(x)),0),pShort=P.buses.reduce((a,x)=>a+Math.max(0,gapOf(x)),0);
  const ty=['aircon','ordinary'].filter(t=>T.typePax[t]).map(t=>({k:t==='aircon'?'Aircon':'Ordinary',v:T.typeFares[t],right:`${pesoK(T.typeFares[t])} <em>${num(T.typePax[t])} riders</em>`,tip:peso(T.typeFares[t])}));
  return `<section class="kpis">${kpi('Fares collected',peso(T.fares),delta(T.fares,P.fares))}${kpi('Paid in the app',peso(T.app),delta(T.app,P.app))}
      ${kpi('Cash handed in',peso(T.cashIn),delta(T.cashIn,P.cashIn))}${kpi('Cash short',peso(short),short||pShort?delta(short,pShort,{lessIsGood:true}):'<span class="d n">None</span>')}${kpi('Discounts given',peso(T.disc),delta(T.disc,P.disc))}</section>
    <section class="row"><div class="card">${dailyFares(T)}</div><div class="card">${payMix(T)}<h2 style="margin-top:26px">Aircon and Ordinary</h2><p class="sub">Fares collected</p>${hbars(ty)}</div></section>
    <section class="card"><h2>Day by day</h2><p class="sub">Cash expected is counted from the passengers conductors recorded</p><div class="tw"><table><thead><tr><th>Day</th><th class="num">Passengers</th><th class="num">Fares</th><th class="num">In the app</th><th class="num">Cash expected</th><th class="num">Cash handed in</th><th class="num">Short</th></tr></thead><tbody>
      ${[...T.days].reverse().map(d=>`<tr><td>${fmtDay(d.k)}${d.k===todayKey()?' <span class="tag">so far</span>':''}</td><td class="num">${num(d.pax)}</td><td class="num">${peso(d.fares)}</td><td class="num">${peso(d.app)}</td><td class="num">${peso(d.cash)}</td><td class="num">${peso(d.cashIn)}</td><td class="num">${d.cash-d.cashIn>0?`<span class="flag">${peso(d.cash-d.cashIn)}</span>`:'–'}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="row even"><div class="card">${discounts(T)}</div><div class="card">${credits(T)}</div></section>`}
function vRiders(T,P){const n=T.nDays||1;const trips=Object.entries(T.od).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>({k,v,right:num(v),tip:num(v)+' riders'}));
  const types=[['Regular','regular'],['Student','student'],['Senior / PWD','senior']].map(([l,t])=>({k:l,v:T.types[t],right:`${pct(T.types[t],T.pax)}% <em>${num(T.types[t])}</em>`,tip:num(T.types[t])+' riders'}));
  const perDay=T.days.length>1?`<h2>Passengers per day</h2><p class="sub">All buses</p>${cols(T.days.map(d=>({k:d.k,v:d.pax,label:T.days.length>14?fmtDay(d.k):fmtDow(d.k)})),{tipLabel:d=>fmtDay(d.k),every:T.days.length>14?Math.ceil(T.days.length/7):1,id:'Passengers per day'})}`:byHour(T);
  return `<section class="kpis">${kpi('Passengers',num(T.pax),delta(T.pax,P.pax))}${kpi(n>1?'Average per day':'So far today',num(T.pax/n),n>1?delta(T.pax/n,P.pax/(P.nDays||1)):'')}
      ${kpi('Average trip',(T.pax?T.km/T.pax:0).toFixed(0)+' km',delta(T.pax?T.km/T.pax:0,P.pax?P.km/P.pax:0))}${kpi('Students',num(T.types.student),delta(T.types.student,P.types.student))}${kpi('Senior / PWD',num(T.types.senior),delta(T.types.senior,P.types.senior))}</section>
    <section class="row"><div class="card">${perDay}</div><div class="card"><h2>Who rode</h2><p class="sub">Passenger type</p>${hbars(types)}</div></section>
    <section class="row"><div class="card">${byHour(T)}</div><div class="card"><h2>Most common trips</h2><p class="sub">Both directions</p>${hbars(trips)}</div></section>
    <section class="card"><h2>All stops</h2><p class="sub">Riders boarding and getting off, from Cebu to Bato</p>
      <div class="tw"><table><thead><tr><th>Stop</th><th class="num">Boarded</th><th class="num">Got off</th><th>Share of boardings</th></tr></thead><tbody>${STOPS.map(s=>{const v=T.stops[s.name],tot=Object.values(T.stops).reduce((a,x)=>a+x.on,0);
        return `<tr><td>${esc(s.name)}</td><td class="num">${num(v.on)}</td><td class="num">${num(v.off)}</td><td><span class="mini"><i style="width:${Math.min(100,pct(v.on,tot)*3)}%"></i></span>${pct(v.on,tot)}%</td></tr>`}).join('')}</tbody></table></div></section>`}
function vBuses(T){const list=S.flagged?T.buses.filter(flagged):T.buses;const nFlag=T.buses.filter(flagged).length;
  return `<section class="kpis">${kpi('Buses that ran',num(T.buses.filter(x=>x.pax).length)+' / '+T.buses.length)}${kpi('Trips',num(T.trips))}
      ${kpi('Average seats filled',(T.loadN?Math.round(T.loadSum/T.loadN):0)+'%')}${kpi('Cash gaps flagged',num(nFlag),nFlag?'<span class="d dn">Over 2% short</span>':'<span class="d n">All match</span>')}${kpi('Rider rating',T.rated?avgStars(T).toFixed(1)+' ★':'–')}</section>
    <section class="card"><div class="live"><div><h2>Buses and conductors</h2><p class="sub" style="margin-bottom:0">Tap a column to sort. Cash expected is counted from the passengers the conductor recorded.</p></div>
      <label class="chk"><input type="checkbox" id="onlyFlag"${S.flagged?' checked':''}> Only cash gaps (${nFlag})</label></div><div style="height:10px"></div>
      ${list.length?busTable(list):'<p class="empty">No cash gaps in this period.</p>'}</section>`}
function starDelta(a,b){if(!b)return '';const d=Math.round((a-b)*10)/10;return d===0?'<span class="d n">Same as before</span>':`<span class="d${d<0?' dn':''}">${d>0?'▲':'▼'} ${Math.abs(d).toFixed(1)} star</span>`}
function vFeedback(T,P){
  const counts={1:0,2:0,3:0,4:0,5:0};let low=0;
  T.ratings.forEach(r=>counts[r.stars]++);
  const rows=[5,4,3,2,1].map(s=>({k:s+' ★',v:counts[s],right:num(counts[s]),tip:num(counts[s])+' written reviews'}));low=counts[1]+counts[2];
  const worst=T.buses.filter(x=>x.rated>=3).sort((a,b)=>a.stars/a.rated-b.stars/b.rated).slice(0,6);
  return `<section class="kpis">${kpi('Rider rating',T.rated?avgStars(T).toFixed(1)+' ★':'–',starDelta(avgStars(T),avgStars(P)))}${kpi('Ratings',num(T.rated),delta(T.rated,P.rated))}
      ${kpi('Written reviews',num(T.ratings.length))}${kpi('5-star reviews',pct(counts[5],T.ratings.length)+'%')}${kpi('1–2 star reviews',num(low),low?'<span class="d dn">Read these first</span>':'')}</section>
    <section class="row"><div class="card"><h2>All written reviews</h2><p class="sub">Newest first</p>${feedbackList(T.ratings,40)}</div>
      <div style="display:flex;flex-direction:column;gap:16px"><div class="card"><h2>Written reviews by stars</h2><p class="sub">This period</p>${hbars(rows)}</div>
      <div class="card"><h2>Lowest-rated buses</h2><p class="sub">At least 3 ratings</p>${worst.length?`<table><thead><tr><th>Bus</th><th>Conductor</th><th class="num">Ratings</th><th class="num">Average</th></tr></thead><tbody>${worst.map(x=>`<tr><td><b>${x.id}</b> <small style="color:var(--muted)">${busType(x)}</small></td><td>${esc(x.conductor)}</td><td class="num">${num(x.rated)}</td><td class="num">${(x.stars/x.rated).toFixed(1)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Not enough ratings yet.</p>'}</div></div></section>`}
function vLive(){return `<section class="card live"><div><h2>Live fleet</h2><p class="sub" style="margin-bottom:0">Every bus on the map right now, passengers on board and seats left.</p></div><a class="dl" href="./" data-live>Open the live map ›</a></section>`}

/* ---------- page ---------- */
const TABS=[['overview','Overview'],['money','Money'],['riders','Riders'],['buses','Buses & conductors'],['feedback','Feedback'],['live','Live fleet']];
const LOGO=`<svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#0E9F5B"/><path d="M18 6.5c-5 0-9 3.8-9 8.7 0 6.3 9 14.3 9 14.3s9-8 9-14.3c0-4.9-4-8.7-9-8.7z" fill="#fff"/><path d="M15.4 20.6v-9h3.4a2.9 2.9 0 0 1 0 5.8h-3.4" fill="none" stroke="#0E9F5B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27.5" cy="8.5" r="2.6" fill="#C8F5DD"/></svg>`;
const root=document.getElementById('root');
function signedIn(){return store.get('rep.ok',false)}
function gate(){root.innerHTML=`<div class="gate"><form class="card" id="gate">${LOGO}<h1>Ceres reports</h1><p>Enter the access code Greenspace gave you.</p>
  <input id="code" autocomplete="off" autocapitalize="characters" aria-label="Access code" placeholder="Access code" required><div class="err" id="gerr" role="alert"></div><button class="dl" type="submit">Open reports</button></form></div>`;
  document.getElementById('code').focus()}
function render(){if(!signedIn())return gate();
  const [from,to]=range(),[pf,pt]=prevRange(from,to),cut=cutNow();
  const live=to===todayKey(),T=aggregate(from,to,S.type,cut,live?to:null),P=aggregate(pf,pt,S.type,cut,live?pt:null);S.cut=cut;   // a period that ends today is compared up to the same time of day
  const body={overview:vOverview,money:vMoney,riders:vRiders,buses:vBuses,feedback:vFeedback,live:vLive}[S.tab](T,P);
  const presets=[['today','Today'],['7','7 days'],['30','30 days'],['month','This month']];
  root.innerHTML=`<header class="top"><div class="bar">${LOGO}<span class="wm">Green<b>space</b> Bus</span>
      <div class="who"><span>Ceres Bus Lines · Management</span><div class="av">CB</div><button class="out" data-act="out">Sign out</button></div></div>
    <nav class="tabs" role="tablist">${TABS.map(([k,l])=>`<button role="tab" aria-selected="${S.tab===k}" data-tab="${k}">${l}</button>`).join('')}</nav></header>
    <main><div class="head"><div><h1>${TABS.find(t=>t[0]===S.tab)[1]==='Overview'?'Reports':TABS.find(t=>t[0]===S.tab)[1]} <span class="pill">Demo data</span></h1><p>Cebu South Bus Terminal – Bato via Oslob · ${rangeLabel(from,to)} · compared with ${periodWord()}</p></div>
      ${S.tab==='live'?'':`<div class="filters"><div class="seg" role="group" aria-label="Period">${presets.map(([k,l])=>`<button data-preset="${k}" aria-pressed="${S.preset===k}">${l}</button>`).join('')}</div>
        <button class="sel" data-act="pop" aria-expanded="${S.pop}" aria-pressed="${S.preset==='custom'}">${fmtDay(from)}${from!==to?' – '+fmtDay(to):''} ▾</button>
        <select class="sel" id="btype" aria-label="Bus type"><option value="all"${S.type==='all'?' selected':''}>Aircon &amp; Ordinary</option><option value="aircon"${S.type==='aircon'?' selected':''}>Aircon only</option><option value="ordinary"${S.type==='ordinary'?' selected':''}>Ordinary only</option></select>
        <button class="dl" data-act="csv"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Download CSV</button>
        ${S.pop?`<div class="pop"><label>From<input type="date" id="dFrom" value="${from}" min="${START}" max="${todayKey()}"></label><label>To<input type="date" id="dTo" value="${to}" min="${START}" max="${todayKey()}"></label><button class="dl" data-act="apply">Show</button></div>`:''}</div>`}</div>
    ${body}</main>`;
  window.__rep={T,P,from,to}}

/* ---------- CSV: one row per bus per day ---------- */
function csv(){const [from,to]=range(),cut=S.cut??cutNow(),rows=[['Date','Bus','Type','Conductor','Trips','Passengers','Seats filled %','Fares','App fares','Cash expected','Cash handed in','Cash short','Cash','GCash','Maya','Card','Bank','Student riders','Senior/PWD riders','Discounts','Ratings','Average rating']];
  for(let k=from;k<=to;k=addDays(k,1)){const D=dayData(k,k===todayKey()?cut:null);
    for(const b of BUSES){if(S.type!=='all'&&(S.type==='aircon')!==b.aircon)continue;const x=D.buses[b.id];const r2=v=>Math.round(v*100)/100;
      rows.push([k,b.id,busType(x),b.conductor,x.trips,x.pax,loadPct(x),r2(x.fares),r2(x.app),x.cash,x.cashIn,Math.max(0,x.cash-x.cashIn),...['Cash',...METHODS].map(m=>r2(x.methods[m]||0)),x.types.student,x.types.senior,r2(x.disc),x.rated,x.rated?(x.stars/x.rated).toFixed(2):''])}}
  const text=rows.map(r=>r.map(c=>/[",\n]/.test(String(c))?'"'+String(c).replace(/"/g,'""')+'"':c).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));a.download=`greenspace-bus-report-${from}-to-${to}.csv`;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}

/* ---------- events ---------- */
document.addEventListener('submit',e=>{if(e.target.id!=='gate')return;e.preventDefault();const v=document.getElementById('code').value.trim().toUpperCase();
  if(v===ACCESS){store.set('rep.ok',true);render()}else document.getElementById('gerr').textContent='That code is not right. Check it and try again.'});
document.addEventListener('click',e=>{const t=e.target.closest('button,a');if(!t)return;
  if(t.dataset.tab){S.tab=t.dataset.tab;store.set('rep.tab',S.tab==='live'?'overview':S.tab);S.pop=false;render();scrollTo(0,0);return}
  if(t.dataset.preset){S.preset=t.dataset.preset;store.set('rep.preset',S.preset);S.pop=false;return render()}
  if(t.dataset.sort){const k=t.dataset.sort;S.sort=S.sort.k===k?{k,dir:-S.sort.dir}:{k,dir:['id','type','conductor'].includes(k)?1:-1};return render()}
  if(t.hasAttribute('data-live')){store.set('role','operator');return}
  switch(t.dataset.act){
    case 'out':store.set('rep.ok',false);return render();
    case 'pop':S.pop=!S.pop;return render();
    case 'apply':{let a=document.getElementById('dFrom').value,b=document.getElementById('dTo').value;if(!a||!b)return;if(a>b)[a,b]=[b,a];
      const t0=todayKey();if(b>t0)b=t0;if(a<START)a=START;S.from=a;S.to=b;S.preset='custom';S.pop=false;return render()}
    case 'csv':return csv()}});
document.addEventListener('change',e=>{if(e.target.id==='btype'){S.type=e.target.value;store.set('rep.type',S.type);render()}if(e.target.id==='onlyFlag'){S.flagged=e.target.checked;render()}});
const tip=document.getElementById('tip');
document.addEventListener('mousemove',e=>{const g=e.target.closest&&e.target.closest('[data-tip]');if(!g){tip.style.display='none';return}
  tip.innerHTML=g.dataset.tip;tip.style.display='block';const w=tip.offsetWidth;tip.style.left=Math.min(innerWidth-w-8,Math.max(8,e.clientX-w/2))+'px';tip.style.top=(e.clientY-44)+'px'});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.pop){S.pop=false;render()}});
if(S.preset==='custom')S.preset='7';
render();
// keep "today" current while the page is open
setInterval(()=>{if(signedIn()&&(S.preset==='today'||range()[1]===todayKey())&&!S.pop&&document.visibilityState==='visible'&&!document.activeElement.matches('input,select')){memo.forEach((v,k)=>{if(k.startsWith(todayKey()+'|'))memo.delete(k)});render()}},5*60*1000);
