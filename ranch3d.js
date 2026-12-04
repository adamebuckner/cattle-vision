import {terrainData as dem} from './terrain-data.js';
// Optional WebGL renderer; existing canvas remains the fallback.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
window.installRanch3D = function(api){
 const renderer=new T.WebGLRenderer({alpha:false,antialias:false}); renderer.setPixelRatio(Math.min(devicePixelRatio,1.25)); renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:9px'; api.canvas.parentElement.append(renderer.domElement);
 let contextLost=false;
 renderer.domElement.addEventListener('webglcontextlost',()=>{contextLost=true;});
 renderer.domElement.addEventListener('webglcontextrestored',()=>{contextLost=false;});
 const scene=new T.Scene();scene.background=new T.Color(0x9fc6df);scene.fog=new T.Fog(0x9fc6df,260,1000);const camera=new T.PerspectiveCamera(65,1,1,1800);scene.add(new T.HemisphereLight(0xffffff,0x536044,1.4));const sun=new T.DirectionalLight(0xfff5e8,1.5);sun.position.set(-100,200,80);scene.add(sun);
 const world=new T.Group(),actors=new T.Group();scene.add(world,actors);const mats=new Map();function mat(c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c}));return mats.get(c)}const sphere=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,12);function mesh(g,geo,c,x,y,z,a,b,d){const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(a,b,d);g.add(m);return m}const box=(g,c,x,y,z,a,b,d)=>mesh(g,cube,c,x,y,z,a,b,d);const ball=(g,c,x,y,z,a,b,d)=>mesh(g,sphere,c,x,y,z,a,b,d);function pointIn(x,z,v){let hit=false;for(let i=0,j=v.length-1;i<v.length;j=i++){let a=v[i],b=v[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}function segmentDist(x,z,a,b){let dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}// Sample the same two triangles used by the DEM-aligned terrain mesh.
function elevation(x,z){
 const {n,step,x0,z0,values}=dem;
 const u=Math.max(0,Math.min(n-1,(x-x0)/step));
 const v=Math.max(0,Math.min(n-1,(z-z0)/step));
 const i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v));
 const a=u-i,b=v-j,k=j*n+i;
 const nw=values[k],ne=values[k+1],sw=values[k+n],se=values[k+n+1];
 return (a+b<=1 ? nw+a*(ne-nw)+b*(sw-nw) : se+(1-a)*(sw-se)+(1-b)*(ne-se))/10;
}
function terrain(d){
 const width=Math.ceil((d.width+800)/dem.step)*dem.step, depth=1400;
 const geometry=new T.PlaneGeometry(width,depth,width/dem.step,depth/dem.step);
 geometry.rotateX(-Math.PI/2);
 geometry.translate(dem.x0+width/2,0,-400+depth/2);
 const vertices=geometry.attributes.position,colors=new Float32Array(vertices.count*3);
 const color=new T.Color();
 for(let i=0;i<vertices.count;i++){
  const x=Math.round(vertices.getX(i)),z=Math.round(vertices.getZ(i)),y=elevation(x,z);
  vertices.setXYZ(i,x,y,z);
  const pasture=d.paddocks.some(p=>pointIn(x,z,p.poly));
  const road=d.scenery.turningAreas.some(a=>Math.hypot((x-a.x)/a.rx,(z-a.y)/a.ry)<1)||d.scenery.roads.some((r,i)=>r.some((a,j)=>j>0&&segmentDist(x,z,r[j-1],a)<d.scenery.roadWidths[i]/2));
  const bottom=d.scenery.creek.some((a,j,r)=>j>0&&segmentDist(x,z,r[j-1],a)<22);
  const slope=Math.hypot(elevation(x+5,z)-elevation(x-5,z),elevation(x,z+5)-elevation(x,z-5))/10;
  color.setHex(road?0xb8a38a:bottom?0x426044:pasture?0x78934e:0x527b39);
  color.multiplyScalar(1.02-Math.min(.18,slope*.32)+.06*Math.sin(x*.13+z*.17));
  color.toArray(colors,i*3);
 }
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 world.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true})));
}
function creekRibbon(points){
 const positions=[],indices=[];
 for(let i=0;i<points.length;i++){
  const [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx=(a[1]-b[1])*3.5/length,nz=(b[0]-a[0])*3.5/length;
  for(const side of [-1,1]){
   const X=x+nx*side,Z=z+nz*side;
   positions.push(X,elevation(X,Z)+.18,Z);
  }
  if(i>0){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1);}
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:0x507d85,side:T.DoubleSide});
 const ribbon=new T.Mesh(geometry,material);
 ribbon.userData.surface=true;
 world.add(ribbon);
}
function sceneryBatches(){
 const batches=new Map();
 for(const object of [...world.children]){
  if(!object.isMesh||object.isInstancedMesh||![cube,cyl,sphere].includes(object.geometry))continue;
  const key=object.geometry.id+'/'+object.material.id;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(object);
 }
 for(const objects of batches.values()){
  const {geometry,material}=objects[0];
  const batch=new T.InstancedMesh(geometry,material,objects.length);
  batch.userData.sharedGeometry=true;
  objects.forEach((object,i)=>{
   object.updateMatrix();
   batch.setMatrixAt(i,object.matrix);
   world.remove(object);
  });
  world.add(batch);
 }
}
function clear(g){while(g.children.length)g.remove(g.children[0])}function fence(x,z,X,Z){let n=Math.ceil(Math.hypot(X-x,Z-z)/18);for(let i=0;i<=n;i++){let t=i/n;box(world,0x71543b,x+(X-x)*t,4,z+(Z-z)*t,1.5,8,1.5)}for(let i=0;i<n;i++)for(let h of [3,6]){let x0=x+(X-x)*i/n,z0=z+(Z-z)*i/n,x1=x+(X-x)*(i+1)/n,z1=z+(Z-z)*(i+1)/n;let m=box(world,0x8c704c,(x+X)/2,h,(z+Z)/2,Math.hypot(X-x,Z-z),1.2,1.2);m.rotation.y=-Math.atan2(Z-z,X-x);m.userData.rail=[x0,z0,x1,z1,h]}}
 function animal(horse,c,face){let g=new T.Group(),legs=[];ball(g,c,0,horse?15:12,0,horse?12:11,horse?5:6,5);ball(g,c,-7,horse?15:12,0,6,6,5);ball(g,c,7,horse?16:12,0,5,6,5);let neck=ball(g,c,10,horse?21:14,0,horse?4:5,horse?8:5,3.5);neck.rotation.z=-.45;ball(g,face,horse?15:14,horse?27:15,0,5,3.5,3);ball(g,horse?0x49382e:0x55504a,horse?18:17,horse?25:13,0,3,2,2.8);for(let z of [-2.5,2.5]){ball(g,c,13,horse?31:18,z,1,horse?3:1.5,1);ball(g,0x171717,15,horse?28:16,z*1.1,.55,.55,.55)}for(let x of [-7,7])for(let z of [-3,3]){let p=new T.Group();p.position.set(x,horse?13:10,z);g.add(p);let l=horse?12:9;box(p,c,0,-l/2,0,2,l,2);box(p,0x292723,0,-l,0,2.5,2,2.5);legs.push(p)}ball(g,0x35291f,-12,horse?11:8,0,1.5,horse?8:5,1.5);if(horse){ball(g,0x34291f,7,23,0,2,6,2);box(g,0x4c3322,0,20,0,8,2,7)}g.userData.legs=legs;return g}
 function tractor(){let g=new T.Group();box(g,0x38763b,0,10,0,28,10,14);box(g,0x427c39,-5,20,0,12,12,13);box(g,0x92b6bf,-5,21,0,12.5,8,13.5);box(g,0x285b32,-5,27,0,15,2,16);for(let x of [-9,10])for(let z of [-9,9]){let r=x<0?9:6;let w=mesh(g,cyl,0x222522,x,r,z,r,4,r);w.rotation.x=Math.PI/2;let hub=mesh(g,cyl,0xd7b74a,x,r,z+Math.sign(z)*2.2,r*.55,1,r*.55);hub.rotation.x=Math.PI/2}box(g,0x30352e,8,20,-5,2,13,2);for(let z of [-8,8]){let arm=box(g,0x397b36,12,11,z,24,2,2);arm.rotation.z=-.18;}let bucket=box(g,0x444943,27,5,0,9,4,17);g.userData.bucket=bucket;return g}
 function gableRoof(){
  const shape=new T.Shape();
  shape.moveTo(-.5,0);shape.lineTo(.5,0);shape.lineTo(0,1);shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  geometry.translate(0,0,-.5);
  geometry.rotateY(Math.PI/2);
  return geometry;
 }
 const signs=new T.Group();
 scene.add(signs);
 const buildingColors={feed:0x98513d,market:0x795846,land:0x6b805c,office:0xb69b73};
 function addSign(place){
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#27372b';ctx.fillRect(0,0,320,64);
  ctx.strokeStyle='#dcc894';ctx.lineWidth=4;ctx.strokeRect(2,2,316,60);
  ctx.fillStyle='#fff2cc';ctx.font='bold 36px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(place.name,160,32,300);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:texture}));
  sign.scale.set(39,7.8,1);
  sign.position.set(place.x,elevation(place.x,place.y)+(place.key==='herd'?16:place.key==='stable'?34:40),place.y);
  signs.add(sign);
 }
 function bale(g,x,y,z,scale=1){let b=mesh(g,cyl,0xc5a04f,x,y,z,5*scale,7*scale,5*scale);b.rotation.x=Math.PI/2;return b}
 function trailer(){let g=new T.Group();box(g,0x665441,0,5,0,42,3,19);box(g,0x55534a,26,4,0,15,2,2);for(let x of [-13,13])for(let z of [-11,11]){let w=mesh(g,cyl,0x242622,x,4,z,4,3,4);w.rotation.x=Math.PI/2}return g}
 function rider(g,shirt=0x354d65){ball(g,shirt,-1,25,0,3,5,2.5);ball(g,0xd2a27c,0,32,0,2.3,2.7,2.3);box(g,0x594b38,0,34,0,7,1,6);ball(g,0x594b38,0,35,0,2.8,1.7,2.8);for(let z of [-4,4]){let l=box(g,0x34435b,0,19,z,2,9,2);l.rotation.z=.35;box(g,0x382c24,2,15,z,4,2,2)}}
 function person(shirt){let g=new T.Group();ball(g,shirt,0,13,0,3,5,2.5);ball(g,0xd2a27c,0,20,0,2.5,3,2.5);box(g,0x594b38,0,23,0,7,1,6);let legs=[];for(let z of [-1.6,1.6]){let p=new T.Group();p.position.set(0,9,z);g.add(p);box(p,0x34435b,0,-4,0,2,8,2);box(p,0x382c24,1,-8,0,3,2,2);legs.push(p)}g.userData.legs=legs;return g}const gates=[];const cargoTractor=new T.Group(),cargoTrailer=new T.Group();const front=bale(cargoTractor,27,10,0),rear=bale(cargoTractor,-20,9,0);const trailerCargo=Array.from({length:6},(_,i)=>bale(cargoTrailer,-14+Math.floor(i/2)*14,11,i%2?5:-5));let parkedTractor;let signature='',player,horse,cows=[],young=[],wagon,loads=new T.Group();loads.add(cargoTractor,cargoTrailer);scene.add(loads);const roofGeometry=gableRoof(),pondGeometry=new T.CylinderGeometry(1,1,.6,32);function rebuild(d){gates.length=0;
 for(const sign of signs.children){sign.material.map.dispose();sign.material.dispose();}
 signs.clear();
 for(const place of [...d.places,{key:'stable',name:'Stable',x:235,y:550}])addSign(place);for(let o of world.children){if(o.geometry?.attributes?.color||o.userData.surface){o.geometry.dispose();o.material.dispose();}else if(o.isInstancedMesh){if(!o.userData.sharedGeometry)o.geometry.dispose();o.dispose();}}clear(world);terrain(d);for(let p of d.paddocks){let {x,y,w,h}=p;let blades=new T.InstancedMesh(new T.ConeGeometry(.8,3,3),mat(0x456d35),220);blades.count=0;let dummy=new T.Object3D();for(let j=0;j<220;j++){let xx=x+5+(j*47%Math.max(1,w-10)),zz=y+5+(j*29%Math.max(1,h-10));if(!pointIn(xx,zz,p.poly))continue;dummy.position.set(xx,1+elevation(xx,zz),zz);dummy.scale.set(1,.65+(j%7)*.13,1);dummy.updateMatrix();blades.setMatrixAt(blades.count++,dummy.matrix);}world.add(blades);for(let [a,b] of p.edges)fence(a[0],a[1],b[0],b[1]);let gx=p.gx,gy=p.gy,half=p.gateHalf;let gate=new T.Group();world.add(gate);gates.push(gate);gate.position.set(gx-half,0,gy);gate.rotation.y=p.open?Math.PI/2:0;for(let h of [2,4,6])box(gate,0xc3ad77,half,h,0,half*2,1.3,1.3);for(let x of [0,half*.67,half*1.33,half*2])box(gate,0xb49c68,x,4,0,1.5,8,1.5);box(world,0xd9b64b,gx-half,4.5,gy,2,9,2);box(world,0xd9b64b,gx+half,4.5,gy,2,9,2);box(world,0x8bbbc9,x+w/2,2,y+25,15,4,10)}for(let p of d.places){if(p.key==='herd'){for(const [[x,z],[X,Z]] of d.penFence)fence(x,z,X,Z);continue}box(world,buildingColors[p.key]||0x985d42,p.x,12,p.y,p.w,24,p.h);mesh(world,roofGeometry,0x4f5653,p.x,24,p.y,p.w+4,p.key==='market'?13:9,p.h+4);box(world,0x49382c,p.x,8,p.y+p.h/2+.5,p.key==='feed'?38:p.key==='market'?28:14,p.key==='feed'?18:16,1)}box(world,0x765239,115,0,545,85,1,65);for(let i=0;i<5;i++)box(world,0x9a744e,78+i*15,1,545,5,1,55);box(world,0x956744,235,10,550,50,20,40);for(let p of d.scenery?.ponds||[]){let m=mesh(world,pondGeometry,0x527f94,p.x,.2,p.y,p.rx,1,p.ry);m.userData.pond=true;}for(const [i,t] of d.scenery.trees.entries()){
 const size=.8+(i%7)*.07;
 mesh(world,cyl,0x79583d,t.x,7*size,t.y,1.6,14*size,1.6);
 ball(world,0x355b35,t.x,18*size,t.y,8*size,12*size,8*size);
 ball(world,0x547c3c,t.x+3,22*size,t.y-2,6*size,8*size,6*size);
}const creek=d.scenery.creek.flatMap(([x,z],i,points)=>{
 if(i===points.length-1)return [[x,z]];
 const [X,Z]=points[i+1],steps=Math.ceil(Math.hypot(X-x,Z-z)/4);
 return Array.from({length:steps},(_,j)=>[x+(X-x)*j/steps,z+(Z-z)*j/steps]);
});creekRibbon(creek);for(let o of world.children){if(o.geometry?.attributes?.color||o.userData.surface||o.isInstancedMesh)continue;let a=o.userData.rail;if(a){let [x,z,X,Z,H]=a,y=elevation(x,z)+H,Y=elevation(X,Z)+H,v=new T.Vector3(X-x,Y-y,Z-z);o.position.set((x+X)/2,(y+Y)/2,(z+Z)/2);o.scale.x=v.length();o.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),v.normalize());}else{o.position.y+=elevation(o.position.x,o.position.z);}}sceneryBatches();}
 const herdBatches=[];
 function rebuildHerdBatches(){
  for(const {batch} of herdBatches){actors.remove(batch);batch.dispose();}
  herdBatches.length=0;
  const parts=new Map();
  for(const animal of [...cows,...young]){
   actors.remove(animal);
   animal.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const key=mesh.geometry.id+'/'+mesh.material.id;
    if(!parts.has(key))parts.set(key,[]);
    parts.get(key).push(mesh);
   });
  }
  for(const meshes of parts.values()){
   const {geometry,material}=meshes[0];
   const batch=new T.InstancedMesh(geometry,material,meshes.length);
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
   batch.frustumCulled=false;
   actors.add(batch);
   herdBatches.push({batch,meshes});
  }
 }
 const along=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3(),basis=new T.Matrix4();
 function groundVehicle(object,x,z,heading,wheelbase,track){
  const c=Math.cos(heading),s=Math.sin(heading);
  const rise=elevation(x+c*wheelbase,z+s*wheelbase)-elevation(x-c*wheelbase,z-s*wheelbase);
  const roll=elevation(x-s*track,z+c*track)-elevation(x+s*track,z-c*track);
  along.set(c,rise/(2*wheelbase),s).normalize();
  across.set(-s,roll/(2*track),c).normalize();
  up.crossVectors(across,along).normalize();
  across.crossVectors(along,up);
  object.quaternion.setFromRotationMatrix(basis.makeBasis(along,up,across));
  object.position.set(x,elevation(x,z),z);
 }
 const pivot=(from,to,dt)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*(1-Math.exp(-dt*12));
 let lastX,lastY,penSig="",feedSig="",lastTime=0,cameraYaw,clearFraction=1;const eye=new T.Vector3(),look=new T.Vector3(),aim=new T.Vector3(),penActors=new T.Group(),feedActors=new T.Group();scene.add(penActors,feedActors);return function(d){renderer.domElement.style.display=d.on&&!contextLost?'block':'none';if(contextLost)return false;if(!d.on){cameraYaw=undefined;lastTime=0;return;}const now=performance.now(),lowPower=renderer.getPixelRatio()>1||navigator.hardwareConcurrency<=4;if(lowPower&&lastTime&&now-lastTime<28)return;const dt=Math.min(.1,(now-lastTime)/1000);lastTime=now;const layout=d.width+":"+d.paddocks.length;if(layout!==signature){signature=layout;rebuild(d)}for(let i=0;i<gates.length;i++)gates[i].rotation.y=pivot(gates[i].rotation.y,d.paddocks[i].open?Math.PI/2:0,dt);let count=d.cows.length, calfCount=Math.min(count,Math.ceil(d.calves/3));if(cows.length!==count||!player||player.userData.mounted!==d.mounted||player.userData.walk!==d.walk||player.userData.profile!==JSON.stringify(d.profile)||!!horse!==!!(d.owned&&!d.mounted)||young.length!==calfCount||!!wagon!==!!d.trailerOwned){clear(actors);cows=d.cows.map(a=>{let g=animal(false,a.color,a.face);g.scale.setScalar(a.scale*d.scale);actors.add(g);return g});player=d.walk?person(d.profile.shirt):d.mounted?animal(true,d.profile.horseColor,d.profile.horseColor):tractor();player.userData.walk=d.walk;player.userData.profile=JSON.stringify(d.profile);parkedTractor=(d.walk||d.mounted)?tractor():null;if(parkedTractor)actors.add(parkedTractor);player.userData.mounted=d.mounted;if(d.mounted)rider(player,d.profile.shirt);actors.add(player);young=Array.from({length:calfCount},(_,i)=>{let a=d.cows[i],g=animal(false,a.color,a.face);g.scale.setScalar(.58*d.scale);actors.add(g);return g});wagon=d.trailerOwned?trailer():null;if(wagon)actors.add(wagon);horse=d.owned&&!d.mounted?animal(true,d.profile.horseColor,d.profile.horseColor):null;if(horse)actors.add(horse);rebuildHerdBatches();}d.cows.forEach((a,i)=>{let g=cows[i];g.position.set(a.x,elevation(a.x,a.y),a.y);g.rotation.y=-a.angle;g.userData.legs.forEach((l,j)=>l.rotation.z=Math.sin(d.clock*3+i+j*Math.PI)*.13)});young.forEach((g,i)=>{let a=d.cows[i];g.position.set(a.x-8,elevation(a.x-8,a.y+8),a.y+8);g.rotation.y=-a.angle});
 if(parkedTractor&&d.parked){groundVehicle(parkedTractor,d.parked.x,d.parked.y,d.parked.heading,10*d.scale,9*d.scale);}if(horse)horse.position.set(d.hx,elevation(d.hx,d.hy),d.hy);
 let ps=JSON.stringify([d.heifers,d.penHay>0]);if(ps!==penSig){penSig=ps;clear(penActors);for(let i=0;i<Math.min(14,d.heifers||0);i++){let x=188+i%5*20,z=55+Math.floor(i/5)*28,g=animal(false,0x30322b,0x30322b);g.scale.setScalar(.75*d.scale);g.position.set(x,elevation(x,z),z);penActors.add(g);}if(d.penHay>0)bale(penActors,276,elevation(276,145)+5*d.scale,145,d.scale);}
 const feedKey=JSON.stringify(d.feedPlan);
 if(feedKey!==feedSig){
  feedSig=feedKey;
  clear(feedActors);
  for(const f of d.feedPlan){
   const angle=f.heading||0;
   if(f.method==='unroll'){
    const length=f.length||12,offset=f.forward?length/2:0;
    for(let start=0;start<length;start+=3){
     const size=Math.min(3,length-start);
     const shift=start+size/2-length/2+offset;
     const x=f.x+Math.cos(angle)*shift,z=f.y+Math.sin(angle)*shift;
     const hay=box(feedActors,0xd7b75d,x,0,z,size+.1,.7,6);
     groundVehicle(hay,x,z,angle,1.5,3);
     hay.position.y+=.45;
    }
   }else{
    const y=elevation(f.x,f.y);
    if(f.method==='ring'){
     for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const rail=box(feedActors,0x777669,f.x+Math.cos(a)*8,y+2.4,f.y+Math.sin(a)*8,6.2,2,.6);
      rail.rotation.y=-a+Math.PI/2;
     }
    }
    bale(feedActors,f.x,y+5*d.scale,f.y,d.scale);
   }
  }
 }
 const tp=(d.walk||d.mounted)?d.parked:{x:d.x,y:d.y,heading:d.heading};
 cargoTrailer.visible=!!wagon;
 if(wagon){
  const pose=d.towPose||d.park;
  groundVehicle(wagon,pose.x,pose.y,pose.heading||0,13*d.scale,11*d.scale);
  cargoTrailer.position.copy(wagon.position);
  cargoTrailer.rotation.copy(wagon.rotation);
  trailerCargo.forEach((b,i)=>{b.visible=d.trailerBales[i]>0;});
 }
 cargoTractor.visible=!!tp;
 if(tp){
  groundVehicle(cargoTractor,tp.x,tp.y,tp.heading,10*d.scale,9*d.scale);
  front.position.y=10+d.loader*5;
  front.visible=d.frontBale>0;
  rear.visible=d.rearBale>0&&!d.hitched;
 }
 if(player.userData.bucket)player.userData.bucket.position.y=5+d.loader*5;if(!d.mounted&&!d.walk)groundVehicle(player,d.x,d.y,d.heading,10*d.scale,9*d.scale);
 else{player.position.set(d.x,elevation(d.x,d.y),d.y);player.rotation.y=-d.heading;}let moving=Math.hypot(d.x-(lastX??d.x),d.y-(lastY??d.y))>.05;lastX=d.x;lastY=d.y;player.userData.legs?.forEach((l,j)=>l.rotation.z=moving?Math.sin(d.clock*12+j*Math.PI/2)*.5:0);let w=api.canvas.clientWidth,h=api.canvas.clientHeight;if(!w||!h)return;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;
 const portraitFov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(24))/camera.aspect));
 camera.fov=T.MathUtils.clamp(portraitFov,65,95);
 camera.updateProjectionMatrix()}player.scale.setScalar(d.scale);
 if(parkedTractor)parkedTractor.scale.setScalar(d.scale);
 if(wagon)wagon.scale.setScalar(d.scale);
 if(horse)horse.scale.setScalar(d.scale);
 cargoTractor.scale.setScalar(d.scale);cargoTrailer.scale.setScalar(d.scale);
 player.visible=d.cameraMode!==1;
 const first=cameraYaw===undefined;
 cameraYaw=first?(d.viewYaw ?? d.heading):pivot(cameraYaw,d.viewYaw ?? d.heading,dt);
 const cos=Math.cos(cameraYaw),sin=Math.sin(cameraYaw);
 const ground=elevation(d.x,d.y);
 const anchor={x:d.x,y:d.y,z:ground+(d.mounted?16:13)};
 const dist=d.cameraMode===1?3:d.cameraMode===2?88:57;
 const wanted={x:d.x-cos*dist,y:d.y-sin*dist,z:ground+(d.cameraMode===1?16:d.cameraMode===2?55:32)};
 const available=d.cameraPathFraction(anchor,wanted,elevation);
 const blend=first?1:1-Math.exp(-dt*10);
 clearFraction=first?available:Math.min(available,clearFraction+(available-clearFraction)*blend);
 if(d.cameraMode!==1&&clearFraction<.36){
  // A short chase arm can put the lens inside the cab. Lift above the model and nearby roofs.
  const lift=clearFraction<.08?62:49;
  eye.set(d.x-cos*6,ground+lift,d.y-sin*6);
 }else if(available<.08){
  eye.set(d.x-cos*6,ground+62,d.y-sin*6);
 }else{
  eye.set(anchor.x+(wanted.x-anchor.x)*clearFraction,
    anchor.z+(wanted.z-anchor.z)*clearFraction,anchor.y+(wanted.y-anchor.y)*clearFraction);
 }
 const lookAhead=d.cameraMode===1?22:clearFraction<.36?0:10;
 aim.set(d.x+cos*lookAhead,ground+8+(d.viewPitch||0)*46,d.y+sin*lookAhead);
 camera.position.copy(eye);
 look.lerp(aim,blend);
 camera.lookAt(look);
 for(const sign of signs.children){
  sign.visible=Math.hypot(sign.position.x-d.x,sign.position.z-d.y)<160;
 }
 for(const animal of cows)animal.updateMatrixWorld(true);
 for(const calf of young)calf.updateMatrixWorld(true);
 for(const {batch,meshes} of herdBatches){
  meshes.forEach((mesh,i)=>batch.setMatrixAt(i,mesh.matrixWorld));
  batch.instanceMatrix.needsUpdate=true;
 }
 renderer.render(scene,camera)}
};
window.dispatchEvent(new Event('ranch3d-ready'));
