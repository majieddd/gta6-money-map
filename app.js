{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const app=$('app'),stage=$('stage'),cv=$('cv'),cv2=$('cv2'),g1=cv.getContext('2d'),g2=cv2.getContext('2d'),panel=$('body'),tip=$('tip');
const O=12032,SPAN={w:17152,h:22272};                         // map metres, y down: mx=x+12032, my=12032-y
let G={},D=null,V={x:8600,y:11000,k:.05},W=10,H=10,R=1,C={},base=null,dirty=true,need=true;
let P=null,CH=null,SEL=-1,ALL=false,POI=new Set(),HOT=null,play=null,draw0=0;
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const done=new Set(store.get('leonida-done',[]));

/* ---------- data ---------- */
async function load(u,a,b){
  const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);
  const total=+r.headers.get('content-length')||8e5,rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const{done:d,value:v}=await rd.read();if(d)break;parts.push(v);n+=v.length;$('pg').value=a+(b-a)*Math.min(1,n/total)}
  return JSON.parse(await new Blob(parts).text());
}
function dec(s){
  const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));let i=0,x=0,y=0;
  const vi=()=>{let n=0,h=0,c;do{c=b[i++];n|=(c&127)<<h;h+=7}while(c>127);return n>>>1^-(n&1)};
  const out=[];for(let k=vi();k--;){const p=new Float32Array(vi()*2);for(let j=0;j<p.length;j+=2){x+=vi();y+=vi();p[j]=x*2;p[j+1]=y*2}out.push(p)}
  return out;
}
const add=(q,p,c)=>{q.moveTo(p[0],p[1]);for(let j=2;j<p.length;j+=2)q.lineTo(p[j],p[j+1]);if(c)q.closePath()};
function whole(s){const q=new Path2D;for(const p of dec(s))add(q,p,1);return[{q,b:[0,0,1e6,1e6]}]}
function chunks(s,close,size=1400){
  const m=new Map;
  for(const p of dec(s)){const k=(p[0]/size|0)+','+(p[1]/size|0);let c=m.get(k);if(!c)m.set(k,c={q:new Path2D,b:[1e9,1e9,-1e9,-1e9]});add(c.q,p,close);
    for(let j=0;j<p.length;j+=2){const b=c.b;if(p[j]<b[0])b[0]=p[j];if(p[j]>b[2])b[2]=p[j];if(p[j+1]<b[1])b[1]=p[j+1];if(p[j+1]>b[3])b[3]=p[j+1]}}
  return[...m.values()];
}
function line(a){const p=new Float32Array(a.length);let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];p[i]=x+O;p[i+1]=O-y}return p}

/* ---------- base map ---------- */
const probe=document.createElement('i');probe.hidden=true;document.body.append(probe);
function colours(){
  for(const n of['bg','ink','dim','sea','shoal','deep','land','wood','shade','glow','town','sand','bld','road','case','hwy','hcase','lab','halo']){probe.style.color=`var(--${n})`;C[n]=getComputedStyle(probe).color}
  need=dirty=true;
}
function paint(g,v,w,h,r){
  g.setTransform(1,0,0,1,0,0);g.fillStyle=C.sea;g.fillRect(0,0,w*r,h*r);
  const k=v.k*r;g.setTransform(k,0,0,k,w*r/2-v.x*k,h*r/2-v.y*k);
  const x0=v.x-w/2/v.k,x1=v.x+w/2/v.k,y0=v.y-h/2/v.k,y1=v.y+h/2/v.k;
  const see=b=>b[0]<x1&&b[2]>x0&&b[1]<y1&&b[3]>y0;
  const fill=(l,c)=>{g.fillStyle=c;for(const t of l)if(see(t.b))g.fill(t.q,'evenodd')};
  fill(G.deep,C.deep);fill(G.shoal,C.shoal);
  g.lineJoin=g.lineCap='round';
  g.strokeStyle=C.shoal;g.lineWidth=Math.max(5/v.k,34);g.stroke(G.land[0].q);
  fill(G.land,C.land);fill(G.wood,C.wood);fill(G.shade,C.shade);fill(G.glow,C.glow);fill(G.town,C.town);fill(G.sand,C.sand);
  if(v.k>.16)fill(G.bld,C.bld);
  const st=(l,c,px,m)=>{g.strokeStyle=c;g.lineWidth=Math.max(px/v.k,m);for(const t of l)if(see(t.b))g.stroke(t.q)};
  const z=v.k;
  if(z>.085){if(z>.13)st(G.rt,C.case,1.7,6);st(G.rs,C.case,2.1,11);st(G.rm,C.case,2.8,16)}
  if(z>.13)st(G.rt,C.road,.8,4);
  if(z>.055)st(G.rs,C.road,z<.085?.6:1.1,8.5);
  st(G.rm,C.road,z<.085?1:1.7,13);
  st(G.rh,C.hcase,z<.085?2.2:3.4,19);st(G.rh,C.hwy,z<.085?1.3:2.2,15);
}
function renderBase(){
  const m=1.5,w=Math.ceil(W*m),h=Math.ceil(H*m),r=Math.min(R,w*R>3600?3600/w:R);
  if(!base)base={c:document.createElement('canvas')};
  if(base.c.width!==Math.round(w*r)||base.c.height!==Math.round(h*r)){base.c.width=Math.round(w*r);base.c.height=Math.round(h*r)}
  base.v={...V};base.w=w;base.h=h;base.r=r;paint(base.c.getContext('2d',{alpha:false}),V,w,h,r);need=false;
}
let idle=0,CL=[],FULL=[];
function blit(now){
  if(!base)renderBase();
  const b=base.v,s=V.k/b.k,ok=Math.abs(V.x-b.x)*V.k<W*.25*Math.max(s,.2)&&Math.abs(V.y-b.y)*V.k<H*.25*Math.max(s,.2);
  if(need||!ok||s<.72||s>1.9){renderBase();idle=0}
  else if(s!==1||V.x!==b.x||V.y!==b.y){if(!idle)idle=now;else if(now-idle>160){renderBase();idle=0}dirty=true}
  const v=base.v,q=V.k/v.k*R,w=base.w*q,h=base.h*q;
  g1.setTransform(1,0,0,1,0,0);g1.fillStyle=C.sea;g1.fillRect(0,0,cv.width,cv.height);
  g1.imageSmoothingQuality='high';g1.drawImage(base.c,W*R/2+(v.x-V.x)*V.k*R-w/2,H*R/2+(v.y-V.y)*V.k*R-h/2,w,h);
}
const sx=x=>(x-V.x)*V.k+W/2,sy=y=>(y-V.y)*V.k+H/2;

/* ---------- overlay ---------- */
function trace(p,off,to=1e9){                                   // screen polyline, shifted sideways by off px, cut at length `to` (map metres)
  const a=[];let L=0,px,py;
  for(let i=0;i<p.length;i+=2){
    let x=p[i],y=p[i+1];
    if(i){const d=Math.hypot(x-px,y-py);if(L+d>to){const f=(to-L)/d;a.push(sx(px+(x-px)*f),sy(py+(y-py)*f));break}L+=d;if(d*V.k<1.5&&i<p.length-2)continue}
    a.push(sx(x),sy(y));px=x;py=y;
  }
  if(!off)return a;
  const o=[];for(let i=0;i<a.length;i+=2){const j=Math.max(0,i-2),k=Math.min(a.length-2,i+2),dx=a[k]-a[j],dy=a[k+1]-a[j+1],n=Math.hypot(dx,dy)||1;o.push(a[i]-dy/n*off,a[i+1]+dx/n*off)}
  return o;
}
const path=(g,a)=>{g.beginPath();g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1])};
const DASH={boat:[1,11],fly:[16,11],walk:[1,9]};
function leg(g,l,c,w,al,off,to){
  const a=trace(l.q,off,to);if(a.length<4)return a;
  g.globalAlpha=al;g.lineJoin=g.lineCap='round';path(g,a);
  const d=DASH[l.m],ww=l.m==='walk'?w*.8:w;
  g.setLineDash(d||[]);g.strokeStyle=C.halo;g.lineWidth=ww+4;g.stroke();g.strokeStyle=c;g.lineWidth=ww;g.stroke();g.setLineDash([]);g.globalAlpha=1;return a;
}
function arrows(g,a,c,gap=84){
  let L=gap/2;
  g.strokeStyle=c;g.lineWidth=2.2;
  for(let i=2;i<a.length;i+=2){const x=a[i-2],y=a[i-1],dx=a[i]-x,dy=a[i+1]-y,d=Math.hypot(dx,dy);if(!d)continue;
    while(L<d){const X=x+dx*L/d,Y=y+dy*L/d;if(X>-9&&Y>-9&&X<W+9&&Y<H+9&&d>3){const u=dx/d*3.4,v=dy/d*3.4;g.beginPath();g.moveTo(X-u-v,Y-v+u);g.lineTo(X+u*.6,Y+v*.6);g.lineTo(X-u+v,Y-v-u);g.stroke()}L+=gap}
    L-=d}
}
const boxes=[];
const free=(x0,y0,x1,y1)=>{for(const b of boxes)if(x0<b[2]&&x1>b[0]&&y0<b[3]&&y1>b[1])return false;boxes.push([x0,y0,x1,y1]);return true};
function label(t,x,y,f,c,up){
  g2.font=f;const w=g2.measureText(t).width/2+4,h=parseInt(f.match(/(\d+)px/)[1])*.62;
  if(x<-w||x>W+w||y<-h||y>H+h||!free(x-w,y-h,x+w,y+h))return;
  g2.lineWidth=4;g2.strokeStyle=C.halo;g2.globalAlpha=.85;g2.strokeText(t,x,y);g2.globalAlpha=1;g2.fillStyle=c;g2.fillText(t,x,y);
}
const F='"Barlow Condensed","Arial Narrow",sans-serif';
let pins=[];
function overlay(now){
  const g=g2;g.setTransform(R,0,0,R,0,0);g.clearRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';boxes.length=0;pins=[];
  if(!D)return;
  const ch=P&&CH!=null?P.chapters[CH]:null;
  if(ALL){const id=ch?ch.id:'c1',l=D.players.map(p=>[p,p.chapters.find(c=>c.id===id)]).filter(x=>x[1]);
    l.forEach(([p,c],i)=>{const me=p===P;for(const s of c.stops)for(const e of s.legs||[])if(!me)leg(g,e,p.c,3,.9,(i-(l.length-1)/2)*3.6)});
  }
  if(ch){
    ch.stops.forEach((s,i)=>{if(i!==SEL)for(const e of s.legs||[]){const a=leg(g,e,P.c,SEL<0?5:4,SEL<0?1:.38,0);if(SEL<0)arrows(g,a,P.t)}});
    const s=ch.stops[SEL];
    if(s&&s.legs){let to=1e9;const T=s.legs.reduce((n,e)=>n+e.n,0);if(draw0){const f=Math.min(1,(now-draw0)/Math.min(1600,500+T*.12));to=T*(1-(1-f)**3);if(f<1)dirty=true;else draw0=0}
      for(const e of s.legs){if(to>0)arrows(g,leg(g,e,P.c,7,1,0,to),P.t,70);to-=e.n}}
  }
  // places
  if(POI.size)for(const[c,n,x,y]of D.poi)if(POI.has(c)){const X=sx(x+O),Y=sy(O-y);if(X<-9||Y<-9||X>W+9||Y>H+9)continue;g.fillStyle=C.ink;g.strokeStyle=C.halo;g.lineWidth=2;g.beginPath();g.arc(X,Y,6,0,7);g.fill();g.stroke();boxes.push([X-7,Y-7,X+7,Y+7]);pins.push({X,Y,r:13,n,poi:[x,y]})}
  // pins
  const list=[];
  if(ALL){const id=ch?ch.id:'c1';for(const p of D.players)if(p!==P){const c=p.chapters.find(c=>c.id===id);if(c)c.stops.forEach((s,i)=>s.x!=null&&list.push({p,c,i,s,r:9,X:sx(s.x+O),Y:sy(O-s.y)}))}}
  if(ch)ch.stops.forEach((s,i)=>s.x!=null&&list.push({p:P,c:ch,i,s,r:i===SEL?19:15,X:sx(s.x+O),Y:sy(O-s.y)}));
  for(const a of list){a.ax=a.X;a.ay=a.Y}
  for(let n=0;n<14;n++)for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j];let dx=b.X-a.X,dy=b.Y-a.Y,d=Math.hypot(dx,dy),m=a.r+b.r+2;if(d<m){if(d<.5){dx=Math.cos(j*2.4);dy=Math.sin(j*2.4);d=1}const q=(m-d)/2/d*.7;a.X-=dx*q;a.Y-=dy*q;b.X+=dx*q;b.Y+=dy*q}}
  if(ch&&ch.start){const X=sx(ch.start.x+O),Y=sy(O-ch.start.y);g.fillStyle=C.bg;g.strokeStyle=P.c;g.lineWidth=4;g.beginPath();g.roundRect(X-11,Y-11,22,22,6);g.fill();g.stroke();g.strokeStyle=C.ink;g.lineWidth=2;g.beginPath();g.moveTo(X-6,Y);g.lineTo(X,Y-5.500);g.lineTo(X+6,Y);g.moveTo(X-4,Y-1);g.lineTo(X-4,Y+5);g.lineTo(X+4,Y+5);g.lineTo(X+4,Y-1);g.stroke();boxes.push([X-12,Y-12,X+12,Y+12]);pins.push({X,Y,r:14,n:'Start: '+ch.start.n})}
  for(const a of list)if(Math.hypot(a.X-a.ax,a.Y-a.ay)>4){g.strokeStyle=C.ink;g.lineWidth=1.5;g.beginPath();g.moveTo(a.ax,a.ay);g.lineTo(a.X,a.Y);g.stroke();g.fillStyle=C.ink;g.beginPath();g.arc(a.ax,a.ay,3,0,7);g.fill()}
  list.sort((a,b)=>(a.p===P)-(b.p===P)||(a.i===SEL)-(b.i===SEL));
  if(ch&&ch.stops[SEL]&&ch.stops[SEL].alt)for(const a of ch.stops[SEL].alt){const X=sx(a.x+O),Y=sy(O-a.y);g.fillStyle=C.bg;g.strokeStyle=P.c;g.lineWidth=4;g.beginPath();g.arc(X,Y,8,0,7);g.fill();g.stroke();pins.push({X,Y,r:13,n:a.n});if(V.k>.12)label(a.n,X,Y+19,'600 15px '+F,C.lab)}
  if(ch&&ch.stops[SEL])for(const a of ch.stops[SEL].via||[]){const X=sx(a.x+O),Y=sy(O-a.y);g.fillStyle=P.c;g.strokeStyle=C.halo;g.lineWidth=3;g.beginPath();g.arc(X,Y,9,0,7);g.stroke();g.fill();g.fillStyle=P.t;g.beginPath();g.arc(X,Y,3,0,7);g.fill();pins.push({X,Y,r:14,n:a.n[0].toUpperCase()+a.n.slice(1)});if(V.k>.1)label(a.n[0].toUpperCase()+a.n.slice(1),X,Y+21,'600 16px '+F,C.lab)}
  for(const a of list){const me=a.p===P,big=me&&a.i===SEL;
    if(big&&!calm.matches){const f=now%1800/1800;g.globalAlpha=(1-f)*.5;g.fillStyle=a.p.c;g.beginPath();g.arc(a.X,a.Y,a.r+f*20,0,7);g.fill();g.globalAlpha=1;dirty=true}
    g.fillStyle=a.p.c;g.strokeStyle=C.halo;g.lineWidth=3;g.beginPath();g.arc(a.X,a.Y,a.r,0,7);g.stroke();g.fill();
    if(me){g.fillStyle=a.p.t;g.font=`700 ${big?23:19}px ${F}`;g.fillText(a.s.no,a.X,a.Y+1)}
    boxes.push([a.X-a.r,a.Y-a.r,a.X+a.r,a.Y+a.r]);pins.push({X:a.X,Y:a.Y,r:a.r+6,n:(me?'':a.p.name+': ')+a.s.title,go:a});
  }
  if(play){const X=sx(play.x),Y=sy(play.y);g.fillStyle=C.halo;g.beginPath();g.arc(X,Y,12,0,7);g.fill();g.fillStyle=P.c;g.beginPath();g.arc(X,Y,8,0,7);g.fill()}
  if(HOT&&HOT.t){const X=sx(HOT.x+O),Y=sy(O-HOT.y);g.strokeStyle=C.ink;g.lineWidth=4;g.beginPath();g.arc(X,Y,15,0,7);g.stroke()}
  if(ch&&ch.stops[SEL]&&ch.stops[SEL].end&&ch.stops[SEL].paidH!=='The way home'){const e=ch.stops[SEL].end,X=sx(e.x+O),Y=sy(O-e.y);if(list.every(a=>Math.hypot(a.X-X,a.Y-Y)>20||a.i!==SEL||a.p!==P)){g.fillStyle=C.ink;g.strokeStyle=P.c;g.lineWidth=4;g.beginPath();g.roundRect(X-13,Y-13,26,26,8);g.stroke();g.fill();g.fillStyle=C.bg;g.font='700 20px '+F;g.fillText('$',X,Y+1);boxes.push([X-15,Y-15,X+15,Y+15]);pins.push({X,Y,r:17,n:'Getting paid: '+e.n.replace(/^(the|a) /,'')});if(V.k>.08)label(e.n.replace(/^(the|a) /,''),X,Y+25,'700 17px '+F,C.lab)}}
  // labels
  if(ch&&V.k>.1)for(const s of ch.stops)if(s.x!=null&&s.place)label(s.place,sx(s.x+O),sy(O-s.y)+30,'700 17px '+F,C.lab);
  for(const[n,x,y,t]of D.labels){
    if(t===0&&V.k<.6)label(n,sx(x+O),sy(O-y),`700 ${V.k<.06?19:25}px ${F}`,C.lab);
    if(t===1&&V.k>.05&&V.k<1.2)label(n,sx(x+O),sy(O-y),'700 20px '+F,C.lab);
    if(t===2&&V.k>.085)label(n,sx(x+O),sy(O-y),'600 18px '+F,C.lab);
    if(t===3&&V.k>.1){const X=sx(x+O),Y=sy(O-y);g.font='700 14px '+F;const w=g.measureText(n).width/2+6;if(X>0&&Y>0&&X<W&&Y<H&&free(X-w,Y-10,X+w,Y+10)){g.fillStyle='#17603c';g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.roundRect(X-w,Y-10,w*2,20,4);g.fill();g.stroke();g.fillStyle='#fff';g.fillText(n,X,Y+1)}}
  }
  if(V.k>.35)for(const[n,x,y,t]of D.labels)if(t===4)label(n,sx(x+O),sy(O-y),'500 14px Barlow,sans-serif',C.lab);
  // scale bar, in the game's own miles and feet
  const ft=3.28084,opts=[100,200,500,1000,2640,5280,10560,21120];let o=opts[0];for(const q of opts)if(q/ft*V.k<=130)o=q;
  const b=$('scale');b.lastElementChild.style.width=o/ft*V.k+'px';b.firstElementChild.textContent=o<2640?o+' ft':o/5280+' mi';
}

/* ---------- camera ---------- */
let anim=null,vel=null;
const KMIN=.013,KMAX=2.6,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
function lim(){V.k=cl(V.k,KMIN,KMAX);V.x=cl(V.x,1200,15200);V.y=cl(V.y,1200,20800)}
function fly(x,y,k,ms=900){
  k=cl(k,KMIN,KMAX);vel=null;if(calm.matches||document.hidden){V={x,y,k};anim=null;lim();dirty=true;return}
  const a={...V},d=Math.hypot(x-a.x,y-a.y),t0=performance.now(),hop=Math.min(1.6,d*Math.min(a.k,k)/Math.max(W,400)*.8);
  anim=n=>{const f=Math.min(1,(n-t0)/ms),e=f<.5?4*f**3:1-((-2*f+2)**3)/2;V.x=a.x+(x-a.x)*e;V.y=a.y+(y-a.y)*e;V.k=Math.exp(Math.log(a.k)+(Math.log(k)-Math.log(a.k))*e-hop*Math.sin(Math.PI*e));if(f===1)anim=null};
}
function box(pts,pad=W<500?36:70,max=1.1){
  if(!pts.length)return;let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of pts){a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,y);d=Math.max(d,y)}
  const top=$('lay').offsetTop+$('lay').offsetHeight+30,k=Math.min((W-pad*2)/Math.max(c-a,60),(H-top-pad)/Math.max(d-b,60),max);
  fly((a+c)/2,(b+d)/2-(top-pad)/2/Math.max(k,KMIN),k);
}
const ptsOf=s=>{const o=[];for(const e of s.legs||[])for(let i=0;i<e.q.length;i+=2)o.push([e.q[i],e.q[i+1]]);if(s.x!=null)o.push([s.x+O,O-s.y]);return o};
function fitAll(){const c=P.chapters[CH],o=c.stops.flatMap(ptsOf);if(c.start)o.push([c.start.x+O,O-c.start.y]);box(o)}
function zoom(f,x=W/2,y=H/2){anim=null;const k=cl(V.k*f,KMIN,KMAX),wx=V.x+(x-W/2)/V.k,wy=V.y+(y-H/2)/V.k;V.x=wx-(x-W/2)/k;V.y=wy-(y-H/2)/k;V.k=k;lim();dirty=true}
const ptr=new Map;let moved=0,pinch=0,last=0;
const at=e=>{const b=cv2.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
cv2.addEventListener('pointerdown',e=>{cv2.setPointerCapture(e.pointerId);ptr.set(e.pointerId,at(e));moved=0;anim=null;vel=null;pinch=0;cv2.classList.add('drag')});
const hit=(x,y)=>{for(let i=pins.length-1;i>=0;i--){const p=pins[i];if(Math.hypot(p.X-x,p.Y-y)<p.r)return p}};
cv2.addEventListener('pointermove',e=>{
  const[x,y]=at(e),o=ptr.get(e.pointerId);
  if(!o){const p=hit(x,y);cv2.classList.toggle('hit',!!p);if(p){tip.textContent=p.n;tip.style.left=cl(p.X,90,W-90)+'px';tip.style.top=Math.max(p.Y,70)+'px'}tip.classList.toggle('on',!!p);return}
  ptr.set(e.pointerId,[x,y]);stopPlay();
  if(ptr.size===1){const dx=x-o[0],dy=y-o[1];moved+=Math.hypot(dx,dy);V.x-=dx/V.k;V.y-=dy/V.k;const n=performance.now(),dt=Math.max(1,n-last);last=n;vel=[dx/dt,dy/dt,n];lim();dirty=true}
  else{const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=99;if(pinch)zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d}
});
const up=e=>{
  if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);pinch=0;cv2.classList.remove('drag');
  if(ptr.size)return;if(vel&&(performance.now()-vel[2]>60||calm.matches))vel=null;
  if(moved<6&&e.type==='pointerup'){vel=null;const[x,y]=at(e),p=hit(x,y);if(p&&p.go)open(p.go.p,p.go.p.chapters.indexOf(p.go.c),p.go.i);else if(p){tip.textContent=p.n;tip.style.left=cl(p.X,90,W-90)+'px';tip.style.top=Math.max(p.Y,70)+'px';tip.classList.add('on')}else tip.classList.remove('on')}
};
cv2.addEventListener('pointerup',up);cv2.addEventListener('pointercancel',up);cv2.addEventListener('pointerleave',()=>tip.classList.remove('on'));
cv2.addEventListener('dblclick',e=>{const[x,y]=at(e);if(!hit(x,y))zoom(1.8,x,y)});
cv2.addEventListener('wheel',e=>{e.preventDefault();stopPlay();const[x,y]=at(e);zoom(Math.exp(-e.deltaY*(e.deltaMode?.05:e.ctrlKey?.011:.0022)),x,y)},{passive:false});
cv2.addEventListener('keydown',e=>{const s=90/V.k,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(m){V.x+=m[0];V.y+=m[1];lim();dirty=true;e.preventDefault()}else if(e.key==='+'||e.key==='=')zoom(1.4);else if(e.key==='-')zoom(1/1.4)});
$('zi').onclick=()=>zoom(1.6);$('zo').onclick=()=>zoom(1/1.6);$('fit').onclick=()=>{SEL>=0?box(ptsOf(P.chapters[CH].stops[SEL])):fitAll()};
$('full').onclick=()=>{app.classList.toggle('big')};

/* ---------- loop ---------- */
let pt=0;
function tick(n){
  const dt=Math.min(50,n-pt);pt=n;
  if(anim){anim(n);dirty=true}
  if(vel&&!ptr.size){const f=Math.exp(-dt/260);V.x-=vel[0]*dt/V.k;V.y-=vel[1]*dt/V.k;vel[0]*=f;vel[1]*=f;lim();dirty=true;if(Math.hypot(vel[0],vel[1])<.02)vel=null}
  if(play)step(dt);
  if(dirty&&base!==undefined&&G.land){dirty=false;blit(n);overlay(n)}
  requestAnimationFrame(tick);
}
const size=()=>{W=stage.clientWidth;H=stage.clientHeight;R=Math.min(2,devicePixelRatio||1);for(const c of[cv,cv2]){c.width=W*R;c.height=H*R}$('full').hidden=innerWidth>699;need=dirty=true};new ResizeObserver(size).observe(stage);

/* ---------- ride along ---------- */
function stopPlay(){if(play){play=null;const b=$('ride');if(b)b.textContent='Ride along';dirty=true}}
function ride(){
  if(play)return stopPlay();
  const c=P.chapters[CH],from=Math.max(0,SEL),q=[];c.stops.forEach((s,i)=>{if(i>=from)for(const e of s.legs||[])q.push([i,e])});if(!q.length)return;
  open(P,CH,q[0][0],true);play={q,j:0,d:0,hold:0,x:q[0][1].q[0],y:q[0][1].q[1]};fly(play.x,play.y,q[0][1].n<900?.5:.24,700);const b=$('ride');if(b)b.textContent='Stop';
}
function step(dt){
  if(anim){dirty=true;return}
  if(play.hold>0){play.hold-=dt;dirty=true;return}
  const[i,e]=play.q[play.j],v=e.n/cl(e.n/330,1.6,15);play.d+=v*dt/1000;
  let L=0,p=e.q,k=2;for(;k<p.length;k+=2){const d=Math.hypot(p[k]-p[k-2],p[k+1]-p[k-1]);if(L+d>=play.d){const f=(play.d-L)/d;play.x=p[k-2]+(p[k]-p[k-2])*f;play.y=p[k-1]+(p[k+1]-p[k-1])*f;break}L+=d}
  if(k>=p.length){play.x=p[p.length-2];play.y=p[p.length-1];play.j++;play.d=0;const nx=play.q[play.j];if(!nx)return stopPlay();if(nx[0]!==i){play.hold=1500;const keep=play;open(P,CH,nx[0],true);play=keep;const b=$('ride');if(b)b.textContent='Stop'}}
  const f=1-Math.exp(-dt/220);V.x+=(play.x-V.x)*f;V.y+=(play.y-V.y)*f;dirty=true;
}

/* ---------- panel ---------- */
const IC={left:'M18 21V12a5 5 0 0 0-5-5H5M9 3 5 7l4 4',right:'M8 21V12a5 5 0 0 1 5-5h8M17 3l4 4-4 4',sleft:'M17 21V13L8 5M8 11V5h6',sright:'M9 21V13l9-8M12 5h6v6',straight:'M13 21V4M7 10l6-6 6 6',uturn:'M8 21V9a5 5 0 0 1 10 0v7M14 13l4 4 4-4',hwy:'M6 21 10 4M20 21 16 4M13 6v3M13 12v3M13 18v2',exit:'M9 21V4M9 14c0-5 8-3 8-9M13 8l4-4 4 4',start:'M13 13m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0',end:'M8 22V4h11l-3 4 3 4H8',boat:'M4 15h18l-3 6H7zM13 15V4l6 8h-6',fly:'M3 14l20-9-6 17-4-7zM13 15l10-10',walk:'M13 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 8v6l4 7M13 14l-4 7M8 12l5-3 4 3'};
const dist=m=>{const f=m*3.28084;return f<1000?Math.round(f/50)*50+' ft':(f/5280).toFixed(f<52800?1:0)+' mi'};
const key=i=>P.id+'-'+P.chapters[CH].id+'-'+i;
function who(){
  $('who').innerHTML=D.players.map((p,i)=>`<button aria-pressed="${p===P}" data-i="${i}" style="--c:${esc(p.c)};--t:${esc(p.t)}"><i>${esc(p.name==='Alan'?'Al':p.name==='Alex'?'Ax':p.name[0])}</i>${esc(p.name)}</button>`).join('');
  $('ch').innerHTML=P.chapters.map((c,i)=>`<button role="tab" aria-selected="${i===CH}" data-i="${i}">${esc(c.short)}</button>`).join('');
  document.documentElement.style.setProperty('--p',P.c);document.documentElement.style.setProperty('--pt',P.t);
}
const nameOf=id=>D.players.find(p=>p.id===id)?.name||id;
const dlBtn=(u,n,t)=>`<button class="dl" data-dl="${esc(u)}" data-n="${esc(n)}">${esc(t)}</button>`;
function clipHtml(x){return`<figure class="clip"><video data-v="${esc(x.id)}" controls playsinline preload="none" poster="${esc(x.img||'')}" src="${esc(x.u||'clips/'+x.id+'.mp4')}"></video><figcaption><b>${esc(x.title)}</b><span class="pay">${esc(x.pay)}</span>${x.p!==P.id?`<span class="mt">${esc(nameOf(x.p))}'s recording of this job.</span>`:''}${x.note?`<span class="mt">${esc(x.note)}.</span>`:''}<span class="mt">${esc(x.when)}, ${Math.round(x.sec)} seconds</span>${dlBtn(x.u||'clips/'+x.id+'.mp4',x.full||x.id+'.mp4','Download clip')}${x.file?pathHtml(x.file,'Source recording, from '+x.tc):''}</figcaption></figure>`}
/* where a recording sits on the shared drive */
const pathHtml=(f,l)=>`<div class="path"><span class="mt">${esc(l)}</span><code>${esc(f)}</code><button class="cp" data-cp="${esc((D.root||'')+f)}">Copy full path</button></div>`;
async function copy(b){const t=b.textContent;try{await navigator.clipboard.writeText(b.dataset.cp);b.textContent='Copied'}catch{const r=document.createRange();r.selectNodeContents(b.previousElementSibling);const s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Path selected. Copy it now.'}setTimeout(()=>{if(b.isConnected)b.textContent=t},2500)}
/* footage state of one shot: clip, film (shot, file still to come) or need */
const auto=(p,c,i)=>CL.some(x=>x.stops.includes(p.id+'-'+c.id+'-'+(i+1)))?'clip':c.stops[i].up?'film':'need';
/* team check-offs: a shot somebody ticked as recorded, whose clip isn't on the site yet ('mark' counts as having footage) */
const HAVE=new Map(),HBUSY=new Set(),HLOCAL=!window.claude?.use;let HDB=null,HST=HLOCAL?'ok':'wait';
const stOf=(p,c,i)=>{const a=auto(p,c,i);return a==='need'&&HAVE.has(p.id+'-'+c.id+'-'+(i+1))?'mark':a};
const hvBox=(k,t='We have it')=>`<label class="hv"><input type="checkbox" data-have="${esc(k)}"${HAVE.has(k)?' checked':''}${HST==='ok'?'':' disabled'}><span>${esc(t)}</span></label>`;
const hvNote=()=>HLOCAL?'The team\'s check-offs from the private map are copied here each time the site is updated. A box you tick or untick here saves in this browser only.':HST==='ok'?'Check-offs are shared with everyone who can open this map.':HST==='wait'?'Loading the team\'s check-offs…':HST==='ro'?'You can see the team\'s check-offs, but your access to this map doesn\'t let you change them.':'The team\'s check-offs can\'t be reached right now, so they can\'t be changed.';
const stopAt=k=>{const[a,b,n]=String(k).split('-'),c=D.players.find(x=>x.id===a)?.chapters.find(x=>x.id===b);return c?.stops[+n-1]};
function hvKey(id,v){const s=stopAt(id);if(!v||!v.t||(s&&s.title===v.t))return id;const p=D.players.find(x=>x.id===(v.p||String(id).split('-')[0]));if(p)for(const c of p.chapters){const i=c.stops.findIndex(x=>x.title===v.t);if(i>=0)return p.id+'-'+c.id+'-'+(i+1)}return id}
const hvRec=(k,on)=>({have:on,at:Date.now(),t:stopAt(k)?.title||'',p:String(k).split('-')[0]});
let TEAM=new Map(),MINE={};
function hvMerge(){HAVE.clear();for(const[k,v]of TEAM)HAVE.set(k,v);for(const[id,v]of Object.entries(MINE)){if(!v||typeof v!=='object')continue;const k=hvKey(id,v);v.have===true?HAVE.set(k,{...v,id}):HAVE.delete(k)}}
const segLbl=f=>{const c=P.chapters[CH],n=tally(P,[c]);return f==='all'?'All '+c.stops.length:f==='have'?'Has footage '+n.have:'Still needed '+n.need};
const tlText=()=>{const t=tally(P);return`${P.name} in every chapter: ${t.have} with footage, ${t.need} still needed.`};
const tally=(p,cs=p.chapters)=>{const n={have:0,need:0};for(const c of cs)c.stops.forEach((s,i)=>n[stOf(p,c,i)==='need'?'need':'have']++);return n};
let FILT=['have','need'].includes(store.get('leonida-filter'))?store.get('leonida-filter'):'all';
function routeHtml(){
  const c=P.chapters[CH],n=tally(P,[c]),t=tally(P),show=c.stops.map((s,i)=>[s,i,stOf(P,c,i)]).filter(([,,k])=>FILT==='all'||(FILT==='need')===(k==='need'));
  return`<div class="seg" role="group" aria-label="Filter shots by footage">${['all','have','need'].map(k=>`<button data-f="${k}" aria-pressed="${FILT===k}">${segLbl(k)}</button>`).join('')}</div>
  <p class="mt" data-tl>${esc(tlText())}</p>
  ${show.length?`<ol class="stops${FILT==='all'?'':' cut'}">${show.map(([s,i,k])=>{const v=clipsFor(key(i+1)),f=v.filter(x=>x.file);return`<li class="${done.has(key(i))?'done':''}"><button data-s="${i}"><span class="n ${s.x==null?'any':''}">${esc(s.no)}</span><span><span class="tt">${esc(s.title)}</span><span class="mt">${s.pay?`<span class="pay">${esc(s.pay)}</span> · `:''}${esc(s.where||'Anywhere')} · ${k==='need'||k==='mark'?`<span data-hs="${esc(key(i+1))}"${k==='mark'?' class="pay"':''}>${k==='mark'?'Checked off, we have it':'Still needed'}</span>`:`<span class="pay">${k==='film'?'Filmed, clip to come':(noPay(v)?'Clip, no payout':'Payout on video')+(v.every(x=>x.p!==P.id)?`, ${esc([...new Set(v.map(x=>nameOf(x.p)))].join(' and '))}\'s clip`:'')}</span>`}</span></span></button>${k==='need'||k==='mark'?hvBox(key(i+1)):''}${f.length?`<div class="paths">${f.map(x=>`<p><b>${esc(x.title)}</b>, from ${esc(x.tc)}<code>${esc(x.file)}</code></p>`).join('')}</div>`:k==='film'&&s.up.by?`<div class="paths"><p><b>${esc(s.up.by)}</b><code>${esc(s.up.t)}</code></p></div>`:''}</li>`}).join('')}</ol>`:`<p class="none">${FILT==='need'?'Every shot in this chapter has footage.':'No shots in this chapter have footage yet.'}</p>`}`;
}
/* every paid moment of one person, back to back, with a jump list */
function fullHtml(){
  const f=FULL.find(x=>x.p===P.id);if(!f)return'';const paid=!noPay(CL.filter(x=>x.p===P.id)),by=new Map(CL.map(x=>[x.id,x]));
  return`<h3>${paid?`All of ${esc(P.name)}'s money, back to back`:`${esc(P.name)}'s full-length video`}</h3>
  ${paid?'':`<p class="mt" style="margin-bottom:8px">${esc(P.name)} never gets paid in the recordings we have, so this shows the work and the balance.</p>`}
  <figure class="clip" id="longvid"><video data-v="${esc(f.poster)}" controls playsinline preload="none" poster="${esc(by.get(f.poster)?.img||'')}" src="${esc(f.src)}"></video><figcaption><span class="mt">${f.seg.length} moments, ${ms(Math.round(f.sec))}. Game sound only.</span>${dlBtn(f.src,f.name,'Download full-length video')}${document.querySelector('meta[name=route-videos]')?dlBtn('',P.name+'-route-with-stand-ins.mp4','Download every stop, stand-ins included'):''}
  <details><summary>Jump to a moment</summary><ol class="jump">${f.seg.map(s=>{const x=by.get(s.id);return`<li><button data-t="${s.t}"><em>${ms(Math.floor(s.t))}</em><span>${esc(x.title)}<b>${esc(x.pay)}</b></span></button></li>`}).join('')}</ol></details></figcaption></figure>`;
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
const ms=t=>(t>=3600?Math.floor(t/3600)+':'+String(Math.floor(t%3600/60)).padStart(2,'0'):Math.floor(t/60))+':'+String(t%60).padStart(2,'0');
function noPay(v){return v.every(x=>x.kind==='none')}
function clipsFor(k){return k?CL.filter(x=>x.stops.includes(k)):CL.filter(x=>x.p===P.id&&x.c===P.chapters[CH].id)}
function listView(){
  const c=P.chapters[CH],far=c.stops.flatMap(s=>s.legs||[]).reduce((n,e)=>n+e.n,0);
  xclear();panel.innerHTML=`<h2>${esc(c.title)}</h2><p class="intro" style="margin-top:8px">${esc(c.intro)}</p>
  <div class="row"><button class="btn pri" id="ride">Ride along</button>${far?`<span class="mt">${dist(far)} from start to finish</span>`:''}</div>
  ${c.start?`<p class="mt" style="margin-top:12px">Starts at ${esc(c.start.n)}.</p>`:''}
  ${fullHtml()}
  <h3>The route</h3>${D.root?'<p class="mt" style="margin-bottom:8px">File paths start in the Gaming folder on the shared drive.</p>':''}<div id="route">${routeHtml()}</div>
  ${clipsFor().length?`<h3 id="paid">${noPay(clipsFor())?'On camera':'Payouts on camera'}</h3><p class="mt">Raw gameplay from ${esc(P.name)}'s own recordings, with game sound only.${noPay(clipsFor())?(noPay(CL.filter(x=>x.p===P.id))?` ${esc(P.name)} never gets paid in what we have, so these show the work and the balance.`:' We have no payout on camera for this chapter, so this shows the balance.'):''}</p>${clipsFor().map(clipHtml).join('')}`:''}
  <p class="src" style="margin-top:22px">${esc(D.note)}</p>`;
}
const nearHtml=s=>`<div class="near"><b>Closest footage</b>${esc(s.near)}${(s.nearF||[]).map(f=>pathHtml(f,'Recording')).join('')}</div>`;
function stopView(){
  const c=P.chapters[CH],s=c.stops[SEL],i=SEL;
  let dn=0;
  const way=(g,h,t)=>{const L=(s.legs||[]).filter(e=>(e.g||0)===g);if(!L.length)return'';return`<h3>${esc(h)}, ${dist(L.reduce((n,e)=>n+e.n,0))}</h3>${t?`<p>${esc(t)}</p>`:''}<ol class="dir">${L.flatMap(e=>e.dirs||[]).map(d=>`<li${d.k==='end'?' class="way"':''}><button data-d="${dn++}"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="${IC[d.k]||IC.straight}"/></svg><span>${esc(d.t)}</span><em>${d.d?dist(d.d):''}</em></button></li>`).join('')}</ol>`};
  const there=way(0,'Getting there'),paid=way(1,s.paidH||'Cash in',s.paidT);
  const vids=clipsFor(key(i+1));
  const facts=[['Where',s.where],['Play as',s.as],['Unlocks',s.unlock],['Best time',s.time],['Bring',s.bring],['Type',s.type],['Our footage',s.foot]].filter(x=>x[1]);
  xclear();panel.innerHTML=`<button class="back" id="back">‹ ${esc(c.title)}</button>
  <h2>${esc(s.no)}. ${esc(s.title)}</h2>
  <p style="margin:8px 0 0">${esc(s.text)}</p>
  ${s.tag?`<p class="mt">${esc(s.tag)}.</p>`:''}
  ${s.pay?`<div class="money">${esc(s.pay)}</div>`:''}
  ${s.shows?`<h3>When the money shows</h3><p>${esc(s.shows)}</p>`:''}
  ${vids.length?`<h3>${noPay(vids)?'Watch it happen':'Watch it get paid'}</h3>${vids.map(clipHtml).join('')}`:s.up?`<div class="note"><b>Filmed, clip to come</b>${esc(s.up.d)}${s.up.by?`<span class="mt">${esc(s.up.by)} as ${esc(s.up.t)}</span>`:''}</div>`:`<div class="note" data-hk="${esc(key(i+1))}"><b class="ht">${HAVE.has(key(i+1))?'Checked off':'Still needed'}</b><span class="hl">${HAVE.has(key(i+1))?'Someone on the team has this shot. Its clip isn\'t on the site yet.':'Nobody on the team has recorded this one.'}</span>${hvBox(key(i+1),'We have this shot')}<span class="mt" data-hnote>${esc(hvNote())}</span>${s.near?nearHtml(s):''}</div>`}
  ${xsHtml(key(i+1))}
  ${s.notes?`<h3>More on our footage</h3><p>${esc(s.notes)}</p>${(s.noteF||[]).map(f=>pathHtml(f,'Recording')).join('')}`:''}
  <dl class="facts">${facts.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
  ${s.conf?`<div class="note"><b>${esc(s.conf[0])}</b>${esc(s.conf[1])}</div>`:''}
  ${there}
  ${s.steps&&s.steps.length?`<h3>What to do</h3><ol class="do">${s.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}
  ${paid}
  ${s.detail?`<h3>What guides say it pays</h3><p>${esc(s.detail)}</p>`:''}
  ${s.watch?`<div class="note"><b>Watch out</b>${esc(s.watch)}</div>`:''}
  ${s.alt&&s.alt.length?`<h3>${esc(s.altT||'Other places that work')}</h3><p>${s.alt.map(a=>esc(a.n)).join(', ')}. They're the open circles on the map.</p>`:''}
  <div class="row" style="margin-top:20px"><button class="btn" id="prev" ${i?'':'hidden'}>Previous</button><button class="btn pri" id="next">${i<c.stops.length-1?'Next stop':'Back to the list'}</button><button class="btn" id="tick" aria-pressed="${done.has(key(i))}">${done.has(key(i))?'Done ✓':'Mark as done'}</button><button class="btn" id="ride">Ride along</button></div>
  ${s.src&&s.src.length?`<h3>Guides this came from</h3><p class="src">${s.src.map(u=>{let h=u;try{const q=new URL(u);h=q.hostname.replace('www.','')}catch{return''}return h}).filter((h,n,A)=>h&&A.indexOf(h)===n).map(esc).join(', ')}.</p>`:''}`;
  xmount();
}
function open(p,c,s,quiet){
  const np=p!==P||c!==CH;P=p;CH=cl(c,0,p.chapters.length-1);SEL=s??-1;HOT=null;if(!quiet)stopPlay();
  who();SEL>=0?stopView():listView();panel.scrollTop=0;dirty=true;
  const st=P.chapters[CH].stops[SEL];
  if(!quiet){draw0=st&&st.legs&&!calm.matches?performance.now():0;if(st&&ptsOf(st).length)box(ptsOf(st));else if(SEL<0)fitAll()}
  const h='#'+P.id+'-'+P.chapters[CH].id+(SEL>=0?'-'+(SEL+1):'');if(location.hash!==h)try{history.replaceState(null,'',h)}catch{}
}
$('who').onclick=e=>{const b=e.target.closest('button');if(b){const p=D.players[b.dataset.i],id=P.chapters[CH].id,j=p.chapters.findIndex(c=>c.id===id);open(p,Math.max(0,j))}};
$('ch').onclick=e=>{const b=e.target.closest('button');if(b)open(P,+b.dataset.i)};
panel.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const c=P.chapters[CH];
  if(b.dataset.dl)return save(b);if(b.dataset.cp)return copy(b);
  if(b.dataset.f){FILT=b.dataset.f;store.set('leonida-filter',FILT);$('route').innerHTML=routeHtml();return $('route').querySelector(`[data-f=${FILT}]`).focus()}
  if(b.dataset.t){const v=$('longvid').querySelector('video');v.currentTime=+b.dataset.t;v.play().catch(()=>{});return v.scrollIntoView({block:'nearest'})}
  if(b.dataset.s)return open(P,CH,+b.dataset.s);
  if(b.dataset.d){const L=c.stops[SEL].legs,d=[0,1].flatMap(g=>L.filter(l=>(l.g||0)===g)).flatMap(l=>l.dirs||[])[b.dataset.d];HOT={...d,t:1};stopPlay();return fly(d.x+O,O-d.y,Math.max(.7,Math.min(V.k,1.2)))}
  if(b.id==='back')open(P,CH);
  if(b.id==='prev')open(P,CH,SEL-1);
  if(b.id==='next')SEL<c.stops.length-1?open(P,CH,SEL+1):open(P,CH);
  if(b.id==='ride')ride();
  if(b.id==='tick'){const k=key(SEL);done.has(k)?done.delete(k):done.add(k);store.set('leonida-done',[...done]);b.textContent=done.has(k)?'Done ✓':'Mark as done';b.setAttribute('aria-pressed',done.has(k))}
};
function chips(){$('lay').innerHTML=[['*','Everyone'],...D.cats].map(([k,n])=>`<button class="chip" data-k="${esc(k)}" aria-pressed="${k==='*'?ALL:POI.has(k)}">${esc(n)}</button>`).join('')}
$('lay').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;if(k==='*')ALL=!ALL;else POI.has(k)?POI.delete(k):POI.add(k);chips();dirty=true};
const q=$('q'),res=$('res');
q.oninput=()=>{
  const t=q.value.trim().toLowerCase();res.innerHTML='';if(t.length<2)return;const o=[];
  D.players.forEach((p,a)=>p.chapters.forEach((c,b)=>c.stops.forEach((s,i)=>{if((s.title+' '+(s.where||'')).toLowerCase().includes(t))o.push({h:s.title,s:c.title,go:()=>open(p,b,i),r:p===P?0:1})})));
  for(const[c,n,x,y]of D.poi)if(n.toLowerCase().includes(t))o.push({h:n.split(',')[0],s:n.split(',').slice(1).join(',').trim()||'Place',go:()=>{HOT={x,y,t:1};fly(x+O,O-y,.8)},r:2});
  o.sort((a,b)=>a.r-b.r);for(const r of o.slice(0,12)){const l=document.createElement('li'),b=document.createElement('button'),m=document.createElement('small');b.textContent=r.h;m.textContent=r.s;b.append(m);b.onclick=()=>{res.innerHTML='';q.value='';r.go()};l.append(b);res.append(l)}
  if(!o.length){const l=document.createElement('li');l.textContent='Nothing found. Try a place, a job or a district.';l.style.padding='10px';res.append(l)}
};
q.onkeydown=e=>{if(e.key==='Escape'){q.value='';res.innerHTML=''}if(e.key==='Enter')res.querySelector('button')?.click()};
/* ---------- extra footage: stand-ins from online and unused clips of ours, kept on a page of their own ---------- */
let XS=[],XE=[],XEMB=null;const XL=document.querySelector('meta[name=extra-footage]')?.content||'',XLIVE=!!window.claude?.use;
const xFor=k=>XS.filter(x=>x.for.includes(k));
async function xembed(el,input){try{const em=await claude.use('embed');if(!em?.render||!el.isConnected)return null;const h=await em.render(el,{server:'Artifacts',tool:'render_artifact',input:input?{slug:XL,input}:{slug:XL}});if(!el.isConnected){h?.remove?.();return null}return h}catch(e){return null}}
function xclear(){for(const h of XE)try{h?.remove?.()}catch{}XE=[]}
async function xmount(){if(!XLIVE)return;for(const el of panel.querySelectorAll('.xs[data-x]')){const h=await xembed(el,{only:el.dataset.x});if(h)XE.push(h)}}
function xsHtml(k){
  const v=xFor(k);if(!v.length||!XL)return'';const web=v.filter(x=>x.kind==='web'),own=v.filter(x=>x.kind==='own');
  const one=x=>XLIVE?`<div class="xs" data-x="${esc(x.id)}" title="${esc(x.event)}"><a href="${esc(XL)}">Open this clip in Extra footage</a></div>`
   :`<figure class="clip"><video controls playsinline preload="none" poster="extra/clips/${esc(x.id)}.jpg" src="extra/clips/${esc(x.id)}.mp4"></video><figcaption><b>${esc(x.event)}</b><span class="pay">${esc(x.pay)}</span><span class="mt">${x.kind==='web'?`From "${esc(x.src.v)}"${x.src.by?` by ${esc(x.src.by)}`:''}, ${x.src.on?esc(x.src.on):`Internet Archive item ${esc(x.src.item)}`}, ${esc(x.src.at)}.`:`${esc(x.src.rec)}, at ${esc(x.src.tc)}.`}</span>${x.kind==='own'?pathHtml(x.src.path,'Recording'):''}${dlBtn('extra/clips/'+x.id+'.mp4',x.name,'Download clip')}</figcaption></figure>`;
  return(own.length?`<h3>More from our recordings</h3><p class="mt xin">Money moments of ours that the clips above don't use yet. They're also on the Extra footage page.</p>${own.map(one).join('')}`:'')
   +(web.length?`<h3>Stand-in footage from online</h3><p class="mt xin">Not our cast. Somebody else's playthrough of the same job, ${CL.some(c=>c.stops.includes(k))?'kept for comparison with ours':'kept until the team records it'}. All stand-ins are on the Extra footage page.</p>${web.map(one).join('')}`:'');
}
const xv=$('xtra');
function showExtra(){hideNeed();stopPlay();
  if(!xv.firstChild){const o=XS.filter(x=>x.kind==='own').length;xv.innerHTML=`<div class="nw"><button class="back" data-back>‹ Back to the map</button><h1 tabindex="-1">Extra footage</h1>
  <p class="intro">${XS.length} money clips no stop uses yet: ${XS.length-o} stand-ins from other people's playthroughs online, and ${o} from our own recordings. Each one says what happens, what it pays, which shot it could fill and where it came from.</p><div id="xemb" title="Extra footage"><a href="${esc(XL)}">Open the Extra footage page</a></div></div>`;
   if(XLIVE)xembed($('xemb')).then(h=>XEMB=h)}
  xv.hidden=false;$('app').inert=true;xv.scrollTop=0;xv.querySelector('h1').focus({preventScroll:true})}
function hideExtra(){if(xv.hidden)return;xv.hidden=true;$('app').inert=!np.hidden}
xv.onclick=e=>{const b=e.target.closest('button');if(b&&'back'in b.dataset)location.hash=P.id+'-'+P.chapters[CH].id+(SEL>=0?'-'+(SEL+1):'')};
xv.onkeydown=e=>{if(e.key==='Escape')xv.querySelector('[data-back]').click()};
$('goextra').onclick=()=>{if(XLIVE)location.hash='extra';else location.href=XL};

/* ---------- needed shots ---------- */
const np=$('need');let NW='',SEEN=0;
function needView(){
  const ps=D.players.map(p=>({p,l:p.chapters.map(c=>({c,s:c.stops.map((s,i)=>[s,i]).filter(([s,i])=>auto(p,c,i)==='need')})).filter(x=>x.s.length)})).map(x=>({...x,n:tally(x.p).need})),all=ps.reduce((n,x)=>n+x.n,0),film=D.players.reduce((n,p)=>n+p.chapters.reduce((m,c)=>m+c.stops.filter(s=>s.up).length,0),0);
  const np0=D.players.reduce((n,p)=>n+p.chapters.reduce((m,c)=>m+c.stops.filter((s,i)=>{const v=CL.filter(x=>x.stops.includes(p.id+'-'+c.id+'-'+(i+1)));return v.length&&noPay(v)}).length,0),0);
  if(!ps.some(x=>x.p.id===NW))NW='';
  np.innerHTML=`<div class="nw"><button class="back" data-back>‹ Back to the map</button><h1 tabindex="-1">Needed shots</h1>
  <p class="intro"><span data-nc="all">${esc(ncText('all'))}</span><span data-nc="mk">${esc(ncText('mk'))}</span>${(n=>n?` ${n} of them have stand-in footage from online for now: open the shot to watch it.`:'')(ps.reduce((m,x)=>m+x.l.reduce((k,c)=>k+c.s.filter(([s,i])=>xFor(x.p.id+'-'+c.c.id+'-'+(i+1)).some(y=>y.kind==='web')).length,0),0))}${film?` ${film} more ${film===1?"is filmed and waiting for its video file, so it isn't":"are filmed and waiting for their video files, so they aren't"} listed.`:''}${np0?` Another ${np0} ${np0===1?'has':'have'} a clip that doesn't show the money.`:''}</p>
  <p class="mt hvn" data-hnote>${esc(hvNote())}</p>
  <div class="np" role="group" aria-label="Show one player">${[{p:{id:'',name:'Everyone'},n:all},...ps].map(({p,n})=>`<button data-w="${esc(p.id)}" aria-pressed="${NW===p.id}" style="--c:${esc(p.c||'var(--ink)')};--t:${esc(p.t||'var(--bg)')}">${esc(p.name)} <b data-nc="${p.id?'p:'+esc(p.id):'n'}">${n}</b></button>`).join('')}</div>
  ${ps.filter(x=>!NW||x.p.id===NW).map(({p,l,n})=>`<section style="--p:${esc(p.c)};--pt:${esc(p.t)}"><h2>${esc(p.name)}<span data-nc="h:${esc(p.id)}">${n} ${n===1?'shot':'shots'}</span></h2>${l.length?l.map(({c,s})=>`<h3>${esc(c.title.split(', ').pop())}</h3><ul>${s.map(([s,i])=>`<li${HAVE.has(p.id+'-'+c.id+'-'+(i+1))?' class="had"':''}><div><b class="tt">${esc(s.title)}</b><p>${esc(s.text)}</p>${s.near?nearHtml(s):''}${xFor(p.id+'-'+c.id+'-'+(i+1)).filter(x=>x.kind==='web').length?'<span class="xt">Stand-in from online on this stop</span>':''}</div><div class="nf"><span class="pay">${esc(s.pay||s.type)}</span><span class="mt">${esc(s.where||'Anywhere')}</span>${s.tag?`<span class="mt">${esc(s.tag)}</span>`:''}</div><div class="na">${hvBox(p.id+'-'+c.id+'-'+(i+1))}<button class="btn" data-go="${esc(p.id)}-${esc(c.id)}-${i+1}">Show on map</button></div></li>`).join('')}</ul>`).join(''):'<p class="none">Every shot has footage.</p>'}</section>`).join('')}</div>`;
}
function ncText(k){
  const pp=D.players,need=p=>tally(p).need,mk=pp.reduce((n,p)=>n+p.chapters.reduce((m,c)=>m+c.stops.filter((s,i)=>stOf(p,c,i)==='mark').length,0),0),all=pp.reduce((n,p)=>n+need(p),0);
  if(k==='all')return`${all} ${all===1?'shot':'shots'} nobody on the team has footage for yet.`;
  if(k==='mk')return mk?` ${mk} more ${mk===1?'is':'are'} checked off as recorded and ${mk===1?'waits':'wait'} for a clip, shown faded below.`:'';
  if(k==='n')return String(all);
  const p=pp.find(x=>x.id===k.slice(2));if(!p)return'';const n=need(p);return k[0]==='p'?String(n):`${n} ${n===1?'shot':'shots'}`;
}
function paintHave(){
  if(!D)return;
  for(const b of document.querySelectorAll('input[data-have]')){const k=b.dataset.have,m=HAVE.has(k);if(b.checked!==m)b.checked=m;b.disabled=HST!=='ok';const li=b.closest('.nw li');if(li)li.classList.toggle('had',m)}
  for(const e of document.querySelectorAll('[data-hs]')){const m=HAVE.has(e.dataset.hs);e.textContent=m?'Checked off, we have it':'Still needed';e.classList.toggle('pay',m)}
  for(const e of document.querySelectorAll('[data-hk]')){const m=HAVE.has(e.dataset.hk);e.querySelector('.ht').textContent=m?'Checked off':'Still needed';e.querySelector('.hl').textContent=m?'Someone on the team has this shot. Its clip isn\'t on the site yet.':'Nobody on the team has recorded this one.'}
  for(const e of document.querySelectorAll('[data-hnote]'))e.textContent=hvNote();
  $('goneed').lastElementChild.textContent=ncText('n');
  const r=$('route');if(r&&P){for(const b of r.querySelectorAll('.seg button'))b.textContent=segLbl(b.dataset.f);const m=r.querySelector('[data-tl]');if(m)m.textContent=tlText()}
  for(const e of np.querySelectorAll('[data-nc]'))e.textContent=ncText(e.dataset.nc);
}
function toast(t){let e=$('toast');if(!e){e=document.createElement('div');e.id='toast';e.setAttribute('role','status');document.body.append(e)}e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),5000)}
async function toggleHave(k,on){
  if(HST!=='ok'||HBUSY.has(k)||on===HAVE.has(k))return paintHave();
  const was=HAVE.get(k),v=hvRec(k,true);
  if(HLOCAL){if(on===TEAM.has(k))delete MINE[k];else MINE[k]=hvRec(k,on);store.set('leonida-have',MINE);hvMerge();return paintHave()}
  on?HAVE.set(k,{...v,id:k}):HAVE.delete(k);paintHave();
  HBUSY.add(k);
  try{const d=HDB.collection('have').doc(on?k:(was?.id||k));on?await d.set(v):await d.delete()}
  catch(e){was?HAVE.set(k,was):HAVE.delete(k);if(e?.code==='invalid_argument'||e?.code==='not_granted'){HST='ro';toast('Your access to this map lets you see check-offs, not change them.')}else if(e?.code==='revoked'){HST='off';toast('The team\'s check-offs can\'t be reached right now.')}else toast('That check-off didn\'t save. Try again.');paintHave()}
  finally{HBUSY.delete(k)}
}
function haveInit(){
  if(HLOCAL){const o=store.get('leonida-have',{});MINE=o&&typeof o==='object'&&!Array.isArray(o)?o:{};hvMerge();paintHave();
    fetch('have.json').then(r=>r.ok?r.json():{}).then(o=>{TEAM=new Map();for(const[id,v]of Object.entries(o?.have||{}))if(v&&v.have===true)TEAM.set(hvKey(id,v),{...v,id})}).catch(()=>{}).finally(()=>{hvMerge();paintHave()});return}
  const t=setTimeout(()=>{if(HST==='wait'){HST='off';paintHave()}},10000);
  claude.use('db').then(db=>{
    if(!db){clearTimeout(t);HST='off';return paintHave()}HDB=db;
    db.collection('have').onSnapshot(s=>{
      if(s.metadata.fromCache&&HST==='wait'&&s.empty)return;
      if(!s.metadata.fromCache)clearTimeout(t);
      HAVE.clear();for(const d of s.docs){const v=d.data();if(v&&v.have===true)HAVE.set(hvKey(d.id,v),{have:true,at:+v.at||0,t:String(v.t||''),p:String(v.p||''),id:d.id})}
      if(HST==='wait'||HST==='off')HST='ok';paintHave();
    },()=>{clearTimeout(t);if(HST!=='ro')HST='off';paintHave()});
  }).catch(()=>{clearTimeout(t);HST='off';paintHave()});
}
document.addEventListener('change',e=>{const b=e.target;if(b instanceof HTMLInputElement&&b.dataset.have)toggleHave(b.dataset.have,b.checked)});
function showNeed(w){NW=w||'';stopPlay();needView();np.hidden=false;$('app').inert=true;np.scrollTop=0;np.querySelector('h1').focus({preventScroll:true})}
function hideNeed(){if(np.hidden)return;np.hidden=true;$('app').inert=false}
$('goneed').onclick=()=>{location.hash='needed'};
np.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cp)return copy(b);
  if(b.dataset.go)return void(location.hash=b.dataset.go);
  if('back'in b.dataset)return void(location.hash=P.id+'-'+P.chapters[CH].id+(SEL>=0?'-'+(SEL+1):''));
  if('w'in b.dataset){NW=b.dataset.w;try{history.replaceState(null,'','#needed'+(NW?'-'+NW:''))}catch{}needView();np.querySelector(`[data-w="${NW}"]`).focus({preventScroll:true})}};
np.onkeydown=e=>{if(e.key==='Escape')np.querySelector('[data-back]').click()};
function fromHash(){if(location.hash==='#extra'&&XL&&XLIVE){if(!SEEN){open(D.players[0],0);try{history.replaceState(null,'','#extra')}catch{}}SEEN=1;return showExtra()}hideExtra();if(location.hash.startsWith('#needed')){const h=location.hash;if(!SEEN){open(D.players[0],0);try{history.replaceState(null,'',h)}catch{}}SEEN=1;return showNeed(h.split('-')[1])}SEEN=1;hideNeed();const m=location.hash.slice(1).split('-'),p=D.players.find(p=>p.id===m[0])||D.players[0],c=Math.max(0,p.chapters.findIndex(c=>c.id===m[1])),n=+m[2];open(p,c,n>=1&&n<=p.chapters[c].stops.length?n-1:-1)}

/* ---------- start ---------- */
(async()=>{
  try{
    colours();
    const[r,g]=await Promise.all([load('routes.json',3,40),load('geo.json',40,96)]);
    D=r[0]??r;try{CL=await(await fetch('clips.json')).json()}catch{CL=[]}try{FULL=await(await fetch('full.json')).json()}catch{FULL=[]}try{XS=(await(await fetch('xstand.json')).json()).items||[]}catch{XS=[]}fetch('posters.json').then(r=>r.json()).then(a=>{const m=new Map(a.map(x=>[x.id,x.src]));for(const c of CL)c.img=m.get(c.id);document.querySelectorAll('.clip video').forEach(v=>{const i=m.get(v.dataset.v);if(i)v.poster=i})}).catch(()=>{});for(const p of D.players)for(const c of p.chapters){let n=0;for(const s of c.stops){s.no=++n;for(const e of s.legs||[]){e.q=line(e.p);let L=0;for(let i=2;i<e.q.length;i+=2)L+=Math.hypot(e.q[i]-e.q[i-2],e.q[i+1]-e.q[i-1]);e.n=L}}}
    for(const n of['land','deep','shoal','wood','shade','glow','town','sand'])G[n]=whole(g[n]);
    G.bld=chunks(g.bld,1);for(const n of['rh','rm','rs','rt'])G[n]=chunks(g[n],0);
    size();chips();$('goneed').lastElementChild.textContent=D.players.reduce((n,p)=>n+tally(p).need,0);if(XL&&XS.length){$('goextra').hidden=false;$('goextra').lastElementChild.textContent=XS.length}fromHash();addEventListener('hashchange',fromHash);haveInit();$('load').remove();requestAnimationFrame(tick);
    document.fonts?.ready.then(()=>dirty=true);
  }catch(e){$('load').textContent='The map could not load. Reload the page to try again.';panel.textContent='The routes could not load. Reload the page to try again.';console.error(e)}
})();
const mo=new MutationObserver(colours);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',colours);
}
