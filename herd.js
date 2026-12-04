'use strict';

const cowRadius=8;
const cowSpacing=19;
let herdFormation;

function formationSlots(anchor,pasture,count) {
  const index=collisionIndex(),slots=[];
  const gates=s.paddocks.map((_,i)=>gatePoint(i));
  const cx=Math.round(anchor.x/22)*22,cy=Math.round(anchor.y/22)*22;
  for(let ring=0;ring<=16&&slots.length<count;ring++){
    for(let j=-ring;j<=ring;j++)for(let i=-ring;i<=ring;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue;
      const x=cx+i*22,y=cy+j*22;
      if(clearance(index,x,y)<cowRadius+1)continue;
      if(pasture>=0?!insidePad(pasture,x,y,12):atPad(x,y)>=0)continue;
      if(s.moving&&(Math.hypot(x-anchor.x,y-anchor.y)<24||gates.some(g=>gateDistance(g,x,y)<42)))continue;
      slots.push({x,y});
    }
  }
  return slots.sort((a,b)=>Math.hypot(a.x-anchor.x,a.y-anchor.y)-Math.hypot(b.x-anchor.x,b.y-anchor.y)).slice(0,count);
}

function paddockAnchor(i) {
  const box=paddockBox(i);
  const feed=s.feedPlan.find(f=>f.pad===i);
  return feed||{x:box.x+box.w/2,y:box.y+box.h/2};
}

function assignHerdSlots(anchor,pasture,count) {
  const slots=formationSlots(anchor,pasture,count);
  const order=cowPositions.map((cow,i)=>({cow,i})).sort((a,b)=>
    Math.hypot(a.cow.x-anchor.x,a.cow.y-anchor.y)-Math.hypot(b.cow.x-anchor.x,b.cow.y-anchor.y));
  const goals=[];
  for(const {cow,i} of order){
    let nearest=-1,distance=Infinity;
    for(const [j,slot] of slots.entries()){
      const d=Math.hypot(cow.x-slot.x,cow.y-slot.y);
      if(d<distance){distance=d;nearest=j;}
    }
    if(nearest>=0)goals[i]=slots.splice(nearest,1)[0];
  }
  return goals;
}

function cowStep(cow,point,speed,dt,index) {
  const angle=Math.atan2(point.y-cow.y,point.x-cow.x);
  const spacing=cow.cross?11:cowSpacing;
  const distance=Math.min(speed*dt,Math.hypot(point.x-cow.x,point.y-cow.y));
  if(distance<.12)return false;
  const startX=cow.x,startY=cow.y;
  for(const offset of [0,.34,-.34,.68,-.68,1.02,-1.02,1.37,-1.37,1.8,-1.8,2.3,-2.3]){
    const yaw=angle+offset,x=startX+Math.cos(yaw)*distance,y=startY+Math.sin(yaw)*distance;
    if(!travelClear(startX,startY,x,y,cowRadius,false,index))continue;
    if(cowPositions.some(other=>{
      if(other===cow)return false;
      const after=Math.hypot(x-other.x,y-other.y);
      return after<spacing&&after<Math.hypot(startX-other.x,startY-other.y)+.001;
    }))continue;
    cow.x=x;cow.y=y;cow.angle=yaw;return true;
  }
  return false;
}

function crossingPoint(cow,pasture){
 if(cow.cross && (!s.paddocks[cow.cross.i].gate || pasture!==cow.cross.destination))cow.cross=null;
 if(!cow.cross){
  const from=s.paddocks.findIndex((_,i)=>insidePad(i,cow.x,cow.y));
  if(from===pasture)return null;
  const i=from>=0?from:pasture;
  if(i<0||!s.paddocks[i].gate)return null;
  const g=gatePoint(i),enter=from<0;
  const lane=g.x+(cow.x<g.x?-1:1)*Math.min(11,g.half-10);
  cow.cross={i,destination:pasture,lane,sign:enter?-1:1,aligned:false};
 }
 const cross=cow.cross,g=gatePoint(cross.i),depth=(cow.y-g.y)*cross.sign;
 if(depth>=20){cow.cross=null;return null;}
 if(depth>=-42&&Math.abs(cow.x-g.x)<=g.half-cowRadius)cross.aligned=true;
 const approach={x:cross.lane,y:g.y-cross.sign*27};
 if(Math.hypot(cow.x-approach.x,cow.y-approach.y)<5)cross.aligned=true;
 return cross.aligned?{x:cross.lane,y:g.y+cross.sign*28}:approach;
}

function spreadHerd(dt,index){
 for(let pass=0;pass<3;pass++){
  for(let i=0;i<cowPositions.length;i++)for(let j=i+1;j<cowPositions.length;j++){
   const a=cowPositions[i],b=cowPositions[j];
   const dx=b.x-a.x,dy=b.y-a.y,distance=Math.hypot(dx,dy);
   const spacing=a.cross||b.cross?13:cowSpacing;
   if(distance>=spacing)continue;
   const correction=Math.min(16*dt,(spacing-distance)*.51);
   const ux=distance>0?dx/distance:1,uy=distance>0?dy/distance:0;
   for(const [cow,sign] of [[a,-1],[b,1]]){
    const x=cow.x+ux*correction*sign,y=cow.y+uy*correction*sign;
    if(travelClear(cow.x,cow.y,x,y,cowRadius,false,index)){cow.x=x;cow.y=y;}
   }
  }
 }
}

function stepHerd(dt) {
  const count=Math.min(24,Math.ceil(s.cows/3));
  if(cowPositions.length>count)cowPositions.length=count;
  if(cowPositions.length<count){
    const slots=formationSlots(paddockAnchor(s.active),s.active,count);
    while(cowPositions.length<count){
      const saved=s.moving?s.followingHerd?.[cowPositions.length]:null;
      const slot=slots.find(p=>cowPositions.every(c=>Math.hypot(p.x-c.x,p.y-c.y)>=cowSpacing));
      if(!saved&&!slot)break;
      cowPositions.push({...saved||slot,angle:saved?.angle||0});
    }
    herdFormation=null;
  }
  if(!dt||!cowPositions.length)return;
  const pasture=s.moving?atPad():s.active;
  const anchor=s.moving?{x:s.x,y:s.y}:paddockAnchor(s.active);
  const key=Number(s.moving)+':'+pasture+':'+gateMask()+':'+cowPositions.length;
  const allInside=pasture>=0&&cowPositions.every(q=>insidePad(pasture,q.x,q.y,10));
  if(herdFormation?.key!==key||Math.hypot(anchor.x-herdFormation.x,anchor.y-herdFormation.y)>34||
      (allInside&&clock>=herdFormation.refresh)){
    herdFormation={key,x:anchor.x,y:anchor.y,refresh:clock+1,goals:assignHerdSlots(anchor,pasture,count)};
  }
  const index=collisionIndex(),speed=s.moving?155:32;
  let planningBudget=3;
  for(let i=0;i<cowPositions.length;i++){
    const cow=cowPositions[i];
    if(!s.moving)cow.cross=null;
    const goal=(s.moving&&crossingPoint(cow,pasture))||herdFormation.goals[i];
    if(!goal)continue;
    let point=goal;
    if(travelClear(cow.x,cow.y,goal.x,goal.y,cowRadius,false,index)){
      cow.path=null;
    }else{
      if(cow.pathKey!==index.key||!cow.goal||Math.hypot(cow.goal.x-goal.x,cow.goal.y-goal.y)>2)cow.path=null;
      if((!cow.goal||Math.hypot(cow.goal.x-goal.x,cow.goal.y-goal.y)>2||!cow.path?.length)&&planningBudget>0&&(cow.nextPlan||0)<=clock){
        planningBudget--;
        cow.path=planRoute(cow,goal,cowRadius+1.5)||planRoute(cow,goal,cowRadius);
        cow.pathKey=index.key;cow.goal=goal;cow.nextPlan=clock+.25+i*.008;
      }
      while(cow.path?.length>1){
        const [first,second]=cow.path;
        if(Math.hypot(first.x-cow.x,first.y-cow.y)>=4||
            !travelClear(cow.x,cow.y,second.x,second.y,cowRadius,false,index))break;
        cow.path.shift();
      }
      point=cow.path?.[0];
    }
    if(point)cowStep(cow,point,speed,dt,index);
  }
  spreadHerd(dt,index);
}
