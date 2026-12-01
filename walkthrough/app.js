import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
const FT=0.3048, GR=-1.5;
const P=(x,y,h)=>new THREE.Vector3((x-12)*FT,(h-GR)*FT,(y-52.1)*FT);   // plan feet -> meters
const F2H=9+7/12;
// ---------------------------------------------------------------- spots (plan feet, floor height, facing: 0 = toward the lake)
const S=Math.PI;
const SPOTS={
 door:    {p:[62.3,47.6,0],   yaw:0,   name:'Front door'},
 great:   {p:[76.0,51.0,0],   yaw:0,   name:'Great room'},
 kitchen: {p:[58.6,36.2,0],   yaw:0,   name:'Kitchen'},
 stairtop:{p:[54.3,42.4,F2H], yaw:S,   name:'Stair top'},
 master:  {p:[56.6,34.6,F2H], yaw:0,   name:'Master'},
 front:   {p:[62.3,98,GR],    yaw:0,   name:'Outside front'},
 lake:    {p:[58.0,-32,GR],   yaw:S,   name:'Outside lake'},
 down:    {p:[50.46,41.6,0],  yaw:S,   name:'Floor 1 stair'},
 bsmt:    {p:[75.5,41.6,-(10+5.25/12)], yaw:S, name:'Basement'},   // v14
};
const BEDS=[{p:[18.6,29.5,F2H],yaw:0,name:'Bedroom 3 (lake)'},{p:[19.0,42.5,F2H],yaw:S,name:'Bedroom 1 (street)'},
            {p:[41.5,42.5,F2H],yaw:S,name:'Bedroom 2 (street)'},{p:[30.3,29.5,F2H],yaw:0,name:'Office'}];
let bedIdx=-1;
// ---------------------------------------------------------------- renderer / scene
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:/shot=1/.test(location.search)});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(70,1,0.05,3000); camera.rotation.order='YXZ';
function skyTex(){const c=document.createElement('canvas');c.width=16;c.height=256;const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#6f9fd0');gr.addColorStop(.45,'#bcd6ee');gr.addColorStop(.5,'#e4edf3');gr.addColorStop(1,'#9fb08a');
  g.fillStyle=gr;g.fillRect(0,0,16,256);const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
const SKY=skyTex(); scene.background=SKY;
scene.add(new THREE.HemisphereLight(0xffffff,0xe0d6c4,2.7));
const sun=new THREE.DirectionalLight(0xffffff,1.4); sun.position.set(-30,60,-80); scene.add(sun);
const fill=new THREE.DirectionalLight(0xffffff,0.5); fill.position.set(40,30,60); scene.add(fill);
// ---------------------------------------------------------------- procedural maple textures
function mapleCanvas(w,h,boardsAcross,lenPx,seam,grain,seed){
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  let s=seed;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
  const bh=h/boardsAcross;
  for(let r=0;r<boardsAcross;r++){
    let x=-rnd()*lenPx;
    while(x<w){
      const L=lenPx*(0.6+rnd()*0.8); const v=rnd();
      const base=[230+v*12-6,204+v*12-6,160+v*12-6].map(n=>Math.round(n));
      g.fillStyle=`rgb(${base})`;g.fillRect(x,r*bh,L,bh);
      if(grain){g.globalAlpha=0.07;for(let k=0;k<6;k++){g.fillStyle=rnd()<.5?'#8a5a2a':'#fff3dc';g.fillRect(x,r*bh+rnd()*bh,L,1+rnd()*1.5);}g.globalAlpha=1;}
      g.fillStyle=seam;g.fillRect(x,r*bh,2,bh); x+=L;
    }
    g.fillStyle=seam;g.fillRect(0,r*bh,w,boardsAcross>12?1.5:2);
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
}
// floor LVP: 7" x 48" planks along X; texture = 2.44 m x 1.42 m (8 planks)
const floorTex=mapleCanvas(1024,512,8,512,'rgba(120,80,40,.55)',true,7); floorTex.repeat.set(1/2.438,1/1.422);
// ceiling T&G: 3.5" boards; texture = 2.44 m x 1.42 m (16 boards)
const ceilTex=mapleCanvas(1024,512,16,700,'rgba(110,72,36,.6)',true,11); ceilTex.repeat.set(1/2.438,1/1.422);
const L=(o)=>new THREE.MeshLambertMaterial(Object.assign({flatShading:true},o));
const MAT={
 wall:L({color:'#E3E4E1'}), siding:L({color:'#2A3037'}), ceiling:L({map:ceilTex,side:THREE.DoubleSide}), ceiling2:L({map:ceilTex,side:THREE.DoubleSide}), floor:L({map:floorTex}),
 stair:L({map:floorTex}), steel:L({color:'#2b2b2b'}), guard:new THREE.MeshLambertMaterial({color:'#dfe8ec',transparent:true,opacity:.10,depthWrite:false,side:THREE.DoubleSide}),
 beam:L({color:'#b9844f'}), island:L({color:'#f4f1ea'}), bstair:L({color:'#9a9a9a'}), concrete:L({color:'#a7a7a4'}),
 roof:L({color:'#26272a'}), seam:L({color:'#3a3a3e'}), fascia:L({color:'#151515'}), cedar:L({color:'#b5713a'}), black:L({color:'#141414'}),
 glass:new THREE.MeshBasicMaterial({color:'#cfe6f0',transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}),
 wood:L({color:'#9a6234'}), glulam:L({color:'#6b4522'}),
 door:L({color:'#e9e3d6'}), sofa:L({color:'#55585d'}), table:L({color:'#c9a878'}), bedding:L({color:'#f6f4ef'}), dark:L({color:'#1b1b1d'}), cloth:L({color:'#8f98a6'}),
 cabinet:L({color:'#bdb3a3'}), counter:L({color:'#f3f1ec'}), fixture:L({color:'#fbfbf9'}), appl:L({color:'#a9aeb2'}), reveal:L({color:'#5d5850'}),
 skyglass:new THREE.MeshBasicMaterial({color:'#cfe6f0',transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}),
};
// ---------------------------------------------------------------- outdoors
const outdoor=new THREE.Group(); scene.add(outdoor);
{ // ground with a hole at the back basement areaway
  const sh=new THREE.Shape(); sh.moveTo(-400,-67); sh.lineTo(400,-67); sh.lineTo(400,400); sh.lineTo(-400,400); sh.closePath();
  const a=P(12.3,13.45,0),b=P(16.5,20.1,0); const hole=new THREE.Path();
  hole.moveTo(a.x,a.z);hole.lineTo(a.x,b.z);hole.lineTo(b.x,b.z);hole.lineTo(b.x,a.z);hole.closePath(); sh.holes.push(hole);
  { // v14: hole = basement outline (the ground sits 1" under the basement ceiling)
    const B=[[12.3,51.7],[48.1,51.7],[48.1,52.05],[48.2,52.05],[48.2,54.1],[56.55,54.1],[56.55,49.09],[68.15,49.09],[68.15,49.3],[68.2,49.3],[68.2,58.8],[83.55,58.8],[83.55,20.3],[68.15,20.3],[68.15,22.15],[67.8,22.15],[67.8,22.3],[46.7,22.3],[46.7,22.15],[44.05,22.15],[44.05,20.3],[12.3,20.3]];
    const h2=new THREE.Path(); B.forEach(([x,y],i)=>{const q=P(x,y,0); if(i) h2.lineTo(q.x,q.z); else h2.moveTo(q.x,q.z);}); h2.closePath(); sh.holes.push(h2); }
  const geo=new THREE.ShapeGeometry(sh); geo.rotateX(Math.PI/2);  // shape y -> world z
  const g=new THREE.Mesh(geo,L({color:'#7d9a5c',side:THREE.DoubleSide})); g.name='ground'; outdoor.add(g);
}
const strip=(z0,z1,col,y=0.01)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(800,z1-z0),L({color:col}));m.rotation.x=-Math.PI/2;m.position.set(0,y,(z0+z1)/2);outdoor.add(m);return m;};
strip(-67,-52.1,'#b8ab8e',0.012);                 // railroad corridor / trail (past the rear lot line ~139' behind the house)
const lake=new THREE.Mesh(new THREE.PlaneGeometry(3000,1500),new THREE.MeshLambertMaterial({color:'#4f7ea6'}));
lake.rotation.x=-Math.PI/2; lake.position.set(0,-0.35,-67-750); outdoor.add(lake);
{ const m=new THREE.Mesh(new THREE.PlaneGeometry(3000,1),L({color:'#d8ccae'}));m.rotation.x=-Math.PI/2;m.position.set(0,-0.2,-67.3);outdoor.add(m);}
{ // driveway + street
  const d=new THREE.Mesh(new THREE.PlaneGeometry(18*FT+1,40*FT),L({color:'#b9b6ae'})); d.rotation.x=-Math.PI/2;
  const c=P(24.67,52.1+20,GR); d.position.set(c.x,0.015,c.z); outdoor.add(d);
  strip((92-52.1)*FT,(118-52.1)*FT,'#55585c',0.013);
}
{ // a few simple trees for scale (none in the lake view)
  const tg=new THREE.ConeGeometry(2.2,7,8), tt=new THREE.CylinderGeometry(.18,.25,2,6), tm=L({color:'#3f6a3a'}), bm=L({color:'#5a4330'});
  for(const [x,y] of [[-30,10],[-28,40],[-34,75],[120,15],[118,55],[124,90],[-20,120],[100,125]]){
    const p=P(x,y,GR); const c=new THREE.Mesh(tg,tm); c.position.set(p.x,5.5,p.z); const t=new THREE.Mesh(tt,bm); t.position.set(p.x,1,p.z); outdoor.add(c,t);}
}
// ---------------------------------------------------------------- house
let walk=[], up=[], coll=[], rooms=[], info={};
const WALK=new Set(['floor','stair','concrete','wood']), UP=new Set(['ceiling','ceiling2','beam','stair','roof','cedar','fascia','glulam','wood','skyglass','black']);
const loader=new GLTFLoader();
const ready=Promise.all([
  new Promise((res,rej)=>loader.load('house.glb?v=14',res,undefined,rej)),
  fetch('house.json?v=14').then(r=>r.json()),
  fetch('photos.json').then(r=>r.json()).catch(()=>({spots:[]})),
]).then(([gltf,j,ph])=>{
  gltf.scene.traverse(o=>{ if(!o.isMesh) return; const n=o.name.replace(/_\d+$/,'');
    o.material=MAT[n]||MAT.wall; if(n==='glass'||n==='guard'||n==='skyglass') o.renderOrder=2;
    if(WALK.has(n)) walk.push(o); if(UP.has(n)) up.push(o); });
  scene.add(gltf.scene); walk.push(outdoor.children[0]);
  coll=j.coll; rooms=j.rooms; info=j; PHOTOS=ph.spots||[];
  document.getElementById('load').style.display='none';
  go(new URLSearchParams(location.search).get('spot')||'door');
  window.__ready=true;
});
let PHOTOS=[];
// ---------------------------------------------------------------- player
let eye=5.5*FT; const EYES=[[5*FT,`5'0"`],[5.5*FT,`5'6"`],[6*FT,`6'0"`]]; let eyeI=1;
const pl={pos:new THREE.Vector3(),feet:0,vy:0,yaw:0,pitch:0,last:'door'};
const RAD=0.24, STEP=0.42, SPEED=1.25;
function go(k){
  let s;
  if(k==='bed'){bedIdx=(bedIdx+1)%BEDS.length;s=BEDS[bedIdx];document.getElementById('bedbtn').textContent=(Math.min(innerWidth,innerHeight)<600?'Beds ›':'Bedrooms ›');}
  else if(k==='up'){s=SPOTS.stairtop;k='stairtop';}
  else if(k==='reset'){return go(pl.last==='bed'?'bedagain':pl.last);}
  else if(k==='bedagain'){s=BEDS[Math.max(0,bedIdx)];k='bed';}
  else if(k==='at'){const v=new URLSearchParams(location.search).get('at').split(',').map(Number);s={p:v,yaw:0};}
  else s=SPOTS[k]||SPOTS.door;
  const p=P(...s.p); pl.pos.set(p.x,0,p.z); pl.feet=p.y; pl.vy=0; pl.yaw=s.yaw; pl.pitch=k==='stairtop'?-0.42:-0.03;
  const q=new URLSearchParams(location.search); if(q.get('yaw')) pl.yaw=parseFloat(q.get('yaw'))*Math.PI/180; if(q.get('pitch')) pl.pitch=parseFloat(q.get('pitch'))*Math.PI/180;
  if(k!=='reset') pl.last=k;
  const f=floorAt(pl.pos.x,pl.feet+0.3,pl.pos.z); if(f!==null) pl.feet=f;
  pl.smooth=pl.feet; readout(true);
}
window.__go=go; window.__pl=pl; window.__three={scene,camera,THREE};
const rc=new THREE.Raycaster(); const DOWN=new THREE.Vector3(0,-1,0), UPV=new THREE.Vector3(0,1,0);
function floorAt(x,yTop,z){ rc.set(new THREE.Vector3(x,yTop,z),DOWN); rc.far=40; const h=rc.intersectObjects(walk,false); return h.length?h[0].point.y:null; }
function ceilAt(x,y,z){ rc.set(new THREE.Vector3(x,y,z),UPV); rc.far=30; const h=rc.intersectObjects(up,false); return h.length?h[0].point.y:null; }
function collide(p){
  const lo=pl.feet+0.3, hi=pl.feet+eye+0.1;
  for(let it=0;it<3;it++){ let moved=false;
    for(const b of coll){ if(b[3]<=lo||b[2]>=hi) continue;
      const cx=Math.max(b[0],Math.min(p.x,b[1])), cz=Math.max(b[4],Math.min(p.z,b[5]));
      let dx=p.x-cx, dz=p.z-cz, d2=dx*dx+dz*dz;
      if(d2<RAD*RAD){ if(d2<1e-10){ // centre inside the box: push out the short way
          const e=[p.x-b[0],b[1]-p.x,p.z-b[4],b[5]-p.z]; const m=Math.min(...e);
          if(m===e[0]) p.x=b[0]-RAD; else if(m===e[1]) p.x=b[1]+RAD; else if(m===e[2]) p.z=b[4]-RAD; else p.z=b[5]+RAD;
        } else { const d=Math.sqrt(d2); p.x=cx+dx/d*RAD; p.z=cz+dz/d*RAD; } moved=true; } }
    if(!moved) break; }
}
// ---------------------------------------------------------------- input
const keys={}; addEventListener('keydown',e=>{keys[e.code]=true; if(e.code.startsWith('Arrow')) e.preventDefault();}); addEventListener('keyup',e=>keys[e.code]=false);
const isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0; if(isTouch) document.body.classList.add('touch');
document.getElementById('hint').textContent=isTouch?'Left circle = walk · drag anywhere = look · buttons jump to rooms':'Arrow keys or W A S D = walk · drag with the mouse = look · buttons jump to rooms';
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{ if(!drag||drag.id!==e.pointerId) return; const k=isTouch?0.005:0.004;
  pl.yaw+=(e.clientX-drag.x)*k; pl.pitch=Math.max(-1.2,Math.min(1.2,pl.pitch+(e.clientY-drag.y)*k)); drag.x=e.clientX; drag.y=e.clientY;});
const endDrag=e=>{ if(drag&&drag.id===e.pointerId) drag=null; }; canvas.addEventListener('pointerup',endDrag); canvas.addEventListener('pointercancel',endDrag);
const joy=document.getElementById('joy'), knob=document.getElementById('knob'); let jv={x:0,y:0,id:null};
joy.addEventListener('pointerdown',e=>{jv.id=e.pointerId;joy.setPointerCapture(e.pointerId);jmove(e);e.preventDefault();});
joy.addEventListener('pointermove',e=>{if(jv.id===e.pointerId) jmove(e);});
const jend=e=>{if(jv.id===e.pointerId){jv={x:0,y:0,id:null};knob.style.left='40px';knob.style.top='40px';}};
joy.addEventListener('pointerup',jend); joy.addEventListener('pointercancel',jend);
function jmove(e){const r=joy.getBoundingClientRect();let x=(e.clientX-r.left-65)/50,y=(e.clientY-r.top-65)/50;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}
  jv.x=x;jv.y=y;knob.style.left=(40+x*45)+'px';knob.style.top=(40+y*45)+'px';}
document.querySelectorAll('#bar button[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
const SMALL=Math.min(innerWidth,innerHeight)<600;
if(SMALL) document.querySelectorAll('#bar button[data-s]').forEach(b=>b.textContent=b.dataset.s);
document.getElementById('eye').addEventListener('click',e=>{eyeI=(eyeI+1)%3;eye=EYES[eyeI][0];e.target.textContent=(SMALL?'Eye ':'Eye ')+EYES[eyeI][1];readout(true);});
// ---------------------------------------------------------------- readout
const fi=m=>{const n=Math.round(m/0.0254);return `${Math.floor(n/12)}'${n%12}"`;};
let lastRead=0, curRoom='';
function roomAt(x,z,feet){ const fl=(feet>info.F1+(info.F2-info.F1)*0.7)?'Floor 2':(feet<info.F1-1.2?'Basement':'Floor 1');
  for(const r of rooms){ if(r.floor===fl&&x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1) return [r.name,fl]; } return ['Outside',feet<info.F1-0.2?'':fl]; }
function readout(force){
  const now=performance.now(); if(!force&&now-lastRead<180) return; lastRead=now;
  const [name,fl]=roomAt(pl.pos.x,pl.pos.z,pl.feet);
  const c=ceilAt(pl.pos.x,pl.feet+0.05,pl.pos.z);
  const el=document.getElementById('info');
  if(c!==null&&(name!=='Outside')) el.innerHTML=`Ceiling ${fi(c-pl.feet)} above you<small>${name}${fl?' · '+fl:''}</small>`;
  else if(c!==null) el.innerHTML=`Overhead ${fi(c-pl.feet)}<small>Outside</small>`;
  else el.innerHTML=`Outside<small>${pl.feet<-1?'':''}open sky</small>`;
  if(name!==curRoom){curRoom=name; setBackdrop(name);}
}
// photo backdrops (360 photos dropped in later via photos.json)
const texCache={};
function setBackdrop(room){
  const s=PHOTOS.find(p=>p.file&&p.room===room);
  if(!s){scene.background=SKY;outdoor.visible=true;return;}
  const apply=t=>{scene.background=t;scene.backgroundRotation&&scene.backgroundRotation.set(0,(s.turn||0)*Math.PI/180,0);outdoor.visible=false;};
  if(texCache[s.file]) return apply(texCache[s.file]);
  new THREE.TextureLoader().load('photos/'+s.file,t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;texCache[s.file]=t;if(curRoom===room)apply(t);});
}
// ---------------------------------------------------------------- loop
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?80:68;camera.updateProjectionMatrix();}
addEventListener('resize',resize); resize();
let tPrev=performance.now(); const vel=new THREE.Vector2();
function frame(t){
  const dt=Math.min(0.05,(t-tPrev)/1000); tPrev=t;
  if(window.__ready){
    let f=0,s=0,turn=0;
    if(keys.KeyW||keys.ArrowUp) f+=1; if(keys.KeyS||keys.ArrowDown) f-=1;
    if(keys.KeyA) s-=1; if(keys.KeyD) s+=1; if(keys.ArrowLeft||keys.KeyQ) turn+=1; if(keys.ArrowRight||keys.KeyE) turn-=1;
    if(jv.id!==null){ f+=-jv.y; s+=jv.x; }
    pl.yaw+=turn*1.3*dt;
    const run=(keys.ShiftLeft||keys.ShiftRight)?1.8:1;
    const tx=(Math.sin(pl.yaw)*-f+Math.cos(pl.yaw)*s), tz=(Math.cos(pl.yaw)*-f-Math.sin(pl.yaw)*s);
    const m=Math.hypot(tx,tz)>1?Math.hypot(tx,tz):1;
    vel.x+= ((tx/m)*SPEED*run-vel.x)*Math.min(1,dt*8); vel.y+=((tz/m)*SPEED*run-vel.y)*Math.min(1,dt*8);
    if(Math.abs(vel.x)+Math.abs(vel.y)>1e-4){
      const np=pl.pos.clone(); np.x+=vel.x*dt; np.z+=vel.y*dt; collide(np);
      const fl=floorAt(np.x,pl.feet+STEP,np.z);
      if(fl!==null) pl.pos.copy(np); else {vel.set(0,0);}
    }
    const fl=floorAt(pl.pos.x,pl.feet+STEP,pl.pos.z);
    if(fl!==null&&fl>=pl.feet-0.02){ pl.feet=fl; pl.vy=0; }
    else { pl.vy-=9.8*dt; pl.feet+=pl.vy*dt; if(fl!==null&&pl.feet<fl){pl.feet=fl;pl.vy=0;} }
    if(pl.feet<-4.5) go('reset');
    pl.smooth+=(pl.feet-pl.smooth)*Math.min(1,dt*10);
    camera.position.set(pl.pos.x,pl.smooth+eye,pl.pos.z); camera.rotation.set(pl.pitch,pl.yaw,0);
    readout(false);
  }
  renderer.render(scene,camera); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
