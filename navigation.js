'use strict';

const routeCell = 8;
const obstacleCell = 64;
const routeGrids = new Map();
const obstacleIndexes = new Map();
let terrainSamples;
import('./terrain-data.js').then(({ terrainData }) => {
  terrainSamples = terrainData;
  routeGrids.clear();
}).catch(() => {});

function groundSample(x,y) {
  if (!terrainSamples) return 0;
  const {n,step,x0,z0,values}=terrainSamples;
  const u=clamp((x-x0)/step,0,n-1),v=clamp((y-z0)/step,0,n-1);
  const i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v));
  const a=u-i,b=v-j,k=j*n+i;
  const nw=values[k],ne=values[k+1],sw=values[k+n],se=values[k+n+1];
  return (a+b<=1 ? nw+a*(ne-nw)+b*(sw-nw) : se+(1-a)*(sw-se)+(1-b)*(ne-se))/10;
}

function gateMask() { return s.paddocks.map(p=>Number(p.gate)).join(''); }

function buildingBounds(place) {
  return [place.x-place.w/2,place.y-place.h/2,place.x+place.w/2,place.y+place.h/2];
}

const stablePlace={key:'stable',name:'Stable',x:235,y:550,w:50,h:40};

function penEdges(place){
  const [x,y,X,Y]=buildingBounds(place);
  return [
    [[x,y],[X,y]],[[x,y],[x,Y]],[[X,y],[X,Y]],[[place.x,y],[place.x,Y]],
    [[x,Y],[x+50,Y]],[[x+90,Y],[place.x,Y]],
    [[place.x,Y],[place.x+50,Y]],[[place.x+90,Y],[X,Y]],
  ];
}

function equipmentDestination(pose,length,width) {
  return {x:pose.x,y:pose.y,equipment:{heading:pose.heading||0,length,width}};
}

function parkedEquipment() {
  const spots=[];
  if((walk||life().mounted)&&parked)spots.push(equipmentDestination(parked,tractorBody.length,tractorBody.width));
  if(s.trailerOwned&&!s.hitched)spots.push(equipmentDestination(parkedTrailer(),trailerBody.length,trailerBody.width));
  return spots;
}

function collisionIndex(includeEquipment=false) {
  const equipment=includeEquipment?parkedEquipment():[];
  const key=gateMask()+(includeEquipment?'/'+JSON.stringify(equipment):'');
  if (obstacleIndexes.has(key)) return obstacleIndexes.get(key);
  const buckets=new Map();
  const insert=(bounds,distance)=>{
    const [x,y,X,Y]=bounds;
    for(let j=Math.floor((y-18)/obstacleCell);j<=Math.floor((Y+18)/obstacleCell);j++){
      for(let i=Math.floor((x-18)/obstacleCell);i<=Math.floor((X+18)/obstacleCell);i++){
        const code=i+','+j;
        if(!buckets.has(code))buckets.set(code,[]);
        buckets.get(code).push(distance);
      }
    }
  };
  const rail=([x,y],[X,Y])=>insert(
    [Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y)],
    (a,b)=>segDist(a,b,[x,y],[X,Y]));
  const box=(bounds)=>{
    const [x,y,X,Y]=bounds;
    insert(bounds,(a,b)=>a>x&&a<X&&b>y&&b<Y?
      -Math.min(a-x,X-a,b-y,Y-b):Math.hypot(Math.max(x-a,0,a-X),Math.max(y-b,0,b-Y)));
  };
  s.paddocks.forEach((p,i)=>padEdges(i,p.gate).forEach(([a,b])=>rail(a,b)));
  for(const place of places){
    if(place.key==='herd')penEdges(place).forEach(([a,b])=>rail(a,b));
    else box(buildingBounds(place));
  }
  box(buildingBounds(stablePlace));
  for(const t of farmScenery.trees)insert([t.x-4,t.y-4,t.x+4,t.y+4],(x,y)=>Math.hypot(x-t.x,y-t.y)-4);
  for(const p of farmScenery.ponds)insert([p.x-p.rx,p.y-p.ry,p.x+p.rx,p.y+p.ry],
    (x,y)=>(Math.hypot((x-p.x)/p.rx,(y-p.y)/p.ry)-1)*Math.min(p.rx,p.ry));
  for(const {x,y,equipment:body} of equipment){
    const radius=body.width/2,half=Math.max(0,body.length/2-radius);
    const a=[x-Math.cos(body.heading)*half,y-Math.sin(body.heading)*half];
    const b=[x+Math.cos(body.heading)*half,y+Math.sin(body.heading)*half];
    insert([Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,
      Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius],(X,Y)=>segDist(X,Y,a,b)-radius);
  }
  const index={key,buckets,width:worldW()};
  if(obstacleIndexes.size>=6)obstacleIndexes.clear();
  obstacleIndexes.set(key,index);
  return index;
}

function clearance(index,x,y) {
  let distance=Math.min(x-10,index.width-10-x,y-10,590-y);
  const bucket=index.buckets.get(Math.floor(x/obstacleCell)+','+Math.floor(y/obstacleCell));
  if(bucket)for(const measure of bucket)distance=Math.min(distance,measure(x,y));
  return distance;
}

function travelClear(x,y,X,Y,r,grade=false,index=collisionIndex()) {
  const length=Math.hypot(X-x,Y-y),steps=Math.max(1,Math.ceil(length/3));
  let previous=clearance(index,x,y),height=grade?groundSample(x,y):0;
  for(let i=1;i<=steps;i++){
    const t=i/steps,a=x+(X-x)*t,b=y+(Y-y)*t,current=clearance(index,a,b);
    // Old saves can start inside a new footprint. Permit movement toward its nearest edge.
    if(current<r&&current<=previous+.0001)return false;
    if(grade){
      const next=groundSample(a,b);
      if(Math.abs(next-height)>.9*length/steps+.05)return false;
      height=next;
    }
    previous=current;
  }
  return true;
}

function routeGrid(radius,grade,index) {
  const key=index.key+':'+radius+':'+grade;
  if(routeGrids.has(key))return routeGrids.get(key);
  if(routeGrids.size>=10)routeGrids.clear();
  const columns=Math.floor(index.width/routeCell)+1,rows=Math.floor(600/routeCell)+1;
  const free=new Uint8Array(columns*rows),heights=new Float32Array(free.length);
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const id=j*columns+i,x=i*routeCell,y=j*routeCell;
    free[id]=Number(clearance(index,x,y)>=radius);
    if(grade&&free[id])heights[id]=groundSample(x,y);
  }
  const grid={columns,rows,free,heights};
  routeGrids.set(key,grid);
  return grid;
}

class RouteQueue {
  entries=[];
  push(id,priority) {
    const entries=this.entries,entry={id,priority};
    let child=entries.length;
    entries.push(entry);
    while(child>0){
      const parent=(child-1)>>1;
      if(entries[parent].priority<=priority)break;
      entries[child]=entries[parent];child=parent;
    }
    entries[child]=entry;
  }
  pop() {
    const entries=this.entries,first=entries[0],last=entries.pop();
    if(!entries.length)return first.id;
    let parent=0;
    while(parent*2+1<entries.length){
      let child=parent*2+1;
      if(entries[child+1]&&entries[child+1].priority<entries[child].priority)child++;
      if(entries[child].priority>=last.priority)break;
      entries[parent]=entries[child];parent=child;
    }
    entries[parent]=last;
    return first.id;
  }
}

const routeNeighbors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];

function planRoute(start,goal,radius,grade=false,avoid=null,index=collisionIndex()) {
  const clear=(a,b)=>travelClear(a.x,a.y,b.x,b.y,radius,grade,index) &&
    (!avoid||segDist(avoid.x,avoid.y,[a.x,a.y],[b.x,b.y])>avoid.radius);
  if(clearance(index,goal.x,goal.y)<radius)return null;
  if(clear(start,goal))return [goal];
  const {columns,rows,free,heights}=routeGrid(radius,grade,index);
  const point=id=>({x:id%columns*routeCell,y:Math.floor(id/columns)*routeCell});
  function anchor(position,leaving) {
    const x=Math.round(position.x/routeCell),y=Math.round(position.y/routeCell);
    let best=-1,distance=Infinity;
    const reach=leaving&&clearance(index,position.x,position.y)<radius?9:5;
    for(let j=Math.max(0,y-reach);j<=Math.min(rows-1,y+reach);j++){
      for(let i=Math.max(0,x-reach);i<=Math.min(columns-1,x+reach);i++){
        const id=j*columns+i,p=point(id),d=Math.hypot(position.x-p.x,position.y-p.y);
        if(free[id]&&d<distance&&(leaving?clear(position,p):clear(p,position))){
          best=id;distance=d;
        }
      }
    }
    return best;
  }
  const from=anchor(start,true),to=anchor(goal,false);
  if(from<0||to<0)return null;
  const previous=new Int32Array(free.length).fill(-1),cost=new Float32Array(free.length).fill(Infinity);
  const open=new RouteQueue();
  const end=point(to),closed=new Uint8Array(free.length);
  cost[from]=0;open.push(from,0);
  while(open.entries.length){
    const id=open.pop();
    if(id===to){
      const path=[goal];
      for(let step=to;step!==-1;step=previous[step])path.push(point(step));
      path.reverse();
      const smooth=[];
      let current=start;
      for(let i=0;i<path.length;){
        let next=i;
        for(let j=i+1;j<path.length&&j<=i+20;j++){
          if(!clear(current,path[j]))break;
          next=j;
        }
        current=path[next];smooth.push(current);i=next+1;
      }
      return smooth;
    }
    if(closed[id])continue;
    closed[id]=1;
    const x=id%columns,y=Math.floor(id/columns);
    for(const [dx,dy] of routeNeighbors){
      const nx=x+dx,ny=y+dy,next=ny*columns+nx;
      if(nx<0||nx>=columns||ny<0||ny>=rows||!free[next]||closed[next])continue;
      if(dx&&dy&&(!free[id+dx]||!free[id+dy*columns]))continue;
      const length=Math.hypot(dx,dy)*routeCell;
      if(grade&&Math.abs(heights[next]-heights[id])>.85*length)continue;
      if(avoid&&Math.hypot(nx*routeCell-avoid.x,ny*routeCell-avoid.y)<avoid.radius)continue;
      if(!clear(point(id),point(next)))continue;
      const score=cost[id]+length;
      if(score>=cost[next])continue;
      previous[next]=id;cost[next]=score;
      open.push(next,score+Math.hypot(nx*routeCell-end.x,ny*routeCell-end.y));
    }
  }
  return null;
}

function driveProfile(forRoute=!!target) {
  // Give a map-assisted herd transfer room for the animals following the player.
  const leadingRoute=s.moving&&forRoute;
  if(walk)return {radius:leadingRoute?4:2.5,turn:9,grade:false};
  if(life().mounted)return {radius:leadingRoute?7:4.5,turn:5,grade:false};
  return {radius:s.hitched?8.5:leadingRoute?12:7.2,turn:s.hitched?1.8:2.5,grade:true};
}

function gateApproach(i) {
  const gate=gatePoint(i),inside=insidePad(i,s.x,s.y);
  return {x:gate.x,y:gate.y+(inside?-27:27),gate:i};
}

function mapDestination(x,y) {
  for(let i=0;i<s.paddocks.length;i++){
    const gate=gatePoint(i);
    if(Math.abs(y-gate.y)<8&&Math.abs(x-gate.x)<gate.half)return gateApproach(i);
  }
  const equipment=parkedEquipment().find(p=>Math.hypot(p.x-x,p.y-y)<p.equipment.length/2+3);
  if(equipment)return equipment;
  const place=[...places,stablePlace].find(p=>{
    if(p.key==='herd')return false;
    const [a,b,A,B]=buildingBounds(p);
    return x>=a&&x<=A&&y>=b&&y<=B;
  });
  return place?{x,y,place}:{x:clamp(x,15,worldW()-15),y:clamp(y,15,585)};
}

function approachPoints(goal,radius) {
  if(goal.equipment){
    const {heading,length,width}=goal.equipment;
    return [0,Math.PI/2,Math.PI,-Math.PI/2].map((offset,i)=>{
      const angle=heading+offset,reach=(i%2?width:length)/2+radius+4;
      return {x:goal.x+Math.cos(angle)*reach,y:goal.y+Math.sin(angle)*reach};
    }).sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y));
  }
  if(!goal.place)return [goal];
  const p=goal.place,[x,y,X,Y]=buildingBounds(p),offset=radius+4;
  return [{x:p.x,y:Y+offset},{x:p.x,y:y-offset},{x:x-offset,y:p.y},{x:X+offset,y:p.y}]
    .sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y));
}

function destinationPlan(goal,profile,avoid=null) {
  for(const endpoint of approachPoints(goal,profile.radius)){
    const path=planRoute(s,endpoint,profile.radius,profile.grade,avoid,collisionIndex(true));
    if(path)return path;
  }
  return null;
}

let activeRoute;
function navigationKey(profile) {
  return collisionIndex(true).key+':'+profile.radius+':'+!!terrainSamples;
}

function setActiveRoute(goal,profile,path=destinationPlan(goal,profile)) {
  activeRoute={goal,key:navigationKey(profile),path,progress:0,x:s.x,y:s.y,retryAt:null};
}

function navigationWaypoint(dt,profile) {
  if(unrollRun)return target;
  if(activeRoute?.goal!==target||activeRoute.key!==navigationKey(profile))setActiveRoute(target,profile);
  const route=activeRoute;
  if(route.path&&Math.hypot(s.x-route.x,s.y-route.y)>3){
    route.x=s.x;route.y=s.y;route.progress=0;
  }else route.progress+=dt;
  if(route.retryAt&&Math.hypot(s.x-route.retryAt.x,s.y-route.retryAt.y)>32)route.retryAt=null;
  if(route.path&&route.progress>2.65&&!route.retryAt){
    const blocked=route.path[0];
    const angle=Math.atan2(blocked.y-s.y,blocked.x-s.x);
    const avoid={x:s.x+Math.cos(angle)*18,y:s.y+Math.sin(angle)*18,radius:11};
    route.path=destinationPlan(target,profile,avoid);
    route.progress=0;route.retryAt={x:s.x,y:s.y};
  }
  if(!route.path||route.progress>3.2){
    target=null;activeRoute=null;
    record('Can’t reach that spot. Pick a clear spot or drive there yourself.');
    return null;
  }
  const path=route.path;
  while(path.length>1&&Math.hypot(path[0].x-s.x,path[0].y-s.y)<4 &&
      travelClear(s.x,s.y,path[1].x,path[1].y,profile.radius,profile.grade,collisionIndex(true)))path.shift();
  const next=path[0];
  if(path.length===1&&Math.hypot(next.x-s.x,next.y-s.y)<3){
    if(Number.isFinite(target.heading))heading=target.heading;
    target=null;activeRoute=null;
    return null;
  }
  return next;
}

function hitchedTrailer(x,y,heading,yaw=s.trailerHeading??heading){
  return {x:x-tractorBody.hitch*Math.cos(heading)-trailerBody.drawbar*Math.cos(yaw),y:y-tractorBody.hitch*Math.sin(heading)-trailerBody.drawbar*Math.sin(yaw),heading:yaw};
}

function rigStep(x,y,X,Y,from,to,profile) {
  if(x===X&&y===Y&&from===to)return true;
  const index=collisionIndex(true);
  const {radius,grade}=profile;
  if((x!==X||y!==Y)&&!travelClear(x,y,X,Y,radius,grade,index))return false;
  let yaw;
  if(!walk&&!life().mounted&&s.hitched){
    const before=hitchedTrailer(x,y,from);
    const hitchX=X-tractorBody.hitch*Math.cos(to),hitchY=Y-tractorBody.hitch*Math.sin(to);
    yaw=Math.atan2(hitchY-before.y,hitchX-before.x);
    const bend=Math.abs(wrapAngle(to-yaw));
    if(bend>1.28&&bend>Math.abs(wrapAngle(from-before.heading)))return false;
    const after=hitchedTrailer(X,Y,to,yaw);
    for(const reach of [-9,0,9]){
      const a=before.x+Math.cos(before.heading)*reach,b=before.y+Math.sin(before.heading)*reach;
      const c=after.x+Math.cos(yaw)*reach,d=after.y+Math.sin(yaw)*reach;
      if(Math.hypot(c-a,d-b)>.01&&!travelClear(a,b,c,d,reach===0?7.8:6,grade,index))return false;
    }
  }
  s.x=X;s.y=Y;heading=to;
  if(yaw!==undefined)s.trailerHeading=yaw;
  return true;
}

let recoveryPoses=[];
let recoveryRanch;

function recoveryKey() {
  return [walk,life().mounted,s.hitched].join('/');
}

function safePose(pose,profile,index=collisionIndex(true)) {
  if(clearance(index,pose.x,pose.y)<profile.radius+2)return false;
  if(!walk&&!life().mounted&&s.hitched){
    const trailer=hitchedTrailer(pose.x,pose.y,pose.heading,pose.yaw??pose.heading);
    for(const offset of [-9,0,9]){
      if(clearance(index,trailer.x+Math.cos(trailer.heading)*offset,
          trailer.y+Math.sin(trailer.heading)*offset)<9)return false;
    }
  }
  return true;
}

function rememberRecoveryPose() {
  if(recoveryRanch!==s){recoveryRanch=s;recoveryPoses=[];}
  const last=recoveryPoses.at(-1),mode=recoveryKey();
  if(last?.mode===mode&&Math.hypot(s.x-last.x,s.y-last.y)<9)return;
  const pose={x:s.x,y:s.y,heading,yaw:s.trailerHeading,mode};
  if(safePose(pose,driveProfile(false))){
    recoveryPoses.push(pose);
    if(recoveryPoses.length>32)recoveryPoses.shift();
  }
}

function crossesClosedRail(start,end){
  const side=(x,y,a,b)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
  const rails=s.paddocks.flatMap((p,i)=>padEdges(i,p.gate)).concat(penEdges(places[0]));
  const from=[start.x,start.y],to=[end.x,end.y];
  return rails.some(([a,b])=>side(start.x,start.y,a,b)*side(end.x,end.y,a,b)<0&&
    side(a[0],a[1],from,to)*side(b[0],b[1],from,to)<0);
}

function recoverPlayer() {
  const profile=driveProfile(false),index=collisionIndex(true);
  const region=(x,y)=>s.paddocks.findIndex((_,i)=>insidePad(i,x,y));
  const currentRegion=region(s.x,s.y),mode=recoveryKey();
  const candidates=(recoveryRanch===s?recoveryPoses:[]).filter(p=>p.mode===mode);
  for(const radius of [8,16,24,32,44,56]){
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12;
      candidates.push({x:s.x+Math.cos(angle)*radius,y:s.y+Math.sin(angle)*radius,heading,yaw:s.trailerHeading});
    }
  }
  candidates.sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y));
  const pose=candidates.find(p=>{
    const distance=Math.hypot(p.x-s.x,p.y-s.y);
    if(distance<5||distance>56||region(p.x,p.y)!==currentRegion||!safePose(p,profile,index)||
        !travelClear(s.x,s.y,p.x,p.y,profile.radius,profile.grade,index))return false;
    if(walk||life().mounted||!s.hitched)return true;
    const from=hitchedTrailer(s.x,s.y,heading);
    const to=hitchedTrailer(p.x,p.y,p.heading,p.yaw??p.heading);
    return [-9,0,9].every(offset=>travelClear(
      from.x+Math.cos(from.heading)*offset,from.y+Math.sin(from.heading)*offset,
      to.x+Math.cos(to.heading)*offset,to.y+Math.sin(to.heading)*offset,7.8,true,index));
  });
  if(!pose){record('No clear spot nearby. Reverse away from the obstacle or open the gate.');return false;}
  if(unrollRun)pauseUnroll();
  target=null;activeRoute=null;
  s.x=pose.x;s.y=pose.y;heading=pose.heading;
  if(life().mounted){life().horseX=s.x;life().horseY=s.y;}
  else if(!walk&&s.hitched)s.trailerHeading=pose.yaw??heading;
  record('Moved to a clear spot nearby.');
  changed();
  return true;
}

const cameraBuildings=[...places.filter(p=>p.key!=='herd'),stablePlace];

function cameraPathFraction(from,to,heightAt) {
  const distance=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
  const count=Math.max(1,Math.ceil(distance/1.5));
  const boxes=cameraBuildings.map(p=>({bounds:buildingBounds(p),height:heightAt(p.x,p.y)+46}));
  const equipment=parkedEquipment();
  const fences=collisionIndex();
  if(s.hitched){
    const tractor=tractorPosition();
    if(tractor){
      const tow=hitchedTrailer(tractor.x,tractor.y,tractor.heading);
      equipment.push(equipmentDestination(tow,trailerBody.length,trailerBody.width));
    }
  }
  const nearbyTrees=farmScenery.trees.filter(p=>Math.hypot(p.x-from.x,p.y-from.y)<distance+15);
  for(let i=1;i<=count;i++){
    const t=i/count,x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t,z=from.z+(to.z-from.z)*t;
    const ground=heightAt(x,y);
    if(z<ground+2||(z<ground+10&&clearance(fences,x,y)<2)||boxes.some(({bounds:[a,b,A,B],height})=>
      z<height+2&&x>a-2&&x<A+2&&y>b-2&&y<B+2)||
      equipment.some(p=>z<heightAt(p.x,p.y)+18&&Math.hypot(x-p.x,y-p.y)<p.equipment.length/2+2)||
      nearbyTrees.some(p=>z<heightAt(p.x,p.y)+31&&Math.hypot(x-p.x,y-p.y)<8)){
      return (i-1)/count;
    }
  }
  return 1;
}
