/* Animált pálcikaember-motor: kulcspózok + inverz kinematika (IK).
   Világ: 200×140, talaj y=128, az alak jobbra néz (+x). */
(function(){
const G=128, UA=24, FA=22, TH=32, SH=30, TORSO=44, NECK=5, HEAD=9;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const mul=(a,k)=>[a[0]*k,a[1]*k], len=a=>Math.hypot(a[0],a[1]);
const nrm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l]};
const lerp=(a,b,t)=>a+(b-a)*t, lerp2=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];

function ik(root,target,l1,l2,pref){
  let v=sub(target,root), d=len(v);
  const dir=nrm(v);
  const dc=Math.max(Math.abs(l1-l2)+0.01,Math.min(l1+l2-0.01,d));
  const base=Math.atan2(dir[1],dir[0]);
  const a=Math.acos(Math.max(-1,Math.min(1,(l1*l1+dc*dc-l2*l2)/(2*l1*dc))));
  const m1=add(root,[Math.cos(base+a)*l1,Math.sin(base+a)*l1]);
  const m2=add(root,[Math.cos(base-a)*l1,Math.sin(base-a)*l1]);
  const s1=(m1[0]-root[0])*pref[0]+(m1[1]-root[1])*pref[1];
  const s2=(m2[0]-root[0])*pref[0]+(m2[1]-root[1])*pref[1];
  const mid=s1>=s2?m1:m2;
  const end=add(mid,mul(nrm(sub(d>l1+l2?add(root,mul(dir,l1+l2)):target,mid)),l2));
  return [mid,end];
}

/* Póz → csontváz pontok */
function solve(p,view){
  const hip=p.hip, td=nrm(sub(p.sh,hip)), sh=add(hip,mul(td,TORSO));
  const front=view==="f";
  const perp=[-td[1],td[0]]; // merőleges a törzsre
  // front nézetben vállak/csípők szétválnak
  const so=front?11:0, ho=front?6:0;
  const s1=add(sh,mul(perp,so)), s2=add(sh,mul(perp,-so));
  const hp1=add(hip,mul(perp,ho)), hp2=add(hip,mul(perp,-ho));
  const eb1=p.eb1||p.eb||(front?[1,0]:[-1,0.2]), eb2=p.eb2||p.eb||(front?[-1,0]:[-1,0.2]);
  const kb1=p.kb1||p.kb||(front?[1,0]:[1,0]), kb2=p.kb2||p.kb||(front?[-1,0]:[1,0]);
  const [e1,h1]=ik(s1,p.h1,UA,FA,eb1), [e2,h2]=ik(s2,p.h2,UA,FA,eb2);
  const [k1,f1]=ik(hp1,p.f1,TH,SH,kb1), [k2,f2]=ik(hp2,p.f2,TH,SH,kb2);
  const hd=p.hd?rot(td,p.hd):td;
  const head=add(sh,mul(hd,NECK+HEAD));
  return {hip,sh,s1,s2,hp1,hp2,e1,h1,e2,h2,k1,f1,k2,f2,head,td,front};
}
function rot(v,deg){const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return [v[0]*c-v[1]*s,v[0]*s+v[1]*c]}

function interp(a,b,t){
  const o={};
  for(const k of ["hip","sh","h1","h2","f1","f2"]) o[k]=lerp2(a[k],b[k],t);
  for(const k of ["eb","eb1","eb2","kb","kb1","kb2"]) if(a[k]||b[k]) o[k]=(t<0.5?(a[k]||b[k]):(b[k]||a[k]));
  o.hd=lerp(a.hd||0,b.hd||0,t);
  return o;
}
const ease=t=>t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

/* Pillanatnyi póz az időből */
function at(anim,ms){
  const k=anim.k; if(k.length===1) return k[0];
  const n=k.length, S=anim.loop?n:2*(n-1);
  const D=anim.d||900, hold=0.22;
  const ph=((Math.max(0,ms)%(S*D))+S*D)%(S*D)/D;
  const i=Math.floor(ph);
  let t=ph-i; t=Math.max(0,Math.min(1,(t-hold/2)/(1-hold))); t=ease(t);
  const idx=j=>anim.loop?j%n:(j<=n-1?j:2*(n-1)-j);
  return interp(k[idx(i)],k[idx(i+1)],t);
}

/* Kellékek */
function propSvg(pr){
  if(!pr) return "";
  return pr.map(q=>{
    if(q.t==="bar") return `<line x1="${q.x1||40}" y1="${q.y}" x2="${q.x2||160}" y2="${q.y}" class="pr" stroke-width="3.5"/>
      <line x1="${(q.x1||40)+4}" y1="${q.y}" x2="${(q.x1||40)+4}" y2="${G}" class="pr2"/><line x1="${(q.x2||160)-4}" y1="${q.y}" x2="${(q.x2||160)-4}" y2="${G}" class="pr2"/>`;
    if(q.t==="box") return `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${G-q.y}" rx="3" class="pb"/>`;
    if(q.t==="chair") return `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="5" rx="2" class="pb"/><line x1="${q.x+3}" y1="${q.y+5}" x2="${q.x+3}" y2="${G}" class="pr2"/><line x1="${q.x+q.w-3}" y1="${q.y+5}" x2="${q.x+q.w-3}" y2="${G}" class="pr2"/>`;
    if(q.t==="wall") return `<rect x="${q.x}" y="8" width="8" height="${G-8}" class="pb"/>`;
    if(q.t==="mat") return "";
    return "";
  }).join("");
}

function seg(a,b,c,w){return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" class="${c}" stroke-width="${w}"/>`}
function bodySvg(s){
  let o="";
  const far=s.front?"ln":"lf";
  // hátsó végtagok
  o+=seg(s.s2,s.e2,far,6)+seg(s.e2,s.h2,far,5.5)+seg(s.hp2,s.k2,far,7)+seg(s.k2,s.f2,far,6.5);
  if(!s.front){ o+=seg(s.f2,add(s.f2,footDir(s.k2,s.f2)),far,5); }
  // törzs
  if(s.front){ o+=`<path d="M${s.s1.join(",")} L${s.s2.join(",")} L${s.hp2.join(",")} L${s.hp1.join(",")} Z" class="tf"/>`; }
  else o+=seg(s.hip,s.sh,"lt",10);
  o+=`<circle cx="${s.head[0].toFixed(1)}" cy="${s.head[1].toFixed(1)}" r="${HEAD}" class="hd"/>`;
  // elülső végtagok
  o+=seg(s.hp1,s.k1,"ln",7)+seg(s.k1,s.f1,"ln",6.5);
  if(!s.front){ o+=seg(s.f1,add(s.f1,footDir(s.k1,s.f1)),"ln",5); }
  o+=seg(s.s1,s.e1,"ln",6)+seg(s.e1,s.h1,"ln",5.5);
  return o;
}
function footDir(k,f){ // lábfej: a sípcsontra merőleges, előre
  const d=nrm(sub(f,k)); let p=[d[1],-d[0]]; if(p[0]<0) p=mul(p,-1);
  if(Math.abs(d[0])>0.8) p=[0,d[0]>0?-1:1]; // vízszintes sípcsont (pl. fekvés): lábfej fel/le
  return mul(p,7);
}

function svg(anim,ms){
  const p=at(anim,ms||0), s=solve(p,anim.v);
  return `<line x1="-200" y1="${G+3.5}" x2="400" y2="${G+3.5}" class="gr"/>`+propSvg(anim.pr)+bodySvg(s);
}

const CSS=`.gr{stroke:#2b3140;stroke-width:3;stroke-linecap:round}
.pr{stroke:#9aa3b2;stroke-linecap:round}.pr2{stroke:#4a5263;stroke-width:2.5}.pb{fill:#3a4253}
line.ln,line.lf,line.lt{stroke-linecap:round}
.ln{stroke:#34d399}.lf{stroke:#1f7a5c}.lt{stroke:#e5e7eb}.tf{fill:#e5e7eb;stroke:#e5e7eb;stroke-width:4;stroke-linejoin:round}.hd{fill:#e5e7eb}`;

/* Lejátszó: egy <svg> elemet animál */
const players=new Set();
function play(el,anim){ const o={el,anim,t0:performance.now()}; players.add(o); el.innerHTML=svg(anim,0); return ()=>players.delete(o); }
function loop(now){ requestAnimationFrame(loop); players.forEach(o=>{ try{ if(!o.el.isConnected){players.delete(o);return;} o.el.innerHTML=svg(o.anim,Math.max(0,now-o.t0)); }catch(e){} }); }
requestAnimationFrame(loop);
function still(anim,i){ const k=anim.k[Math.min(i==null?anim.k.length-1:i,anim.k.length-1)]; const s=solve(k,anim.v); return `<line x1="-200" y1="${G+3.5}" x2="400" y2="${G+3.5}" class="gr"/>`+propSvg(anim.pr)+bodySvg(s); }

/* Automatikus nézet: a kulcspózok befoglaló doboza, fix 10:7 arányban */
const vbCache=new WeakMap();
function vb(anim){
  if(vbCache.has(anim)) return vbCache.get(anim);
  let x0=1e9,y0=1e9,x1=-1e9,y1=G+4;
  const P=pt=>{x0=Math.min(x0,pt[0]);x1=Math.max(x1,pt[0]);y0=Math.min(y0,pt[1]);y1=Math.max(y1,pt[1]);};
  anim.k.forEach(k=>{const s=solve(k,anim.v);["hip","sh","s1","s2","e1","h1","e2","h2","k1","f1","k2","f2"].forEach(n=>P(s[n]));P([s.head[0]-HEAD,s.head[1]-HEAD]);P([s.head[0]+HEAD,s.head[1]+HEAD]);});
  (anim.pr||[]).forEach(q=>{ if(q.t==="bar"){P([q.x1||40,q.y]);P([q.x2||160,q.y]);} else if(q.t==="wall"){P([q.x,y0]);P([q.x+8,y0]);} else {P([q.x,q.y]);P([q.x+q.w,q.y]);} });
  const pad=12; x0-=pad;x1+=pad;y0-=pad;y1+=6;
  let w=x1-x0,h=y1-y0; const R=10/7;
  if(w/h<R){const nw=h*R;x0-=(nw-w)/2;w=nw;} else {const nh=w/R;y0-=nh-h;h=nh;}
  const r=`viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}"`;
  vbCache.set(anim,r); return r;
}
window.FIG={G,svg,play,still,CSS,solve,at,vb};
})();
