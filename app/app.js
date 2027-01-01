(function(){
'use strict';
// Der erste Wert ist der Dateiname in /daten/ und darf sich nie ändern. Der zweite ist der angezeigte Name.
const LEUTE=[['lena','Hange'],['anna','Anna'],['levi','Levi'],['julia','Julia']];
const $=s=>document.querySelector(s);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const lies=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const merk=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{melde('Speichern im Browser ist nicht möglich.')}};
const RANG=[[0,'Kadett'],[10,'Soldat'],[30,'Teamführer'],[60,'Truppführer'],[100,'Hauptmann'],[140,'Kommandant']];
const rangName=(n,alle)=>n>=alle&&alle?'Oberbefehlshaber':RANG.filter(r=>n>=r[0]).pop()[1];
const farbe=(e,id)=>(e.style.setProperty('--f','var(--'+id+')'),e);

let ich=lies('aot-ich',null), ansicht='karten', bearbeite=null, alt='', frisch=null;
if(!LEUTE.some(p=>p[0]===ich))ich=null;
// modus: '' = noch unklar, 'auto' = der Server speichert für alle, 'hand' = Speichern für alle fehlt noch
let modus='';
let stand=lies('aot-stand',{});   // zuletzt bekannter Stand von allen
let offen=lies('aot-offen',{});   // eigene Änderungen, die noch nicht auf dem Server sind

/* ---------- Daten ---------- */
// anf: Tauschanfragen, die diese Person gestellt hat. antw: ihre Antworten auf Anfragen von anderen.
const leer=()=>({karten:{},hat:{},dop:{},anf:{},antw:{},extra:{}});
const kopie=d=>({...leer(),...JSON.parse(JSON.stringify(d||{}))});
const anwenden=(d,ops)=>{for(const o of ops){if('extra'in o)d.extra[o.id]=o.extra;else if(o.anf)d.anf[o.id]=o.anf;else if(o.antw)d.antw[o.id]=o.antw;else if(o.karte)d.karten[o.id]=o.karte;else if('dop'in o){if(o.dop>0){d.dop[o.id]=o.dop;d.hat[o.id]=1}else delete d.dop[o.id]}else if(o.hat)d.hat[o.id]=1;else{delete d.hat[o.id];delete d.dop[o.id]}}return d};
const sicht=id=>anwenden(kopie(stand[id]),offen[id]||[]);
const alle=()=>LEUTE.map(p=>sicht(p[0]));
function karten(s){
  const m=new Map(CARDS.map(k=>[k.id,{...k,t:0}]));
  for(const x of s)for(const[id,k]of Object.entries(x.karten)){const a=m.get(id);if(!a||k.t>a.t)m.set(id,{...k,id,nr:a&&a.nr==='JR-'+k.nr?a.nr:k.nr,name:k.name||(a&&a.name)||'',text:k.text||(a&&a.text)||''})}
  // „Serie 2“ wird nicht angezeigt, auch nicht bei schon geänderten Karten
  return[...m.values()].filter(k=>!k.weg).map(k=>k.serie==='Serie 2'?{...k,serie:''}:k);
}
function aendere(ops){
  // pro Karte zählt nur die letzte Änderung, so bleibt die Liste kurz
  const m=new Map();
  for(const o of(offen[ich]||[]).concat(ops)){const k=('extra'in o?'x':o.anf?'a':o.antw?'w':o.karte?'k':'dop'in o?'d':'h')+o.id;m.delete(k);m.set(k,o)}
  offen[ich]=[...m.values()];merk('aot-offen',offen);zeichne();
  if(modus==='auto')sichern();
}

/* ---------- Server ---------- */
const url=id=>'daten/'+id+'.json';
// Fragt nur, ob der Speicher eingerichtet ist. Verändert nichts.
async function pruefe(){
  const r=await fetch(url('lena'),{method:'PATCH'});
  if(r.status===403)modus='auto';else if(r.status===405||r.status===404)modus='hand';
}
async function hol(id){
  const r=await fetch(url(id),{cache:'no-store'});
  if(r.status===404)return leer();
  if(!r.ok)throw Error(r.status);
  const d=await r.json();return{...leer(),...d};
}
let laeuft=false;
async function sichern(){
  if(laeuft)return;laeuft=true;
  try{
    for(const id of Object.keys(offen))while(offen[id]?.length){
      const weg=offen[id], d=anwenden(await hol(id),weg);
      const r=await fetch(url(id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
      if(!r.ok)throw Error(r.status);
      stand[id]=d;offen[id]=offen[id].filter(o=>!weg.includes(o));merk('aot-offen',offen);merk('aot-stand',stand);
    }
  }catch(e){const nr=/^\d+$/.test(e.message)?'Fehler '+e.message:'keine Verbindung';melde(`Noch nicht gespeichert (${nr}). Ich versuche es gleich noch mal.`)}
  laeuft=false;
}
async function runde(){
  if(document.hidden)return;
  try{
    if(!modus)await pruefe();
    if(modus==='auto'){
      await sichern();
      const neu=await Promise.all(LEUTE.map(p=>hol(p[0])));
      neues(neu);LEUTE.forEach((p,i)=>stand[p[0]]=neu[i]);merk('aot-stand',stand);
    }
  }catch{}
  zeichne();
}

/* ---------- Tauschbörse ---------- */
const kName=x=>x.name?x.name+' ('+x.nr+')':x.nr||'eine Karte';
// Was a doppelt hat und b noch fehlt
const passt=(k,a,b)=>k.filter(x=>a.dop[x.id]&&!b.hat[x.id]).sort((x,y)=>nachStufe(y,x)||vgl(x.nr,y.nr));
function zTausch(s,k,mi){
  const t=$('#tausch');
  if(mi<0){t.replaceChildren(el('p','empty','Wähl oben zuerst deinen Namen.'));return}
  const alt=$('#tSuche'), q=alt?alt.value:'', fok=alt&&document.activeElement===alt, out=[];
  if(modus==='hand'){const w=el('section','card warn');w.append(el('h2','','Speichern für alle fehlt noch'),el('p','','Gerade bleibt alles nur auf diesem Gerät. Dann läuft der Container noch mit einer alten docker-compose.yml.'));out.push(w)}
  for(const x of anfragen(s,mi))out.push(zAnfrage(x,s,k));
  const p2=LEUTE.map((p,i)=>({p,i,krieg:passt(k,s[i],s[mi]),geb:passt(k,s[mi],s[i])})).filter(x=>x.i!==mi&&(x.krieg.length||x.geb.length))
    .sort((a,b)=>Math.min(b.krieg.length,b.geb.length)-Math.min(a.krieg.length,a.geb.length)||b.krieg.length-a.krieg.length);
  for(const x of p2){
    const c=farbe(el('section','card handel'),x.p[0]), h=el('h2','',x.p[1]);
    if(x.krieg.length&&x.geb.length)h.append(el('span','zahl','Tausch möglich'));c.append(h);
    for(const[titel,l]of[[x.p[1]+' kann dir geben',x.krieg],['Du kannst '+x.p[1]+' geben',x.geb]])if(l.length){
      const u=el('ul');l.slice(0,30).forEach(y=>u.append(el('li','',y.name?y.name+' · '+y.nr:y.nr)));
      if(l.length>30)u.append(el('li','','und '+(l.length-30)+' weitere'));
      c.append(el('h3','',titel),u)}
    const fr=frei(s,k,mi,x.i), ab=el('div','actions');
    if(fr.krieg.length||fr.geb.length){const b=el('button','primary','Tausch anfragen');b.onclick=()=>frage(x.i);ab.append(b);c.append(ab)}
    else c.append(el('p','hinweis','Alles davon steckt schon in einer Anfrage.'));
    out.push(c);
  }
  if(!p2.length){const c=el('section','card');c.append(el('h2','','Noch kein Tausch in Sicht'),el('p','','Sobald jemand eine Karte doppelt hat, die einem anderen fehlt, steht sie hier.'));out.push(c)}
  const m=el('section','card'), feld=el('input'), liste=el('div');
  feld.id='tSuche';feld.type='search';feld.placeholder='Karte suchen, die du doppelt hast';feld.setAttribute('aria-label',feld.placeholder);feld.value=q;
  const fuell=()=>{
    const w=feld.value.trim().toLowerCase(), hat=s[mi];
    const z=k.filter(x=>w?hat.hat[x.id]&&[x.nr,x.name].join(' ').toLowerCase().includes(w):hat.dop[x.id]).sort((a,b)=>nachStufe(b,a)||vgl(a.nr,b.nr));
    liste.replaceChildren(...z.slice(0,w?12:200).map(x=>{
      const r=el('div','doppelt'), n=el('span','',x.name||x.nr), a=hat.dop[x.id]||0;if(x.name)n.append(el('small','',x.nr));
      const zz=el('div','zaehler'), kn=(t,l,d)=>{const b=el('button','',t);b.setAttribute('aria-label',l+': '+kName(x));b.disabled=a+d<0;b.onclick=()=>aendere([{id:x.id,dop:a+d}]);return b};
      zz.append(kn('−','Eine weniger',-1),el('b','',a),kn('+','Eine mehr',1));r.append(n,zz);return r}));
    if(!z.length)liste.append(el('p','',w?'Die Karte hast du noch nicht abgehakt.':'Du hast noch nichts Doppeltes eingetragen.'));
  };
  feld.oninput=fuell;fuell();
  m.append(el('h2','','Meine Doppelten'),feld,liste);out.push(m);
  t.replaceChildren(...out);
  if(fok){feld.focus({preventScroll:true});feld.setSelectionRange(q.length,q.length)}
}

/* ---------- Tauschanfragen ---------- */
// Jeder schreibt nur in seine eigene Datei: Die Anfrage steht bei dem, der fragt, die Antwort bei dem, der gefragt wird.
function anfragen(s,mi){
  if(mi<0)return[];
  const l=[];
  LEUTE.forEach((p,i)=>{for(const[id,a]of Object.entries(s[i].anf)){
    const zu=LEUTE.findIndex(q=>q[0]===a.an);if(zu<0||zu===i||(i!==mi&&zu!==mi))continue;
    const w=s[zu].antw[id], von=i===mi, ich_=von?a:w, er=von?w:a;
    if(a.zur||ich_?.fertig)continue;
    if(w&&!w.ja&&(!von||er?.fertig))continue;
    l.push({id,a,w,von,i:von?zu:i,st:!w?'offen':w.ja?'ja':'nein',erFertig:!!er?.fertig,
      krieg:(von?a.will:a.gebe)||[],geb:(von?a.gebe:a.will)||[]});
  }});
  return l.sort((x,y)=>wichtig(y)-wichtig(x)||y.a.t-x.a.t);
}
// Hier muss ich etwas tun
const wichtig=x=>x.st==='offen'?!x.von:true;
function antworte(x,mehr){aendere([x.von?{id:x.id,anf:{...x.a,...mehr}}:{id:x.id,antw:{...x.w,t:Date.now(),...mehr}}])}
function getauscht(x){
  const d=sicht(ich), ops=[], k=karten(alle());
  for(const c of x.geb)if(d.dop[c]>0)ops.push({id:c,dop:d.dop[c]-1});
  for(const c of x.krieg)ops.push(d.hat[c]?{id:c,dop:(d.dop[c]||0)+1}:{id:c,hat:true});
  ops.push(x.von?{id:x.id,anf:{...x.a,fertig:1}}:{id:x.id,antw:{...x.w,fertig:1}});
  const neu=x.krieg.filter(c=>!d.hat[c]);
  aendere(ops);sag('Tausch eingetragen, deine Karten stimmen wieder!',!0);
  if(!neu.some(satzVoll))blitz(k.filter(x=>neu.includes(x.id)).sort((a,b)=>nachStufe(b,a))[0]);
}
function zAnfrage(x,s,k){
  const p=LEUTE[x.i], c=farbe(el('section','card handel anfrage'),p[0]), er=p[1];
  const ti=x.st==='nein'?er+' möchte nicht tauschen':x.st==='ja'?'Abgemacht mit '+er+'!':x.von?'Anfrage an '+er:er+' möchte tauschen';
  c.append(el('h2','',ti));
  const mi=LEUTE.findIndex(q=>q[0]===ich);
  for(const[titel,l,wer]of[['Du bekommst',x.krieg,x.i],['Du gibst',x.geb,mi]]){
    const u=el('ul');for(const id of l){const y=k.find(z=>z.id===id);if(!y)continue;
      const li=el('li','',y.name?y.name+' · '+y.nr:y.nr);if(!s[wer].dop[id]&&x.st!=='nein'&&!(wer===x.i&&x.erFertig))li.append(el('small','',wer===mi?'hast du nicht mehr doppelt':'hat '+er+' nicht mehr doppelt'));u.append(li)}
    if(!u.children.length)u.append(el('li','','nichts'));
    c.append(el('h3','',titel),u)}
  const b=el('div','actions'), kn=(t,f,cl)=>{const e=el('button',cl||'',t);e.onclick=f;b.append(e)};
  if(x.st==='nein')kn('Okay',()=>antworte(x,{zur:1}),'primary');
  else if(x.st==='ja'){
    c.append(el('p','hinweis',(x.erFertig?er+' hat den Tausch schon eingetragen. ':'')+'Tippe auf „Haben getauscht“, wenn du die Karten in der Hand hast. Dann ändern sich deine Haken und Doppelten von selbst.'));
    if(!x.erFertig)kn('Doch nicht',()=>{antworte(x,x.von?{zur:1}:{ja:0});sag('Okay, der Tausch ist abgesagt.')});
    kn('Haben getauscht',()=>getauscht(x),'primary');
  }else if(x.von){c.append(el('p','hinweis',er+' hat noch nicht geantwortet.'));kn('Anfrage zurückziehen',()=>{antworte(x,{zur:1});sag('Die Anfrage ist zurückgezogen.')})}
  else{kn('Lieber nicht',()=>{antworte(x,{ja:0});sag('Okay, ich sage '+er+' Bescheid.')});kn('Annehmen',()=>{antworte(x,{ja:1});sag('Abgemacht! Jetzt müsst ihr euch nur noch treffen.',!0)},'primary')}
  c.append(b);return c;
}
// Was für eine neue Anfrage noch frei ist, also nicht schon in einer anderen steckt
function frei(s,k,mi,i){
  const l=anfragen(s,mi).filter(x=>x.st!=='nein'), zahl=(f,id)=>l.filter(x=>x[f].includes(id)).length;
  return{krieg:passt(k,s[i],s[mi]).filter(x=>!zahl('krieg',x.id)),geb:passt(k,s[mi],s[i]).filter(x=>zahl('geb',x.id)<s[mi].dop[x.id]&&!l.some(y=>y.i===i&&y.geb.includes(x.id)))};
}
let anfAn=null;
function frage(i){
  const s=alle(), k=karten(s), mi=LEUTE.findIndex(p=>p[0]===ich), f=frei(s,k,mi,i), er=LEUTE[i][1], w=$('#aListen');
  anfAn=LEUTE[i][0];$('#aTitel').textContent='Tausch mit '+er;w.replaceChildren();
  for(const[titel,l,n]of[['Das hätte ich gern',f.krieg,'will'],['Das gebe ich dafür',f.geb,'gebe']]){
    w.append(el('h3','',titel));
    if(!l.length)w.append(el('p','',n==='will'?`${er} hat gerade nichts für dich übrig.`:`Du hast gerade nichts Doppeltes, das ${er} fehlt. Fragen kannst du trotzdem.`));
    for(const x of l){const a=el('label','haken'), c=el('input'), t=el('span','',x.name||x.nr);c.type='checkbox';c.name=n;c.value=x.id;if(x.name)t.append(el('small','',x.nr));a.append(c,t);w.append(a)}
  }
  aZahl();$('#dAnfrage').showModal();$('#dAnfrage').scrollTop=0;
}
const gewaehlt=n=>[...document.querySelectorAll(`#aListen [name=${n}]:checked`)].map(x=>x.value);
function aZahl(){const a=gewaehlt('will').length,b=gewaehlt('gebe').length;$('#aSenden').disabled=!a&&!b;$('#aSumme').textContent=a||b?`Du bekommst ${a} und gibst ${b}.`:'Wähl die Karten aus.'}

/* ---------- Anzeige ---------- */
const vgl=(a,b)=>String(a||'').localeCompare(String(b||''),'de',{numeric:true});
const rang=k=>{const i=STUFEN.indexOf(String(k.selten||'').toUpperCase());return i<0?99:i};
const stufe=k=>rang(k)<99?STUFEN[rang(k)]:(k.selten||'Ohne Seltenheit');
const nachStufe=(a,b)=>rang(a)-rang(b)||vgl(stufe(a),stufe(b));
const zusatz=t=>t===STUFEN[0]?' (am häufigsten)':t===STUFEN[STUFEN.length-1]?' (am seltensten)':'';

// Gleicht den alten Inhalt an den neuen an und fasst nur an, was sich geändert hat.
// So bleibt die Liste stehen, und der Browser springt beim Abhaken nicht nach oben.
function angleichen(a,b){
  if(a.nodeName!==b.nodeName)return a.replaceWith(b);
  if(a.nodeType===3){if(a.data!==b.data)a.data=b.data;return}
  if(a.nodeType===1){
    for(const x of[...a.attributes])if(!b.hasAttribute(x.name))a.removeAttribute(x.name);
    for(const x of b.attributes)if(a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value);
    a.onclick=b.onclick;
  }
  kinder(a,[...b.childNodes]);
}
function kinder(a,neu){
  const da=[...a.childNodes];
  neu.forEach((n,i)=>da[i]?angleichen(da[i],n):a.append(n));
  da.slice(neu.length).forEach(n=>n.remove());
}
let letzteAnsicht='';
function zeichne(){
  const y=scrollY, gleich=letzteAnsicht===ansicht;letzteAnsicht=ansicht;
  male();
  if(!gleich)return;
  // Falls der Browser trotzdem springt, zurück an die alte Stelle
  if(scrollY!==y)scrollTo(0,y);
  requestAnimationFrame(()=>{if(y>80&&scrollY<y-80&&letzteAnsicht===ansicht)scrollTo(0,y)});
}
function male(){
  const s=alle(), k=karten(s), mi=LEUTE.findIndex(p=>p[0]===ich);
  const sig=JSON.stringify([s,ich,ansicht,modus,$('#filter').value,$('#stufe').value,$('#suche').value]);
  if(sig===alt)return;alt=sig;
  document.querySelectorAll('.halsband').forEach(x=>x.setAttribute('href','katze/halsband'+(s.some(x=>x.extra.keller)?'-gold':mi<0?'':'-'+ich)+'.png'));
  const tr=mi<0?'':s[mi].extra.trupp, um={garnison:'-garnison',polizei:'-polizei'}[tr]||'';
  document.querySelectorAll('.koerper').forEach(x=>x.setAttribute('href','katze/koerper'+um+'.png'));
  document.documentElement.style.setProperty('--ich',mi<0?'var(--line)':'var(--'+ich+')');
  $('#wer').textContent=mi<0?'Name wählen':'Ich bin '+LEUTE[mi][1];
  for(const v of['karten','stand','tausch'])$('#v-'+v).hidden=v!==ansicht;
  document.querySelectorAll('.nav button').forEach(b=>{const an=b.dataset.v===ansicht;b.classList.toggle('on',an);an?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  const nz=anfragen(s,mi).filter(wichtig).length, mk=$('#tZahl');mk.hidden=!nz;mk.textContent=nz;
  if(ansicht==='karten')zKarten(s,k,mi);else if(ansicht==='stand')zStand(s,k);else zTausch(s,k,mi);
}
function zKarten(s,k,mi){
  kinder($('#spalten'),[el('div','',k.length+(k.length===1?' Karte':' Karten')),...LEUTE.map((p,i)=>{
    const d=farbe(el('div'),p[0]);d.append(el('b','',p[1]),el('span','',k.filter(x=>s[i].hat[x.id]).length));return d})]);
  const wahl=$('#stufe').value, da=[...new Set([...k].sort(nachStufe).map(stufe))];
  if($('#stufe').dataset.da!==da.join()){
    $('#stufe').dataset.da=da.join();
    $('#stufe').replaceChildren(new Option('Alle Seltenheiten',''),...da.map(t=>new Option(t+zusatz(t),t)));
    $('#stufe').value=da.includes(wahl)?wahl:'';
  }
  const q=$('#suche').value.trim().toLowerCase(), f=$('#filter').value, st=$('#stufe').value;
  const z=k.filter(x=>{
    if(st&&stufe(x)!==st)return false;
    const n=s.filter(y=>y.hat[x.id]).length;
    if(f==='mir'&&(mi<0||s[mi].hat[x.id]))return false;
    if(f==='eine'&&n!==1)return false;
    if(f==='keiner'&&n)return false;
    return[x.nr,x.name,x.text,x.selten,x.serie].join(' ').toLowerCase().includes(q);
  }).sort((a,b)=>vgl(a.serie,b.serie)||nachStufe(a,b)||vgl(a.nr,b.nr)||vgl(a.name,b.name));
  const out=document.createDocumentFragment();let letzte=null,box;
  const satz=x=>k.filter(y=>stufe(y)===stufe(x)&&(y.serie||'')===(x.serie||''));
  for(const x of z){
    const g=[x.serie,stufe(x)+zusatz(stufe(x))].filter(Boolean).join(' · ');
    if(g!==letzte){letzte=g;box=el('section','gruppe');const h=el('h2','',g);if(rang(x)<99)h.style.setProperty('--s',`hsl(${Math.round(110-rang(x)*10.5)} 60% 45%)`);if(mi>=0){const t=satz(x),n=t.filter(y=>s[mi].hat[y.id]).length;if(n===t.length&&EI[stufe(x)]){const b=el('button','zahl','Komplett'), st=stufe(x);b.setAttribute('aria-label',st+' komplett, Überraschung ansehen');b.onclick=()=>ei(st);h.append(b)}else h.append(el('span','zahl',n===t.length?'Komplett':n+' von '+t.length));if(n===t.length)box.classList.add('voll')}box.append(h);out.append(box)}
    const r=el('div','zeile'), n=el('button','name',x.name||x.nr);
    if(x.name&&x.nr)n.append(el('small','',x.nr));
    if(x.text)n.append(el('small','bild',x.text));
    n.onclick=()=>oeffne(x);r.append(n);
    LEUTE.forEach((p,i)=>{
      const an=!!s[i].hat[x.id], mein=i===mi, b=farbe(el(mein?'button':'div','p'+(an?' an':'')+(mein?' mein':'')+(mein&&an&&frisch===x.id?' frisch':'')),p[0]);
      const dp=s[i].dop[x.id]||0;b.append(el('i','',dp?'+'+dp:null));if(dp)b.classList.add('dop');b.setAttribute('aria-label',`${p[1]}: ${x.name||x.nr} ${an?'vorhanden':'fehlt'}${dp?', '+dp+' doppelt':''}`);
      if(mein){b.dataset.k=x.id;b.onclick=()=>{frisch=x.id;aendere([{id:x.id,hat:!an}]);frisch=null;if(!an){lob(x);satzVoll(x.id)||blitz(x)}}}else b.setAttribute('role','img');
      r.append(b)});
    box.append(r);
  }
  if(!z.length)out.append(el('p','empty','Hier passt gerade keine Karte.'));
  kinder($('#liste'),[...out.childNodes]);
}
function zStand(s,k){
  const a=el('section','card');a.append(el('h2','','So weit seid ihr'));
  LEUTE.forEach((p,i)=>{
    const n=k.filter(x=>s[i].hat[x.id]).length, b=farbe(el('div','balken'),p[0]), t=el('div');
    b.style.setProperty('--w',(k.length?n/k.length*100:0)+'%');
    const nm=el('span','',p[1]);nm.append(el('small','',rangName(n,k.length)));t.append(nm,el('span','',n+' von '+k.length));b.append(t,el('i'));a.append(b)});
  const c=el('section','card'), tab=el('table'), th=el('thead'), tb=el('tbody'), kopf=el('tr');
  kopf.append(el('th','','Stufe'),...LEUTE.map(p=>farbe(el('th','',p[1]),p[0])));th.append(kopf);
  for(const st of[...new Set([...k].sort(nachStufe).map(stufe))]){
    const x=k.filter(y=>stufe(y)===st), r=el('tr'), h=el('th','',st);
    h.append(el('small','',x.length+(x.length===1?' Karte':' Karten')));
    r.append(h,...s.map(y=>el('td','',x.filter(z=>y.hat[z.id]).length)));tb.append(r);
  }
  tab.append(th,tb);c.append(el('h2','','Nach Seltenheit'),el('p','','Von häufig nach selten.'),tab);
  $('#stand').replaceChildren(...[mauer(s,k),a,zDoppelt(s,k),c,zJagd(s),zTrupp(s),zKeller(s,k)].filter(Boolean));
}
// Wie viele Karten jeder übrig hat. Gezählt wird jedes zusätzliche Stück.
const dOffen=new Set();
function zDoppelt(s,k){
  const c=el('section','card'), da=LEUTE.map((p,i)=>k.filter(x=>s[i].dop[x.id]).sort((x,y)=>nachStufe(y,x)||vgl(x.nr,y.nr)));
  const ges=da.map((l,i)=>l.reduce((n,x)=>n+s[i].dop[x.id],0)), alles=ges.reduce((a,b)=>a+b,0);
  c.append(el('h2','','Doppelte Karten'),el('p','',alles?`Zusammen habt ihr ${alles} ${alles===1?'Karte':'Karten'} übrig. Tippe auf einen Namen, um sie zu sehen.`:'Noch hat niemand eine Karte doppelt eingetragen.'));
  LEUTE.forEach((p,i)=>{
    const d=farbe(el('details','dopp'),p[0]), h=el('summary');d.open=dOffen.has(p[0]);
    d.ontoggle=()=>dOffen[d.open?'add':'delete'](p[0]);
    h.append(el('span','',p[1]),el('b','',ges[i]));d.append(h);
    if(!da[i].length)d.append(el('p','','Keine doppelten Karten.'));
    for(const x of da[i]){const r=el('div','dzeile'), n=el('span','',x.name||x.nr);if(x.name)n.append(el('small','',x.nr));r.append(n,el('b','','+'+s[i].dop[x.id]));d.append(r)}
    c.append(d)});
  return c;
}
// Jeder Stein ist eine Karte. Er bekommt die Farben von allen, die sie haben.
function mauer(s,k){
  const m=el('section','card'), da=k.filter(x=>s.some(y=>y.hat[x.id])).length, w=el('div','mauer');
  const alleK=[...k].sort((a,b)=>vgl(a.serie,b.serie)||nachStufe(a,b)||vgl(a.nr,b.nr));
  for(let i=0;i<alleK.length;i+=14){
    const z=el('div','reihe');
    for(const x of alleK.slice(i,i+14)){
      const f=LEUTE.filter((p,j)=>s[j].hat[x.id]).map(p=>'var(--'+p[0]+')'), b=el('i',f.length?'da':'');
      if(f.length)b.style.background='linear-gradient(90deg,'+f.map((c,j)=>`${c} ${j/f.length*100}% ${(j+1)/f.length*100}%`).join(',')+')';
      z.append(b)}
    w.prepend(z);
  }
  w.setAttribute('role','img');w.setAttribute('aria-label',`${da} von ${k.length} Karten habt ihr zusammen`);
  m.append(el('h2','','Eure Mauer'),el('p','',`Zusammen habt ihr ${da} von ${k.length} Karten. Jede neue Karte setzt einen Stein, die seltensten ganz oben.`),w);
  return m;
}
let nachFeier='';
function satzVoll(id){
  const s=sicht(ich), k=karten(alle()), x=k.find(y=>y.id===id);if(!x)return;
  const t=k.filter(y=>stufe(y)===stufe(x)&&(y.serie||'')===(x.serie||''));
  if(!t.every(y=>s.hat[y.id]))return false;
  const ganz=k.every(y=>s.hat[y.id]);
  $('#fTitel').textContent=ganz?'Alle Karten komplett!':stufe(x)+' komplett!';
  $('#fText').textContent=ganz?'Du hast wirklich jede einzelne Karte. Die Mauer steht!':t.length===1?'Du hast die Karte dieser Stufe.':`Du hast alle ${t.length} Karten dieser Stufe.`;
  farbe($('#dFeier'),ich);
  $('#konfetti').replaceChildren(...Array.from({length:44},(_,i)=>{const e=el('i');e.style.cssText=`left:${Math.random()*100}%;animation-delay:${(-Math.random()*3).toFixed(2)}s;animation-duration:${(2.4+Math.random()*2).toFixed(2)}s;background:${i%3?'var(--f)':'#e5b740'}`;return e}));
  nachFeier=ganz?'':stufe(x);$('#dFeier').showModal();return true;
}
/* ---------- Karten eintragen ---------- */
const FELDER=['nr','name','text','selten','serie'];
const schl=k=>[k.serie,k.nr||k.name,k.selten].map(x=>String(x||'').trim().toLowerCase().replace(/^jr-/,'')).join('|');
let dop=0;const zDop=()=>{$('#dZahl').textContent=dop;$('#dMinus').disabled=!dop};
$('#dMinus').onclick=()=>{dop--;zDop()};$('#dPlus').onclick=()=>{dop++;zDop()};
function oeffne(k){
  if(!ich)return $('#dWer').showModal();
  bearbeite=k||null;const f=$('#fKarte');f.reset();
  $('#kTitel').textContent=k?'Karte ändern':'Neue Karte';
  $('#kDop').hidden=!k;dop=k?sicht(ich).dop[k.id]||0:0;zDop();
  $('#kHab').hidden=!!k;$('#kWeg').hidden=!k;$('#kWeg').textContent='Karte löschen';
  for(const x of FELDER)f.elements[x].value=k?k[x]||'':'';
  $('#dKarte').showModal();
}
$('#fKarte').onsubmit=e=>{
  e.preventDefault();const f=e.target.elements,k={};
  for(const x of FELDER)k[x]=f[x].value.trim();
  if(!k.nr&&!k.name)return melde('Trag eine Nummer oder einen Namen ein.');
  if(bearbeite){
    const b=bearbeite, ops=[], war=sicht(ich).dop[b.id]||0;
    if(FELDER.some(x=>(b[x]||'')!==k[x])){
      // Unveränderten Namen aus cards.js nicht festschreiben, damit spätere Korrekturen ankommen
      const c=CARDS.find(x=>x.id===b.id);
      ops.push({id:b.id,karte:{...k,name:c&&c.name===k.name&&b.name===c.name?'':k.name,t:Date.now()}});
    }
    if(dop!==war)ops.push({id:b.id,dop});
    $('#dKarte').close();if(!ops.length)return;
    aendere(ops);satzVoll(b.id);return melde(dop!==war&&dop?'Alles klar, liegt in der Tauschbörse!':'Gespeichert!');
  }
  const da=karten(alle()).find(x=>schl(x)===schl(k)), id=da?da.id:Date.now().toString(36)+Math.random().toString(36).slice(2,7), ops=[];
  if(!da)ops.push({id,karte:{...k,t:Date.now()}});
  if(f.hab.checked)ops.push({id,hat:true});
  if(ops.length)aendere(ops);
  if(f.hab.checked&&!satzVoll(id))blitz(karten(alle()).find(x=>x.id===id));
  melde(da?'Die Karte war schon in der Liste.':'Karte eingetragen.');
  f.nr.value=f.name.value=f.text.value='';f.nr.focus();
};
$('#kWeg').onclick=e=>{
  const w='Wirklich für alle löschen?';
  if(e.target.textContent!==w)return void(e.target.textContent=w);
  aendere([{id:bearbeite.id,karte:{weg:1,t:Date.now()}}]);$('#dKarte').close();melde('Karte gelöscht.');
};

/* ---------- Trupp, Titanen, Verwandlung, Keller ---------- */
const setze=(id,extra)=>aendere([{id,extra}]);
const TRUPP={
  aufklaerung:['Aufklärungstrupp','Grüner Umhang',['Wir gehen raus und holen uns die nächste Karte!','Hinter der Mauer warten noch viele Packungen.','Hast du Angst? Ich auch. Packung auf!']],
  garnison:['Garnison','Roter Umhang',['Die Mauer hält. Ich hab heute schon zweimal geklopft.','Erst die Mauer, dann das Fischbrötchen.','Hier kommt keiner durch. Außer der Postbote mit Karten.']],
  polizei:['Militärpolizei','Blauer Umhang',['Ausweis bitte. Ach, du bist es.','Sind alle Karten ordentlich abgeheftet? Ich kontrolliere das.','Ich bin im Dienst. Streicheln nur mit Genehmigung.']]
};
function zTrupp(s){
  const mi=LEUTE.findIndex(p=>p[0]===ich);if(mi<0)return null;
  const c=el('section','card'), b=el('div','trupps');
  c.append(el('h2','','Dein Trupp'),el('p','','Such dir aus, wohin du gehörst. Die Wachkatze zieht sich für dich um.'),b);
  for(const[id,t]of Object.entries(TRUPP)){
    const k=el('button','t-'+id,t[0]), an=s[mi].extra.trupp===id, l=LEUTE.filter((p,i)=>s[i].extra.trupp===id).map(p=>p[1]);
    k.append(el('small','',l.length?und(l):t[1]));k.setAttribute('aria-pressed',an);
    k.onclick=()=>{setze('trupp',id);sag('Willkommen! Trupp: '+t[0]+'. '+t[2][0],!0)};b.append(k)}
  return c;
}
function zJagd(s){
  const n=LEUTE.map((p,i)=>[p,s[i].extra.titan||0]).sort((a,b)=>b[1]-a[1]);if(!n[0][1])return null;
  const c=el('section','card');c.append(el('h2','','Titanen-Jagd'),el('p','','So viele Titanen habt ihr von der Mauer geholt.'));
  for(const[p,z]of n){const r=farbe(el('div','jagd'),p[0]);r.append(el('span','',p[1]),el('b','',z));c.append(r)}
  return c;
}
// Ab und zu schaut ein Titan hinter der Leiste unten hervor
const ruhig=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
let tUhr;
const naechsterTitan=ms=>{clearTimeout(tUhr);tUhr=setTimeout(titan,ms)};
function titan(){
  const t=$('#titan'), a=document.activeElement;
  if(!ich||document.hidden||document.querySelector('dialog[open]')||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.type!=='checkbox'))return naechsterTitan(20000);
  const n=1+Math.floor(Math.random()*3), rum=Math.random()<.5;
  t.querySelector('.tk').src='titan/'+n+'.png';t.querySelectorAll('.ta').forEach(x=>x.src='titan/arm-'+n+'.png');
  t.className=rum?'rum':'';t.hidden=false;beben();navigator.vibrate?.([120,80,120]);
  sag(zufall(['TITAN GESICHTET! Tipp ihn an, schnell!','ALARM! Ein Titan an der Mauer! Tipp ihn an!','Da! Ein Titan! Hol ihn runter!']));
  t.onclick=()=>{
    t.onclick=null;t.classList.add('weg');navigator.vibrate?.(60);
    const z=(sicht(ich).extra.titan||0)+1;setze('titan',z);
    sag(z===1?'TREFFER! Dein allererster Titan!':z%10===0?`${z} Titanen! ${meinName()}, du bist eine Legende!`:zufall([`Treffer! Das war Titan Nummer ${z}.`,`Genau in den Nacken! Schon ${z} Titanen.`,`Und weg ist er! ${z} Stück, ${meinName()}.`]),!0);
    setTimeout(()=>t.hidden=true,1500);naechsterTitan(240000+Math.random()*360000);
  };
  const lauf=t.querySelector('.lauf');
  lauf.onanimationend=e=>{if(e.target!==lauf||t.classList.contains('weg'))return;t.hidden=true;t.onclick=null;sag(zufall(['Mist, er ist entkommen …','Zu langsam! Der kommt bestimmt wieder.']));naechsterTitan(240000+Math.random()*360000)};
}
function beben(){if(ruhig())return;const b=document.body;b.classList.remove('bebt');void b.offsetWidth;b.classList.add('bebt');setTimeout(()=>b.classList.remove('bebt'),900)}
// Große Verwandlung bei seltenen Karten, ab GP
let bUhr;
function blitz(x){
  if(!x||rang(x)<STUFEN.indexOf('GP')||rang(x)===99)return;
  const d=$('#dBlitz');$('#bStufe').textContent=stufe(x);$('#bName').textContent=(x.name||x.nr).replace(' (?)','');$('#bNr').textContent=x.name?x.nr:'';
  if(!d.open)d.showModal();navigator.vibrate?.([40,60,300]);
  clearTimeout(bUhr);bUhr=setTimeout(()=>d.close(),4200);
}
// Zu jeder vollen Stufe gehört eine eigene Überraschung. Noch mal ansehen: auf „Komplett“ tippen.
const EI={
  R:['Kartoffelregen!','Alle Mann in Deckung! Oder Mund auf!'],
  SR:['Großputz!','Die ganze Mauer wird geschrubbt. Auch die Ecken!'],
  SSR:['Aus dem Weg!','Die Pferde sind wieder ausgebüxt!'],
  UR:['Freiheit!','Sie fliegen einfach über die Mauer. Einfach so.'],
  JP:['Spiegelwelt','Irgendwas ist hier falsch herum …'],
  PR:['Titanen-Parade!','Nicht schießen, die haben heute frei!'],
  GP:['Goldrausch!','Die Schatzkammer ist geplatzt!'],
  SLR:['Sternennacht','Schnell, wünsch dir eine Karte!'],
  SP:['60-Meter-Katze!','Sie schaut über die Mauer. Und sie hat Hunger.'],
  SSP:['Doppelte Katze!','Gut, dass es mich auch doppelt gibt. Will wer tauschen?'],
  SGP:['Geisterkatze','Ich bin durchsichtig. Genau wie deine Karten!']
};
let eUhr;
function ei(st){
  const e=EI[st];if(!e)return;
  const d=$('#dEi'), b=$('#eBild'), z=(a,c)=>a+Math.random()*(c-a), neu=[];
  const teil=(cl,t,css)=>{const x=el('i',cl,t);x.style.cssText=css;neu.push(x)};
  const katze=cl=>{const x=document.querySelector('#kater .katze').cloneNode(true);x.setAttribute('class','katze '+cl);neu.push(x)};
  const viele=(n,f)=>{for(let i=0;i<n;i++)f(i)};
  if(st==='R')viele(38,()=>{const g=z(34,70);teil('faellt',null,`left:${z(-4,92)}%;width:${g}px;height:${g*.74}px;animation-duration:${z(1.6,3)}s;animation-delay:${z(0,2.6)}s`)});
  if(st==='SR'){viele(30,()=>{const g=z(22,90);teil('blase',null,`left:${z(-5,95)}%;width:${g}px;height:${g}px;animation-duration:${z(3,5.5)}s;animation-delay:${z(0,2)}s`)});teil('besen','🧹','')}
  if(st==='SSR')viele(11,i=>teil('rennt','🐎',`bottom:${z(3,46)}%;font-size:${z(54,104)}px;animation-duration:${z(1.7,2.9)}s;animation-delay:${i*.3}s`));
  if(st==='UR')viele(20,()=>teil('fliegt','🕊️',`top:${z(28,96)}%;font-size:${z(24,54)}px;animation-duration:${z(2.8,4.6)}s;animation-delay:${z(0,2.2)}s`));
  if(st==='PR')viele(3,i=>{const x=el('span','parade');x.style.animationDelay=i*2+'s';for(const c of['ta l','ta r','tk']){const m=el('img',c);m.alt='';m.src=`titan/${c==='tk'?'':'arm-'}${i+1}.png`;x.append(m)}neu.push(x)});
  if(st==='GP')viele(60,()=>{const g=z(18,40);teil('muenze',null,`left:${z(-3,98)}%;width:${g}px;height:${g}px;animation-duration:${z(1.5,2.8)}s,${z(.4,.9)}s;animation-delay:${z(0,3)}s`)});
  if(st==='SLR'){viele(70,()=>{const g=z(1,4);teil('stern',null,`left:${z(0,100)}%;top:${z(0,100)}%;width:${g}px;height:${g}px;animation-delay:${z(-2,0)}s`)});viele(9,i=>teil('schnuppe',null,`left:${z(20,115)}%;top:${z(-5,45)}%;animation-delay:${.4+i*.6}s`))}
  if(st==='SP'){katze('riese');viele(5,i=>teil('dampf',null,`left:${i*24-16}vw;animation-delay:${.2+i*.15}s`))}
  if(st==='SSP'){katze('zwilling eins');katze('zwilling zwei')}
  if(st==='SGP'){katze('geist');viele(12,()=>teil('glas',null,`left:${z(0,92)}%;top:${z(20,90)}%;rotate:${z(-35,35)}deg;animation-delay:${z(-4,0)}s`))}
  $('#eTitel').textContent=e[0];$('#eText').textContent=e[1];
  b.replaceChildren(...neu);d.className='ei-'+st;
  document.documentElement.classList.toggle('spiegel',st==='JP');
  if(!d.open)d.showModal();
  if('SSR PR SP'.split(' ').includes(st)){beben();navigator.vibrate?.([80,60,80,60,200])}
  clearTimeout(eUhr);eUhr=setTimeout(()=>d.close(),st==='PR'?8800:st==='JP'?8000:7000);
}
function zKeller(s,k){
  const fehlt=k.filter(x=>!s.some(y=>y.hat[x.id])).length, auf=!fehlt||s.some(y=>y.extra.keller);
  const c=el('section','card kellerkarte'), t=el('button','tuer'+(auf?' offen':''));
  t.append(el('i'));t.setAttribute('aria-label',auf?'Keller betreten':'Verschlossene Kellertür');
  c.append(el('h2','','Der Keller'),t,el('p','',auf?'Der Schlüssel passt. Die Tür ist offen …':`Verschlossen. Den Schlüssel bekommt ihr, wenn ihr vier zusammen alle Karten habt. Es ${fehlt===1?'fehlt noch 1 Karte':`fehlen noch ${fehlt} Karten`}.`));
  t.onclick=()=>{
    if(!auf){t.classList.remove('ruettelt');void t.offsetWidth;t.classList.add('ruettelt');navigator.vibrate?.(50);
      return sag(zufall(['Abgeschlossen. Ich hab schon mit der Pfote dran gekratzt.','Psst … dahinter liegt etwas. Ich darf nichts sagen.',`Ohne Schlüssel geht da nichts. Noch ${fehlt}!`,'Hast du das auch gehört?']))}
    if(!sicht(ich||'lena').extra.keller&&ich)setze('keller',1);
    keller();
  };
  return c;
}
function keller(){
  const s=alle(), k=karten(s), w=$('#kBuch'), p=t=>w.append(el('p','',t));w.replaceChildren();
  p('Ihr vier,');
  p('wenn ihr das lest, habt ihr es wirklich geschafft. Ich habe jeden Abend auf der Mauer gesessen und mitgezählt. Und damit es niemand vergisst, habe ich alles aufgeschrieben.');
  LEUTE.forEach((q,i)=>{
    const n=k.filter(x=>s[i].hat[x.id]), z=s[i].extra.titan||0, nur=n.filter(x=>s.filter(y=>y.hat[x.id]).length===1).sort((a,b)=>nachStufe(b,a)), b=farbe(el('div','eintrag'),q[0]);
    const top=nur[0]||[...n].sort((a,b)=>nachStufe(b,a))[0];
    b.append(el('b','',`${rangName(n.length,k.length)} ${q[1]}`),el('span','',`${n.length} ${n.length===1?'Karte':'Karten'}${z?`, ${z} ${z===1?'Titan':'Titanen'} besiegt`:''}.${top?` ${nur[0]?'Nur bei dir':'Dein Schatz'}: ${kName(top)}.`:''}`));w.append(b)});
  p('Allein hätte das keiner von euch geschafft. Jede Karte, die einem gefehlt hat, hatte ein anderer. Genau so hält eine Mauer.');
  p('Ich habe übrigens noch nie jemandem erzählt, was hinter dem Meer liegt. Aber ich habe gehört, es gibt dort noch mehr Packungen.');
  p('Danke, dass ich eure Wachkatze sein durfte. Das goldene Halsband trage ich ab heute nur für euch.');
  w.append(el('p','pfotenzeichen','Eure Wachkatze'));
  $('#dKeller').showModal();$('#dKeller').scrollTop=0;
}

/* ---------- Start ---------- */
let uhr, uhr2;
const zufall=a=>a[Math.floor(Math.random()*a.length)];
const meinName=()=>LEUTE.find(p=>p[0]===ich)?.[1]||'';
function sag(t,klatsch){
  const b=$('#blase'), k=$('#kater');b.textContent=t;b.hidden=false;k.classList.add('redet');k.classList.toggle('klatscht',!!klatsch);
  clearTimeout(uhr);uhr=setTimeout(()=>{b.hidden=true;k.classList.remove('redet','klatscht')},Math.max(3500,t.length*85));
}
function melde(t){
  const d=document.querySelector('dialog[open]');if(!d)return sag(t.trim());
  const i=$('#info');d.append(i);i.textContent=t.trim();i.hidden=false;clearTimeout(uhr2);uhr2=setTimeout(()=>i.hidden=true,4000);
}
function tauschZahl(){
  const s=alle(), k=karten(s), m=LEUTE.findIndex(p=>p[0]===ich);
  return m<0?[]:LEUTE.filter((p,i)=>i!==m&&passt(k,s[i],s[m]).length).map(p=>p[1]);
}
const und=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1];
// Eigene Begrüßungen. Wer hier nicht steht, bekommt die normale.
const GRUSS={
  lena:tag=>`${tag}, Hange! Was macht die Titanen-Forschung?`,
  levi:()=>'Willkommen, Hauptgefreiter Levi!'
};
function gruss(){
  if(!ich)return;
  const h=new Date().getHours(), g=h<5?'Noch wach':h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend';
  const s=sicht(ich), k=karten(alle()), n=k.filter(x=>s.hat[x.id]).length, t=tauschZahl();
  const anfang=GRUSS[ich]?GRUSS[ich](h<5||h>=18?'Guten Abend':h<11?'Guten Morgen':'Guten Tag'):`${g}, ${meinName()}${h<5?'?':'!'}`;
  const af=anfragen(alle(),LEUTE.findIndex(p=>p[0]===ich)).filter(x=>x.st==='offen'&&!x.von).map(x=>LEUTE[x.i][1]);
  sag(anfang+' '+(af.length?`${und([...new Set(af)])} ${new Set(af).size>1?'möchten':'möchte'} mit dir tauschen!`:t.length?`${und(t)} ${t.length>1?'haben':'hat'} etwas Doppeltes für dich.`:n?`Du hast ${n} von ${k.length} Karten, ${rangName(n,k.length)}.`:'Schön, dass du da bist. Hak deine ersten Karten ab.'),!0);
}
function plaudern(){
  if(!ich)return $('#dWer').showModal();
  const s=alle(), k=karten(s), m=s[LEUTE.findIndex(p=>p[0]===ich)], n=k.filter(x=>m.hat[x.id]).length, l=[];
  const naechster=RANG.find(r=>r[0]>n), t=tauschZahl();
  if(naechster)l.push(`Noch ${naechster[0]-n} Karten, ${meinName()}, dann bist du ${naechster[1]}.`);
  const st=[...new Set(k.map(stufe))].map(x=>{const g=k.filter(y=>stufe(y)===x);return[x,g.filter(y=>!m.hat[y.id]).length,g.length]}).filter(x=>x[1]&&x[1]<x[2]).sort((a,b)=>a[1]-b[1])[0];
  if(st)l.push(st[1]===1?`Bei ${st[0]} fehlt dir nur noch eine einzige Karte!`:`Bei ${st[0]} fehlen dir noch ${st[1]} Karten.`);
  if(t.length)l.push(`Schau mal bei Tauschen, ${und(t)} ${t.length>1?'haben':'hat'} etwas für dich.`);
  const sel=k.filter(x=>s.filter(y=>y.hat[x.id]).length===1&&m.hat[x.id]);
  if(sel.length)l.push(`${kName(zufall(sel))} hast nur du. Gut aufpassen!`);
  const tr=TRUPP[m.extra.trupp];if(tr)l.push(...tr[2]);
  l.push(`Ich halte hier Wache, ${meinName()}.`,'Miau. Alles ruhig auf der Mauer.','Doppelte Karte? Tipp auf ihren Namen und zähl sie hoch.');
  sag(zufall(l.filter(x=>x!==$('#blase').textContent)),!0);
}
function lob(x){
  const n=Object.keys(sicht(ich).hat).length, r=RANG.find(y=>y[0]===n&&n);
  if(r)return sag(`Beförderung! Du bist jetzt ${r[1]}, ${meinName()}!`,!0);
  if(rang(x)>=8&&rang(x)<99)return sag(`Wow, eine ${stufe(x)}! So eine sieht man selten, ${meinName()}!`,!0);
  if(Math.random()<.35)sag(zufall([`Stark, ${meinName()}!`,'Wieder ein Stein für die Mauer!','Die ist gut verwahrt.',`${x.name?x.name.replace(' (?)',''):x.nr}, notiert!`]),!0);
}
// Erzählt, was bei den anderen neu ist
function neues(neu){
  const k=karten(neu), l=[], war=id=>stand[id]||{};
  LEUTE.forEach((p,i)=>{
    if(p[0]===ich||!stand[p[0]])return;
    const a=war(p[0]).anf||{}, w=war(p[0]).antw||{}, mein=sicht(ich).anf;
    for(const[id,x]of Object.entries(neu[i].anf))if(x.an===ich&&!a[id]&&!x.zur)l.push(`${p[1]} möchte mit dir tauschen! Schau bei Tauschen nach.`);
    for(const[id,x]of Object.entries(neu[i].antw))if(mein[id]&&!mein[id].zur&&!mein[id].fertig&&(!w[id]||!!w[id].ja!==!!x.ja))l.push(x.ja?`${p[1]} hat deinen Tausch angenommen!`:`${p[1]} möchte gerade nicht tauschen.`);
  });
  LEUTE.forEach((p,i)=>{
    if(p[0]===ich||!stand[p[0]])return;
    const f=k.filter(x=>neu[i].hat[x.id]&&!stand[p[0]].hat[x.id]);
    if(f.length)l.push(f.length===1?`${p[1]} hat jetzt ${kName(f[0])}!`:`${p[1]} hat ${f.length} neue Karten!`);
  });
  if(l.length&&!document.querySelector('dialog[open]'))setTimeout(()=>sag(l.join(' '),!0),begruesst?0:6500);
}
let begruesst=false;
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>document.body.append($('#info'))));
LEUTE.forEach(p=>{const b=farbe(el('button','',p[1]),p[0]);b.onclick=()=>{ich=p[0];merk('aot-ich',ich);$('#dWer').close();zeichne();gruss()};$('#personen').append(b)});
$('#wer').onclick=()=>$('#dWer').showModal();
$('#neu').onclick=()=>oeffne();
$('#kZu').onclick=()=>$('#dKarte').close();
$('#aListen').onchange=aZahl;
$('#aZu').onclick=()=>$('#dAnfrage').close();
$('#aSenden').onclick=()=>{
  const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7), er=LEUTE.find(p=>p[0]===anfAn)[1];
  $('#dAnfrage').close();aendere([{id,anf:{an:anfAn,will:gewaehlt('will'),gebe:gewaehlt('gebe'),t:Date.now()}}]);
  scrollTo(0,0);sag(`Ich bringe die Anfrage zu ${er}!`,!0);
};
$('#fZu').onclick=()=>$('#dFeier').close();
$('#dFeier').addEventListener('close',()=>{const s=nachFeier;nachFeier='';if(s)setTimeout(()=>ei(s),250)});
$('#dEi').onclick=()=>$('#dEi').close();
$('#dEi').addEventListener('close',()=>{if($('#dEi').open)return;clearTimeout(eUhr);document.documentElement.classList.remove('spiegel');$('#eBild').replaceChildren()});
$('#suche').oninput=$('#filter').onchange=$('#stufe').onchange=male;
document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>{ansicht=b.dataset.v;zeichne();scrollTo(0,0)});
// Gedrückt halten: Salut
let hUhr, salutiert=false;
const kat=$('#kater');
kat.onpointerdown=()=>{salutiert=false;clearTimeout(hUhr);hUhr=setTimeout(()=>{if(!ich)return;salutiert=true;
  const s=alle(), k=karten(s), n=Object.keys(sicht(ich).hat).length;
  sag(zufall([`Zu Befehl, ${ich==='levi'?'Hauptgefreiter':rangName(n,k.length)} ${meinName()}!`,`Ich gebe mein Herz, ${meinName()}! Und mein Fischbrötchen!`]));
  kat.classList.remove('klatscht');kat.classList.add('salutiert');navigator.vibrate?.(40)},450)};
const salutEnde=()=>{clearTimeout(hUhr);if(salutiert)setTimeout(()=>kat.classList.remove('salutiert'),1600)};
kat.onpointerup=kat.onpointercancel=kat.onpointerleave=salutEnde;
kat.oncontextmenu=e=>e.preventDefault();
kat.onclick=()=>{if(salutiert)return void(salutiert=false);plaudern()};
$('#dBlitz').onclick=()=>$('#dBlitz').close();
$('#kellerZu').onclick=()=>$('#dKeller').close();
naechsterTitan(45000+Math.random()*75000);
zeichne();if(!ich)$('#dWer').showModal();else gruss();setTimeout(()=>begruesst=true,6500);
navigator.storage?.persist?.().catch(()=>{});
runde();setInterval(runde,10000);document.addEventListener('visibilitychange',runde);
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
