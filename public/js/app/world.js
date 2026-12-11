import { art, drawActor, drawItem } from "./art.js";
import { IMPACT_MS, ACTION_MS } from "../training.js";

export function createWorld(canvas) {
  const ctx=canvas.getContext("2d");
  let boopAt=-10000;
  function resize() {
    const available=Math.floor(canvas.parentElement.clientWidth);
    if(available<1)return;
    const scale=available>=560?2:1,width=Math.min(400,Math.floor(available/scale));
    canvas.width=width;canvas.height=225;
    canvas.style.width=width*scale+"px";canvas.style.height=225*scale+"px";
    ctx.imageSmoothingEnabled=false;
  }
  function background() {
    if(!art){ctx.fillStyle="#10201a";ctx.fillRect(0,0,canvas.width,225);return false;}
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(art.camp,Math.floor((400-canvas.width)/2),0,canvas.width,225,0,0,canvas.width,225);
    ctx.fillStyle="#06191424";ctx.fillRect(0,0,canvas.width,225);
    return true;
  }
  function shadow(x,y,small=false) {
    ctx.fillStyle="#06170c65";ctx.fillRect(Math.round(x)-(small?10:16),Math.round(y)-2,small?20:32,5);
  }
  function home(data,now,reduced) {
    if(!background())return;
    const x=Math.round(canvas.width*.5),y=174;
    shadow(x,y);shadow(x-42,y+14,true);
    const hue=data?(data.player.style==="aggressive"?-18:data.player.style==="defensive"?40:0):0;
    drawActor(ctx,{kind:"wizard",action:"idle"},{x,y,now,scale:3,reduced,hat:!!data?.equipment?.hat,tint:hue});
    const petAction=now-boopAt<450?"attack":"idle";
    const hop=petAction==="attack"&&!reduced?Math.round(Math.sin((now-boopAt)/450*Math.PI)*9):0;
    drawActor(ctx,{kind:"chicken",action:petAction,actionAt:boopAt},{x:x-42,y:y+14-hop,now,scale:2,reduced});
    if(data?.pendingChestCount>0)drawItem(ctx,"chest",x+44,y-26,40);
    if(!reduced) {
      for(let i=0;i<5;i++){
        const p=(now/4500+i/5)%1;ctx.fillStyle=`rgba(226,222,162,${Math.sin(p*Math.PI)*.5})`;
        ctx.fillRect(Math.round(canvas.width*(i+1)/6+Math.sin(now/1700+i)*5),Math.round(147-p*60),1,1);
      }
    }
  }
  function battle(replay,view,now,reduced) {
    if(!background())return;
    const points={wizard:{x:Math.round(canvas.width*.24),y:171},enemy:{x:Math.round(canvas.width*.74),y:151},chicken:{x:Math.round(canvas.width*.24)-28,y:191}};
    const ids=Object.keys(view.actors).sort((a,b)=>(points[a]?.y||0)-(points[b]?.y||0));
    for(const id of ids) {
      const actor=view.actors[id],point=points[id];if(!point)continue;
      if(actor.health>0)shadow(point.x,point.y,actor.kind==="chicken"||actor.kind==="bat");
      let {x,y}=point;
      const attack=view.activeEvent;
      if(!reduced&&attack?.actorId===id&&actor.action==="attack"){
        const target=points[attack.targetId],age=view.elapsed-actor.actionAt;
        const progress=age<=IMPACT_MS?age/IMPACT_MS:1-(age-IMPACT_MS)/(ACTION_MS-IMPACT_MS);
        const distance=Math.hypot(target.x-x,target.y-y),reach=actor.kind==="wizard"?45:25;
        const amount=Math.sin(Math.max(0,progress)*Math.PI/2)*Math.max(0,distance-reach);
        x+=Math.round((target.x-x)/distance*amount);y+=Math.round((target.y-y)/distance*amount);
      }
      drawActor(ctx,actor,{x,y,now:view.elapsed,scale:actor.kind==="wizard"?3:2,left:id==="enemy",reduced,hat:!!actor.equipment?.hat,tint:id==="enemy"&&actor.kind==="wizard"?95:0});
    }
    const event=view.activeEvent;
    if(event&&view.elapsed>=event.impactAt&&view.elapsed-event.impactAt<430) {
      const point=points[event.targetId],age=view.elapsed-event.impactAt;
      ctx.font=`bold ${event.critical?15:12}px monospace`;ctx.textAlign="center";
      const rise=reduced?0:Math.floor(age/23);
      ctx.fillStyle="#11251b";ctx.fillText(`−${event.damage}`,point.x+1,point.y-67-rise+1);
      ctx.fillStyle=event.critical?"#ffe6a0":event.targetId==="enemy"?"#f6dfad":"#ffb6a7";
      ctx.fillText(`−${event.damage}`,point.x,point.y-67-rise);
    }
  }
  function hit(x,y) {
    const heroX=Math.round(canvas.width*.5);
    if(Math.abs(x-(heroX+64))<27&&Math.abs(y-164)<28)return "chest";
    if(Math.abs(x-(heroX-42))<25&&Math.abs(y-183)<28)return "chicken";
    return null;
  }
  return {resize,home,battle,hit,boop(now){boopAt=now;},get width(){return canvas.width;}};
}
