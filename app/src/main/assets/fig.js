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
const rotv=(v,r)=>{const c=Math.cos(r),q=Math.sin(r);return [v[0]*c-v[1]*q,v[0]*q+v[1]*c]};
const ang=(u,v)=>Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]);
/* Póz → csontváz. Oldalnézetben anatómiai szabály: a térd mindig előre, a könyök mindig hátra hajlik. */
function solve(p,anim){
  anim=anim||{};
  const view=anim.v, hip=p.hip, td=nrm(sub(p.sh,hip)), sh=add(hip,mul(td,TORSO));
  const front=view==="f", flat=front||anim.fv;
  const perp=[-td[1],td[0]];
  const fw=mul(perp,anim.back?-1:1); // a test eleje (amerre a mellkas/arc néz)
  const so=front?11:0, ho=front?6:0;
  const s1=add(sh,mul(perp,so)), s2=add(sh,mul(perp,-so));
  const hp1=add(hip,mul(perp,ho)), hp2=add(hip,mul(perp,-ho));
  const down=mul(td,-1);
  const legPref=(root,t)=>rotv(fw,ang(down,nrm(sub(t,root))));
  const armPref=(root,t)=>mul(rotv(fw,ang(down,nrm(sub(t,root)))),-1);
  let eb1,eb2,kb1,kb2;
  if(flat){
    eb1=p.eb1||p.eb||[1,0]; eb2=p.eb2||p.eb||[-1,0]; kb1=p.kb1||p.kb||[1,0]; kb2=p.kb2||p.kb||[-1,0];
    if(anim.fv){eb1=p.eb1||p.eb||[-1,0.2];eb2=p.eb2||p.eb||[-1,0.2];kb1=p.kb1||p.kb||[1,0];kb2=p.kb2||p.kb||[1,0];}
  } else {
    eb1=armPref(s1,p.h1); eb2=armPref(s2,p.h2); kb1=legPref(hp1,p.f1); kb2=legPref(hp2,p.f2);
  }
  const [e1,h1]=ik(s1,p.h1,UA,FA,eb1), [e2,h2]=ik(s2,p.h2,UA,FA,eb2);
  const [k1,f1]=ik(hp1,p.f1,TH,SH,kb1), [k2,f2]=ik(hp2,p.f2,TH,SH,kb2);
  const hdv=p.hd?rot(td,p.hd):td;
  const head=add(sh,mul(hdv,NECK+HEAD));
  const toe=(k,f)=>mul(rotv(fw,ang(down,nrm(sub(f,k)))),7);
  return {hip,sh,s1,s2,hp1,hp2,e1,h1,e2,h2,k1,f1,k2,f2,head,td,hdv,fw:p.hd?rot(fw,p.hd):fw,front,flat,t1:toe(k1,f1),t2:toe(k2,f2)};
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

const P2=a=>a[0].toFixed(1)+","+a[1].toFixed(1);
function seg(a,b,c,w){return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" class="${c}" stroke-width="${w}"/>`}
function leg(hp,k,f,t,far,flat){
  const m=add(hp,mul(sub(k,hp),0.55));
  let o=seg(hp,k,far?"skf":"sk",7.5)+seg(k,f,far?"skf":"sk",7)+seg(hp,m,far?"ptf":"pt",9.5);
  o+=flat?`<circle cx="${f[0].toFixed(1)}" cy="${f[1].toFixed(1)}" r="4.2" class="${far?"shf":"sho"}"/>`:seg(f,add(f,t),far?"shf":"sho",6);
  return o;
}
function arm(s,e,h,far){
  const m=add(s,mul(sub(e,s),0.45));
  return seg(s,e,far?"skf":"sk",6.5)+seg(e,h,far?"skf":"sk",6)+seg(s,m,far?"trf":"tr",8)+`<circle cx="${h[0].toFixed(1)}" cy="${h[1].toFixed(1)}" r="3.6" class="${far?"skff":"skfl"}"/>`;
}
function headSvg(s){
  const c=s.head, up=s.hdv;
  let o=`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${HEAD}" class="hair"/>`;
  if(s.flat){ // szemből: arc felénk
    const fc=add(c,mul(up,-1.6));
    const side=[-up[1],up[0]];
    const e1=add(add(fc,mul(side,3.2)),mul(up,0.8)), e2=add(add(fc,mul(side,-3.2)),mul(up,0.8));
    const m1=add(add(fc,mul(side,2.6)),mul(up,-3.2)), m2=add(add(fc,mul(side,-2.6)),mul(up,-3.2)), mm=add(fc,mul(up,-4.6));
    o+=`<circle cx="${fc[0].toFixed(1)}" cy="${fc[1].toFixed(1)}" r="${HEAD-1.6}" class="face"/>
      <circle cx="${e1[0].toFixed(1)}" cy="${e1[1].toFixed(1)}" r="1.25" class="eye"/><circle cx="${e2[0].toFixed(1)}" cy="${e2[1].toFixed(1)}" r="1.25" class="eye"/>
      <path d="M${P2(m1)} Q${P2(mm)} ${P2(m2)}" class="mouth"/>`;
  } else { // oldalról: arc a test eleje felé
    const F=s.fw, fc=add(add(c,mul(F,1.8)),mul(up,-1.2));
    const eye=add(add(c,mul(F,5)),mul(up,1.2));
    const n1=add(add(c,mul(F,8.4)),mul(up,0.6)), n2=add(add(c,mul(F,11.2)),mul(up,-1.4)), n3=add(add(c,mul(F,8.2)),mul(up,-2.4));
    o+=`<circle cx="${fc[0].toFixed(1)}" cy="${fc[1].toFixed(1)}" r="${HEAD-1.2}" class="face"/>
      <path d="M${P2(n1)} L${P2(n2)} L${P2(n3)} Z" class="face"/>
      <circle cx="${eye[0].toFixed(1)}" cy="${eye[1].toFixed(1)}" r="1.4" class="eye"/>`;
  }
  return o;
}
function bodySvg(s){
  let o="";
  o+=arm(s.s2,s.e2,s.h2,!s.front)+leg(s.hp2,s.k2,s.f2,s.t2,!s.front,s.flat);
  if(s.front){
    o+=`<path d="M${P2(s.s1)} L${P2(s.s2)} L${P2(s.hp2)} L${P2(s.hp1)} Z" class="tf"/>`;
    o+=`<path d="M${P2(s.hp1)} L${P2(s.hp2)} L${P2(add(s.hp2,mul(s.td,-6)))} L${P2(add(s.hp1,mul(s.td,-6)))} Z" class="pf"/>`;
  } else {
    o+=seg(s.hip,s.sh,"tr",12)+seg(s.hip,add(s.hip,mul(s.td,7)),"pt",12);
  }
  o+=headSvg(s);
  o+=leg(s.hp1,s.k1,s.f1,s.t1,false,s.flat)+arm(s.s1,s.e1,s.h1,false);
  return o;
}
function svg(anim,ms){
  const p=at(anim,ms||0), s=solve(p,anim);
  return `<line x1="-200" y1="${G+3.5}" x2="400" y2="${G+3.5}" class="gr"/>`+propSvg(anim.pr)+bodySvg(s);
}

const CSS=`.gr{stroke:#2b3140;stroke-width:3;stroke-linecap:round}
.pr{stroke:#9aa3b2;stroke-linecap:round}.pr2{stroke:#4a5263;stroke-width:2.5}.pb{fill:#3a4253}
line{stroke-linecap:round}
.sk{stroke:#f0c39b}.skf{stroke:#a87a58}.skfl{fill:#f0c39b}.skff{fill:#a87a58}
.tr{stroke:#34d399}.trf{stroke:#1f8a66}.tf{fill:#34d399;stroke:#34d399;stroke-width:4;stroke-linejoin:round}
.pt{stroke:#3b6fd8}.ptf{stroke:#27489a}.pf{fill:#3b6fd8;stroke:#3b6fd8;stroke-width:4;stroke-linejoin:round}
.sho{stroke:#f3f4f6;fill:#f3f4f6}.shf{stroke:#8b93a3;fill:#8b93a3}
.hair{fill:#3b2a1f}.face{fill:#f0c39b}.eye{fill:#1f2937}.mouth{fill:none;stroke:#7c2d12;stroke-width:1.1;stroke-linecap:round}`;

/* Lejátszó: egy <svg> elemet animál */
const players=new Set();
function play(el,anim){ const o={el,anim,t0:performance.now()}; players.add(o); el.innerHTML=svg(anim,0); return ()=>players.delete(o); }
function loop(now){ requestAnimationFrame(loop); players.forEach(o=>{ try{ if(!o.el.isConnected){players.delete(o);return;} o.el.innerHTML=svg(o.anim,Math.max(0,now-o.t0)); }catch(e){} }); }
requestAnimationFrame(loop);
function still(anim,i){ const k=anim.k[Math.min(i==null?anim.k.length-1:i,anim.k.length-1)]; const s=solve(k,anim); return `<line x1="-200" y1="${G+3.5}" x2="400" y2="${G+3.5}" class="gr"/>`+propSvg(anim.pr)+bodySvg(s); }

/* Automatikus nézet: a kulcspózok befoglaló doboza, fix 10:7 arányban */
const vbCache=new WeakMap();
function vb(anim){
  if(vbCache.has(anim)) return vbCache.get(anim);
  let x0=1e9,y0=1e9,x1=-1e9,y1=G+4;
  const P=pt=>{x0=Math.min(x0,pt[0]);x1=Math.max(x1,pt[0]);y0=Math.min(y0,pt[1]);y1=Math.max(y1,pt[1]);};
  anim.k.forEach(k=>{const s=solve(k,anim);["hip","sh","s1","s2","e1","h1","e2","h2","k1","f1","k2","f2"].forEach(n=>P(s[n]));P([s.head[0]-HEAD,s.head[1]-HEAD]);P([s.head[0]+HEAD,s.head[1]+HEAD]);});
  (anim.pr||[]).forEach(q=>{ if(q.t==="bar"){P([q.x1||40,q.y]);P([q.x2||160,q.y]);} else if(q.t==="wall"){P([q.x,y0]);P([q.x+8,y0]);} else {P([q.x,q.y]);P([q.x+q.w,q.y]);} });
  const pad=12; x0-=pad;x1+=pad;y0-=pad;y1+=6;
  let w=x1-x0,h=y1-y0; const R=10/7;
  if(w/h<R){const nw=h*R;x0-=(nw-w)/2;w=nw;} else {const nh=w/R;y0-=nh-h;h=nh;}
  const r=`viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}"`;
  vbCache.set(anim,r); return r;
}
window.FIG={G,svg,play,still,CSS,solve,at,vb};
})();
