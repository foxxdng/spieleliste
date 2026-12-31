{
const API='https://xigluspztzwxleihffzm.supabase.co/functions/v1/spieleliste';
const $=i=>document.getElementById(i),L=$('liste');
const FARBEN=['#a8322a','#2f6b3c','#6a3fa0','#b0560f','#1c6a86','#9c2f6b','#4a5a1c','#34479c'];
const FEST={wanderlust:'#0e7567','kniffel-8':'#8f5426'};
const farbe=k=>FEST[k]||FARBEN[[...k].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)%FARBEN.length];
const ic=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// Der Schlüssel steht hinter dem # im Link und wird nie an den Webserver geschickt, nur an die Liste.
let schluessel=decodeURIComponent(location.hash.slice(1));
let S=null,zug=null,offen=0,kette=Promise.resolve(),gesperrt=false;
const zeilen=new Map();
const hinweis=t=>{$('hinweis').textContent=t||'';$('hinweis').hidden=!t};
const standText=()=>{if(S)$('stand').textContent=offen?'Speichert …':'Alle Änderungen sind gespeichert und gelten sofort.'};

async function ruf(aktion,d={}){
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({schluessel,aktion,...d}),signal:AbortSignal.timeout(20000)});
  const j=await r.json();
  if(r.status===403){gesperrt=true;S=null;$('stand').textContent='';L.replaceChildren();zeilen.clear();$('neu').hidden=$('wunschteil').hidden=$('festteil').hidden=$('vorratteil').hidden=true;hinweis('Dieser Link ist unvollständig oder nicht mehr gültig. Bitte lass ihn dir noch einmal schicken.');throw 0}
  if(!r.ok)throw Error(j.fehler||'Fehler');
  return j}
// Änderungen laufen nacheinander; der Stand vom Server gilt, sobald nichts mehr wartet
const schreib=(aktion,d)=>{offen++;standText();return kette=kette.then(async()=>{
  try{const j=await ruf(aktion,d);offen--;if(!offen)S=j.stand;hinweis(j.fehler);male();return!j.fehler}
  catch(e){offen--;if(!gesperrt){hinweis('Die letzte Änderung wurde nicht gespeichert. Prüfe die Verbindung und versuche es noch einmal.');if(!offen)lade()}standText();return false}})};
let laedt=false;
async function lade(){if(laedt||offen||gesperrt)return;laedt=true;
  try{const j=await ruf('lesen');if(!offen){const erst=!S;S=j.stand;if(erst||$('hinweis').dataset.netz)hinweis('');delete $('hinweis').dataset.netz;male()}}
  catch(e){if(!gesperrt){hinweis('Die Liste ist gerade nicht erreichbar. Sie erscheint von selbst, sobald die Verbindung steht.');$('hinweis').dataset.netz=1}}
  laedt=false}

let tt;const toast=(text,zurueck)=>{const t=$('toast');t.firstElementChild.textContent=text;t.lastElementChild.onclick=()=>{t.hidden=true;zurueck()};t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,8000)};
const spiel=id=>S.spiele.find(s=>s.id===id),reihe=()=>S.spiele.map(s=>s.id);

function zeile(id){
  const li=document.createElement('li');li.dataset.id=id;li.style.setProperty('--c',farbe(id));
  li.innerHTML=`<div class="box"><button class="griff" type="button" tabindex="-1" aria-hidden="true">${ic('M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01')}</button><span class="nr"></span><span class="name"><span class="nm"></span><span class="wann"></span></span><span class="pf"><button type="button" class="h">${ic('M6 14l6-6 6 6')}</button><button type="button" class="r">${ic('M6 10l6 6 6-6')}</button></span></div><div class="k"><textarea rows="1" maxlength="500" placeholder="Kommentar"></textarea><div class="fuss"><span class="s" hidden></span><button type="button" class="weg" hidden>Entfernen</button></div></div>`;
  const q=s=>li.querySelector(s),z={li,nr:q('.nr'),name:q('.nm'),wann:q('.wann'),h:q('.h'),r:q('.r'),t:q('textarea'),s:q('.s'),weg:q('.weg'),griff:q('.griff'),neu:false,uhr:0};
  z.sichern=async()=>{clearTimeout(z.uhr);if(!z.neu)return;const w=z.t.value;z.neu=false;z.wartet=true;z.s.textContent='Speichert …';z.s.hidden=false;
    const ok=await schreib('kommentar',{id,kommentar:w});z.wartet=false;if(z.neu)return;
    if(ok){z.s.textContent='Gespeichert';setTimeout(()=>{if(!z.neu&&!z.wartet)z.s.hidden=true},2500)}else{z.neu=true;z.s.textContent='Nicht gespeichert'}};
  z.t.oninput=()=>{z.neu=true;clearTimeout(z.uhr);z.uhr=setTimeout(z.sichern,900)};z.t.onblur=()=>z.sichern();
  z.h.onclick=()=>schritt(id,-1);z.r.onclick=()=>schritt(id,1);
  z.weg.onclick=async()=>{const s=spiel(id),f=reihe(),nach=f[f.indexOf(id)+1],kommentar=z.t.value;clearTimeout(z.uhr);z.neu=false;
    if(await schreib('entfernen',{id}))toast(`${s.name} entfernt`,async()=>{if(await schreib('neu',{name:s.name,kommentar})&&nach)schreib('verschieben',{id,vor:nach})})};
  z.griff.onpointerdown=e=>{if(e.button)return;e.preventDefault();zug={id,z,p:e.pointerId};li.classList.add('zieht');document.body.classList.add('ziehen')};
  return z}

function setze(id,folge,still){
  const alt=reihe();if(folge.join()===alt.join())return male();
  const m=new Map(S.spiele.map(s=>[s.id,s]));S={...S,spiele:folge.map(k=>m.get(k))};male();
  const i=folge.indexOf(id),name=m.get(id).name;
  schreib('verschieben',{id,vor:folge[i+1]}).then(ok=>{if(ok&&!still)toast(`${name} ist jetzt auf Platz ${i+1}`,()=>{if(!spiel(id))return;const f=reihe().filter(k=>k!==id),v=alt[alt.indexOf(id)+1],p=f.indexOf(v);f.splice(p<0?f.length:p,0,id);setze(id,f,true)})})}
function schritt(id,d){const f=reihe(),i=f.indexOf(id);if(i<0||i+d<0||i+d>=f.length)return;f.splice(i,1);f.splice(i+d,0,id);setze(id,f);const z=zeilen.get(id);(d<0?(z.h.disabled?z.r:z.h):(z.r.disabled?z.h:z.r)).focus();z.li.scrollIntoView({block:'nearest'})}

const nummern=()=>[...L.children].forEach((li,i)=>zeilen.get(li.dataset.id).nr.textContent=i+1);
addEventListener('pointermove',e=>{if(!zug||e.pointerId!==zug.p)return;const li=zug.z.li;
  if(e.clientY<70)scrollBy(0,-12);else if(e.clientY>innerHeight-70)scrollBy(0,12);
  // die Nachbarn wandern, die gezogene Zeile bleibt im Baum, damit der Finger sie nicht verliert
  for(let v;(v=li.previousElementSibling)&&e.clientY<v.getBoundingClientRect().top+v.offsetHeight/2;)li.after(v);
  for(let n;(n=li.nextElementSibling)&&e.clientY>n.getBoundingClientRect().top+n.offsetHeight/2;)li.before(n);
  nummern()});
const ende=e=>{if(!zug||e.pointerId!==zug.p)return;const{id,z}=zug,da=new Set(S?reihe():[]),f=[...L.children].map(l=>l.dataset.id).filter(k=>da.has(k));zug=null;z.li.classList.remove('zieht');document.body.classList.remove('ziehen');
  if(e.type==='pointerup'&&da.has(id)&&f.length===da.size)setze(id,f);else male()};
addEventListener('pointerup',ende);addEventListener('pointercancel',ende);

// ein gemeinsames Textfeld; ungespeicherter eigener Text wird nie vom Server überschrieben
const wf=$('wuensche'),ws=$('wunschstand'),w={neu:false,wartet:false,uhr:0};
w.sichern=async()=>{clearTimeout(w.uhr);if(!w.neu)return;w.neu=false;w.wartet=true;ws.textContent='Speichert …';
  const ok=await schreib('wuensche',{text:wf.value});w.wartet=false;if(w.neu)return;
  if(ok){ws.textContent='Gespeichert';setTimeout(()=>{if(!w.neu&&!w.wartet)ws.textContent=''},2500)}else{w.neu=true;ws.textContent='Nicht gespeichert'}};
wf.oninput=()=>{w.neu=true;clearTimeout(w.uhr);w.uhr=setTimeout(w.sichern,900)};wf.onblur=()=>w.sichern();

const zeit=(d,o)=>new Date(d).toLocaleString('de-DE',{timeZone:'Europe/Berlin',...o}),tag=d=>zeit(d,{day:'numeric',month:'long'}),uhr=d=>zeit(d,{hour:'2-digit',minute:'2-digit'});
const spanne=y=>!y.von?'':!y.bis?'ab '+tag(y.von):tag(y.von)===tag(y.bis)?tag(y.von):`${tag(y.von)} bis ${tag(y.bis)}`;
// reine Anzeige; ohne Zahlen vom Server bleibt der Abschnitt weg
function zahlen(){const Z=S.zahlen;$('festteil').hidden=!Z;if(!Z||offen)return;
  const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e},n=Z.naechstes;
  const heute=n&&tag(n.am)===tag(Date.now()),morgen=n&&tag(n.am)===tag(Date.now()+864e5);
  $('kern').replaceChildren(...[[Z.online,'Reels sind online'],[Z.offen,'Reels kommen noch'],
    n&&[`${heute?'Heute':morgen?'Morgen':zeit(n.am,{day:'numeric',month:'short'})}, ${uhr(n.am)}`,`Nächstes Reel: ${n.name}${n.teil?', Teil '+n.teil:''}`],
    Z.vorrat_bis&&[tag(Z.vorrat_bis),'So lange reichen die fertigen Reels']].filter(Boolean).map(([w,t])=>{const d=el('div');d.append(el('dt',t),el('dd',w));return d}));
  $('fest').replaceChildren(...Z.reihe.map(y=>{const l=el('li'),r=el('span',null,'rl'),b=el('i'),f=el('i');
    r.append(el('span',!y.reels?'Anzahl noch offen':y.online?`${y.online} von ${y.reels} Reels online`:y.reels===1?'1 Reel':`${y.reels} Reels`));
    if(y.reels){f.style.width=y.online/y.reels*100+'%';b.append(f);r.append(b)}
    l.append(el('b',y.name),r,el('span',spanne(y)||'Termin noch offen','tm'),el('span',y.stand,'st'));return l}));
  $('takt').textContent=Z.zeiten?.length?`Neue Spiele: ${Z.zeiten.length===1?'ein Reel':Z.zeiten.length===2?'zwei Reels':Z.zeiten.length+' Reels'} am Tag, um ${Z.zeiten.map(t=>t.replace(':00','')).join(' und ')} Uhr.`:''}

function male(){if(zug||!S)return;const f=S.spiele,ids=new Set(f.map(s=>s.id));
  for(const[k,z]of zeilen)if(!ids.has(k)){clearTimeout(z.uhr);z.li.remove();zeilen.delete(k)}
  f.forEach((s,i)=>{let z=zeilen.get(s.id);if(!z)zeilen.set(s.id,z=zeile(s.id));
    z.nr.textContent=i+1;z.name.textContent=s.name;const y=S.zahlen?.reihe.find(x=>x.id===s.id);z.wann.textContent=y?[y.reels&&(y.reels===1?'1 Reel':y.reels+' Reels'),offen?'':spanne(y)].filter(Boolean).join(', '):'';z.wann.hidden=!z.wann.textContent;z.h.disabled=!i;z.r.disabled=i===f.length-1;
    z.h.setAttribute('aria-label',s.name+' nach oben');z.r.setAttribute('aria-label',s.name+' nach unten');z.t.setAttribute('aria-label','Kommentar zu '+s.name);z.weg.hidden=!s.eigen;
    if(!z.neu&&!z.wartet&&document.activeElement!==z.t&&z.t.value!==s.kommentar)z.t.value=s.kommentar});
  // die Zeile mit dem Fokus bleibt im Baum stehen, die anderen ordnen sich darum
  const soll=f.map(s=>zeilen.get(s.id).li);
  if(soll.some((l,i)=>L.children[i]!==l)){const m=soll.find(l=>l.contains(document.activeElement));let danach=!m;for(const l of soll){if(l===m)danach=true;else danach?L.append(l):m.before(l)}}
  $('neu').hidden=false;$('wunschteil').hidden=false;
  if(!w.neu&&!w.wartet&&document.activeElement!==wf&&wf.value!==(S.wuensche||''))wf.value=S.wuensche||'';
  zahlen();
  const v=JSON.stringify(S.vorrat);$('vorratteil').hidden=!S.vorrat.length;
  if($('vorrat').dataset.v!==v){$('vorrat').dataset.v=v;$('vorrat').replaceChildren(...S.vorrat.map(n=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=async()=>{b.disabled=true;if(!await dazu(n,''))b.disabled=false};return b}))}
  standText()}

async function dazu(name,kommentar){
  const vorher=new Set(reihe());if(!await schreib('neu',{name,kommentar}))return false;
  const i=S.spiele.findIndex(s=>!vorher.has(s.id));if(i>=0){const s=S.spiele[i];toast(`${s.name} steht jetzt auf Platz ${i+1}`,()=>schreib('entfernen',{id:s.id}))}
  return true}
$('neu').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.ja'),m=$('meldung');if(b.disabled||!S)return;m.textContent='';
  if(!$('neu-name').value.trim()){m.textContent='Bitte gib den Namen des Spiels ein.';return}
  b.disabled=true;if(await dazu($('neu-name').value,$('neu-text').value)){e.target.reset();$('neu-name').focus()}else{m.textContent=$('hinweis').textContent;hinweis('')}b.disabled=false};
$('neu').hidden=true;

addEventListener('hashchange',()=>location.reload());
addEventListener('beforeunload',e=>{if(offen||[...zeilen.values()].some(z=>z.neu)||w.neu)e.preventDefault()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){zeilen.forEach(z=>z.sichern());w.sichern()}else lade()});
setInterval(()=>{if(!document.hidden&&!zug)lade()},10000);
lade();
}
