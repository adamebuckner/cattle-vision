"""Drive the actual ranch simulation through all starting pasture transfers."""

import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import Error, sync_playwright


# Advance the game's own timestep, keeping the full matrix fast and repeatable.
TRANSFER = """
({a,b,mode,manual=false,large=false})=>{
   s=fresh();s.academy={done:{grazing:[1]},xp:10};s.mapRevision=27;
   s.active=a;if(large)s.cows=72;cowPositions=[];herdFormation=null;activeRoute=null;
   walk=mode==='walk';life().mounted=mode==='horse';life().horse=life().mounted;parked={x:295,y:356,heading:0};
   heading=-Math.PI/2;target=null;clock=0;keys.clear();
   const source=gatePoint(a),dest=gatePoint(b);
   s.x=source.x+source.half-2;s.y=source.y+27;
   stepHerd(0);
   const assert=(value,text)=>{if(!value)throw Error(text+' '+JSON.stringify({a,b,mode,x:s.x,y:s.y,groups:herdGroups().map(q=>[Math.round(q.x),Math.round(q.y)]),log:s.log[0]}));};
   function step(n,pad=[0,0]){for(let i=0;i<n;i++){
     clock+=.05;movePlayer(.05,pad);stepHerd(.05);
   }}
   function arrive(goal){
     target=goal;
     for(let i=0;i<600&&target;i++)step(1);
     assert(Math.hypot(s.x-goal.x,s.y-goal.y)<5,'Did not reach destination');
   }
   assert(nearGate()===a,'Not near source post');
   gateAction();assert(s.paddocks[a].gate,'Source gate closed');
   assert(nearbyActions().some(a=>a.key==='gate')&&nearbyActions().some(a=>a.key==='cattle'),'Gate and call unavailable');
   callCattle();assert(s.moving,'Herd not called');
   step(55);
   assert(herdGroups().length===(large?24:20),'Herd missing');
   if(manual){
     for(let i=0;i<600&&herdGroups().some(q=>insidePad(a,q.x,q.y));i++)step(1);
     assert(herdGroups().every(q=>!insidePad(a,q.x,q.y)),'Source pasture did not clear');
     const opening=q=>Math.abs(q.x-source.x)<source.half+4&&Math.abs(q.y-source.y)<12;
     for(let i=0;i<600&&herdGroups().some(opening);i++)step(1);
     assert(!herdGroups().some(opening),'Cattle did not clear the source opening');
     gateAction();assert(!s.paddocks[a].gate,'Could not close the clear source gate');
     for(const point of [{x:502,y:562},{x:940,y:562},{x:940,y:426},{x:dest.x,y:426},{x:dest.x,y:410}]){
       for(let i=0;i<1000&&Math.hypot(s.x-point.x,s.y-point.y)>5;i++){
         const turn=wrapAngle(Math.atan2(point.y-s.y,point.x-s.x)-heading);
         step(1,[clamp(turn*3,-1,1),Math.abs(turn)<.17?-.8:0]);
       }
       assert(Math.hypot(s.x-point.x,s.y-point.y)<=5,'Manual road driving got stuck');
     }
   }else arrive({x:dest.x,y:dest.y+27});
   assert(nearbyActions().some(a=>a.key==='gate')&&nearbyActions().some(a=>a.key==='cattle'),'Gate and settle unavailable');
   gateAction();assert(s.paddocks[b].gate&&s.moving,'Destination gate did not open with cattle following');
   const box=paddockBox(b);
   arrive({x:dest.x,y:Math.round(box.y+box.h*.55)});
   for(let i=0;i<600&&!herdGroups().every(q=>insidePad(b,q.x,q.y,8));i++)step(1);
   step(70);
   const groups=herdGroups();
   assert(groups.length===(large?24:20)&&groups.every(q=>insidePad(b,q.x,q.y,8)),'Herd did not get inside destination');
   let spacing=Infinity;
   groups.forEach((q,i)=>groups.slice(i+1).forEach(r=>spacing=Math.min(spacing,Math.hypot(q.x-r.x,q.y-r.y))));
   assert(spacing>=18.9,'Cattle bunched together');
   callCattle();assert(!s.moving&&s.active===b,'Could not settle herd');
   arrive({x:dest.x+dest.half-7,y:dest.y-24});
   gateAction();assert(!s.paddocks[b].gate,'Could not close destination gate from inside');
   s.moving=true;
   gateAction();assert(s.paddocks[b].gate,'Could not open the gate from inside while leading');
   s.moving=false;
   return {a,b,mode,manual,large,spacing:Math.round(spacing*10)/10};
}
"""


def main():
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)
    )
    Thread(target=server.serve_forever, daemon=True).start()
    fixtures = [
        {"a": source, "b": destination, "mode": mode}
        for source in range(4)
        for destination in range(4)
        if source != destination
        for mode in ("walk", "horse", "tractor")
    ]
    fixtures += [
        {"a": 2, "b": 1, "mode": "tractor", "manual": True},
        {"a": 0, "b": 3, "mode": "horse", "large": True},
    ]
    failures = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
            page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True)
            page.on("pageerror", lambda error: failures.append(str(error)))
            page.route("https://cdn.jsdelivr.net/**", lambda route: route.abort())
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            page.wait_for_function('typeof nearbyActions === "function" && cowPositions.length === 20')
            for fixture in fixtures:
                try:
                    print(page.evaluate(TRANSFER, fixture), flush=True)
                except Error as error:
                    message = str(error).splitlines()[0]
                    failures.append(message)
                    print(message, flush=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if failures:
        raise AssertionError("\n".join(failures))


if __name__ == "__main__":
    main()
