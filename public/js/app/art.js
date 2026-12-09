import { SPRITE_SHEETS } from "../characters.js";
import { loadImages, frameAt, drawSprite } from "../sprites.js";

export let art;
let loading;
const cells = { chest: [0,2], hat: [0,3], staff: [1,3], robe: [2,3], amulet: [3,3] };
const canvas = (w,h) => { const c=document.createElement("canvas");c.width=w;c.height=h;return c; };

export function loadArt() {
  if (loading) return loading;
  loading = (async () => {
    const sources = Object.fromEntries(Object.entries(SPRITE_SHEETS).map(([key,sheet])=>[key,sheet.source]));
    const images = await loadImages({
      ...sources,
      atlas: new URL("../../assets/generated/sprite-atlas-v3.png",import.meta.url).href,
      camp: new URL("../../assets/generated/forest-camp-v3.png",import.meta.url).href,
      boots: new URL("../../assets/generated/boots-v3.png",import.meta.url).href
    });
    const atlas=canvas(128,128), ctx=atlas.getContext("2d");
    ctx.imageSmoothingEnabled=false;ctx.drawImage(images.atlas,0,0,128,128);
    const camp=canvas(400,225), cctx=camp.getContext("2d");
    cctx.imageSmoothingEnabled=false;cctx.drawImage(images.camp,0,0,400,225);
    art={...images,atlas,camp};
    return art;
  })();
  return loading;
}

export function drawItem(ctx,key,x,y,size=32,frame=0) {
  if (!art) return;
  ctx.imageSmoothingEnabled=false;
  if(key==="boots") {ctx.drawImage(art.boots,x,y,size,size);return;}
  const cell=cells[key]||cells.hat;
  const col=key==="chest"?Math.min(3,frame):cell[0];
  ctx.drawImage(art.atlas,col*32,cell[1]*32,32,32,x,y,size,size);
}
export function paintIcons(root=document) {
  if(!art)return;
  for(const c of root.querySelectorAll("canvas[data-art]")) {
    const ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);
    drawItem(ctx,c.dataset.art,0,0,c.width,c.dataset.frame?Number(c.dataset.frame):0);
  }
}
export function drawActor(ctx, actor, {x,y,now=0,scale=2,left=false,reduced=false,hat=false,tint=0}) {
  if(!art)return;
  const action=actor.action||"idle", age=Math.max(0,now-(actor.actionAt||0));
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  if(tint)ctx.filter=`hue-rotate(${tint}deg)`;
  if(actor.kind==="goblin"||actor.kind==="slime") {
    const row=actor.kind==="goblin"?0:1;
    let frame=action==="attack"?(age<160?1:2):action==="hurt"||action==="die"?3:0;
    if(action==="idle"&&!reduced)ctx.translate(0,Math.floor(now/380)%2);
    if(action==="die") {
      if(age>600||reduced){ctx.restore();return;}
      ctx.globalAlpha=1-age/600;
      if(actor.kind==="goblin")ctx.rotate(Math.min(1,age/300)*Math.PI/2);
    }
    if(!left)ctx.scale(-1,1);
    ctx.drawImage(art.atlas,frame*32,row*32,32,32,-16*scale,-29*scale,32*scale,32*scale);
    ctx.restore();return;
  }
  const kind=actor.kind==="wizard"?"player":actor.kind;
  let key=kind==="player"?"playerIdle":kind==="chicken"?"chickenIdle":kind==="bat"?"batIdle":"orcIdle";
  if(action==="attack"&&kind!=="bat")key=kind==="player"?"playerAttack":kind==="chicken"?"chickenAttack":actor.variant?"orcAttackRed":"orcAttack";
  if(action==="hurt"&&kind==="player")key="playerHurt";
  if(action==="hurt"&&kind==="orc")key="orcHurt";
  if(action==="die"&&kind!=="player")key=kind==="chicken"?"chickenDie":kind==="bat"?"batDie":"orcDie";
  const sheet=SPRITE_SHEETS[key];
  if(!sheet){ctx.restore();return;}
  const options={loop:action==="idle"||(kind==="bat"&&action!=="die"),reducedMotion:reduced};
  if(kind==="player") {
    if(action==="idle"){options.start=left?6:0;options.count=3;}
    else if(action==="attack"){options.start=left?8:0;options.count=4;}
    else {options.start=left?2:0;options.count=1;}
  }
  if(action==="die"&&kind!=="player"&&(reduced||age>=sheet.frames*sheet.frameMs)){ctx.restore();return;}
  if(action==="die"&&kind==="player") {
    ctx.rotate((reduced?1:Math.min(1,age/330))*Math.PI/2);ctx.filter="grayscale(.8) brightness(.7)";
  }
  if(action==="hurt"&&!reduced)ctx.filter="brightness(1.6)";
  const frame=frameAt(sheet,age,options);
  if(hat&&kind==="player") {
    const headY=(key==="playerAttack"?25-38:11-24)*scale;
    ctx.save();ctx.beginPath();ctx.rect(-60*scale,headY,120*scale,90*scale);ctx.clip();
    drawSprite(ctx,art[key],sheet,frame,0,0,scale);ctx.restore();
    drawSprite(ctx,art.skullHat,SPRITE_SHEETS.skullHat,0,0,headY,scale);
  } else drawSprite(ctx,art[key],sheet,frame,0,0,scale);
  ctx.restore();
}
