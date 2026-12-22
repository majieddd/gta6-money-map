/* Extra footage: money moments the map's stops don't use yet.
   Input when embedded (all optional): {only:"clip id"} shows one clip alone, {who:"alex"} or {src:"own"|"web"} sets the filters. */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ms=t=>{t=Math.round(t);return(t>=3600?Math.floor(t/3600)+':'+String(Math.floor(t%3600/60)).padStart(2,'0'):Math.floor(t/60))+':'+String(t%60).padStart(2,'0')};
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let X=null,PL={},SRC=store.get('extra-src')||'all',WHO=store.get('extra-who')||'all',ONLY=null,embed=null;

const playersOf=x=>[...new Set([x.who,...(x.for||[]).map(f=>f.p)].filter(Boolean))];
const shown=()=>X.items.filter(x=>(ONLY?x.id===ONLY:true)&&(SRC==='all'||x.kind===SRC)&&(WHO==='all'||playersOf(x).includes(WHO)));

function srcHtml(x){
  const s=x.src;
  if(x.kind==='web')return`<dl><dt>Video</dt><dd>"${esc(s.v)}"</dd><dt>Channel</dt><dd>${esc(s.by||'Not named on the upload')}</dd><dt>Found on</dt><dd>${s.on?esc(s.on):`Internet Archive, item ${esc(s.item)}`}</dd><dt>Taken from</dt><dd>${esc(s.at)}</dd><dt>Licence</dt><dd>${esc(s.lic)}</dd></dl>`;
  return`<dl><dt>Recording</dt><dd>${esc(s.rec)}</dd><dt>At</dt><dd>${esc(s.tc)}</dd><dt>File</dt><dd><code>${esc(s.path)}</code></dd></dl>`;
}
function card(x){
  const p=PL[x.who],own=x.kind==='own';
  return`<article id="x-${esc(x.id)}" style="${p?`--c:${esc(p.c)};--t:${esc(p.t)}`:''}">
  <video controls playsinline preload="none" poster="${esc(x.img)}" src="${esc(x.clip)}"></video>
  <div class="tag">${own?`<span class="own">Our recording: ${esc(p?.name)}</span>`:'<span class="web">Stand-in from online</span>'}<span>${esc(x.type)}</span><span>${ms(x.sec)}</span></div>
  <h2>${esc(x.event)}</h2>
  <span class="pay">${esc(x.pay)}</span>
  ${x.for?.length?`<span class="k">${own?'Could fill':'Stand-in for'}</span><ul class="for">${x.for.map(f=>{const q=PL[f.p];return`<li style="--c:${esc(q?.c)}"><i></i><span><b>${esc(q?.name)}</b>, Chapter ${esc(f.ch)}: ${esc(f.t)}</span></li>`}).join('')}</ul>`:`<span class="k">${esc(x.why||'Not tied to a stop yet.')}</span>`}
  ${x.note?`<p class="k" style="margin:0">${esc(x.note)}</p>`:''}
  ${srcHtml(x)}
  <button class="dl" data-dl="${esc(x.clip)}" data-n="${esc(x.name)}">Download clip</button>
  </article>`;
}
function filters(){
  const n=k=>X.items.filter(x=>k==='all'||x.kind===k).length;
  $('src').innerHTML=[['all','All'],['own','Our recordings'],['web','Online stand-ins']].map(([k,l])=>`<button data-src="${k}" aria-pressed="${SRC===k}">${l} ${n(k)}</button>`).join('');
  const ids=X.players.filter(p=>X.items.some(x=>playersOf(x).includes(p.id)));
  $('who').innerHTML=`<button data-who="all" aria-pressed="${WHO==='all'}">Everyone</button>`+ids.map(p=>`<button data-who="${esc(p.id)}" aria-pressed="${WHO===p.id}" style="--c:${esc(p.c)};--t:${esc(p.t)}">${esc(p.name)}</button>`).join('');
}
function draw(){
  if(!ONLY)filters();
  const v=shown();
  $('count').textContent=ONLY?'':v.length?`${v.length} clip${v.length>1?'s':''}`:'';
  $('grid').innerHTML=v.length?v.map(card).join(''):'<p class="none">No clips match these filters.</p>';
}
function focusHash(){
  const id=location.hash.slice(1);if(!id.startsWith('x-'))return;
  let el=document.getElementById(id);
  if(!el&&(SRC!=='all'||WHO!=='all')){SRC='all';WHO='all';draw();el=document.getElementById(id)}
  if(!el)return;document.querySelectorAll('article.hi').forEach(a=>a.classList.remove('hi'));el.classList.add('hi');el.scrollIntoView({block:'start'});
}
async function save(b){
  if(b.dataset.busy)return;const was=b.textContent,say=(t,back)=>{b.textContent=t;if(back)setTimeout(()=>{if(b.isConnected)b.textContent=was},4000)};b.dataset.busy=1;
  try{
    if(!window.claude?.use){const a=document.createElement('a');const full=document.querySelector('meta[name=full-quality]')?.content;a.href=full?full+b.dataset.n:b.dataset.dl;a.download=b.dataset.n;document.body.append(a);a.click();a.remove();return}
    say('Getting the file…');const d=await claude.use('downloads');if(!d)return say('Downloads are off in this view. Open the page on claude.ai.',1);
    const r=await fetch(b.dataset.dl);if(!r.ok)throw Error(r.status);
    await d.save({filename:b.dataset.n,data:await r.blob()});say('Saved',1);
  }catch(e){say(e?.code==='declined'?'Not saved':e?.code==='rate_limited'?'Finish the other download first':'That didn\'t download. Try again.',1)}
  finally{delete b.dataset.busy}
}
function take(i){
  if(!i||typeof i!=='object')return;
  if(typeof i.only==='string')ONLY=i.only;
  if(['all','own','web'].includes(i.src))SRC=i.src;
  if(typeof i.who==='string')WHO=i.who;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.src){SRC=b.dataset.src;store.set('extra-src',SRC);draw()}
  else if(b.dataset.who){WHO=b.dataset.who;store.set('extra-who',WHO);draw()}
  else if(b.dataset.dl)save(b);
});
document.addEventListener('play',e=>{for(const v of document.querySelectorAll('video'))if(v!==e.target)v.pause()},true);
addEventListener('claude:export',e=>e.detail.setRows('#grid',X?X.items.map(x=>({Event:x.event,Amount:x.pay,Type:x.type,Source:x.kind==='own'?'Our recording: '+(PL[x.who]?.name||''):'Online: '+x.src.v+' ('+(x.src.by||'channel not named')+')',Where:x.kind==='own'?x.src.path+' at '+x.src.tc:(x.src.on||'Internet Archive item '+x.src.item)+', '+x.src.at,'Stand-in for':(x.for||[]).map(f=>(PL[f.p]?.name||f.p)+', Chapter '+f.ch+': '+f.t).join('; '),Clip:x.clip})):[]));
(async()=>{
  try{
    try{embed=await window.claude?.use?.('embed')}catch{}
    take(embed?.input?.());
    if(!['all','own','web'].includes(SRC))SRC='all';
    const r=await fetch('extra.json');if(!r.ok)throw Error(r.status);X=await r.json();
    X.players.forEach(p=>PL[p.id]=p);
    if(WHO!=='all'&&!PL[WHO])WHO='all';
    if(ONLY){document.querySelector('header').hidden=true;document.querySelector('.bar').hidden=true;$('who').hidden=true;document.querySelector('main').style.paddingTop='0';document.querySelector('.grid').style.marginTop='0'}
    else{const own=X.items.filter(x=>x.kind==='own').length,web=X.items.length-own;$('nums').innerHTML=`<span><b>${X.items.length}</b>clips</span>`+(own&&web?`<span><b>${own}</b>from our recordings</span><span><b>${web}</b>stand-ins from online</span>`:'');$('src').parentNode.hidden=!(own&&web)}
    draw();focusHash();addEventListener('hashchange',focusHash);
    embed?.onInput?.(i=>{take(i);draw()});
    embed?.fit?.(true);
  }catch(e){$('count').textContent='The clip list did not load. Reload the page to try again.'}
})();
}
