import { request } from "./js/app/api.js";
import { loadArt, drawActor, drawItem } from "./js/app/art.js";
import { createWorld } from "./js/app/world.js";
import { renderGame, setView, showEntry, showToast, updateCountdown } from "./js/app/views.js";
import { icon } from "./js/app/icons.js";
import { samplePractice } from "./js/training.js";
import { createAudio } from "./js/audio.js";

const $=id=>document.getElementById(id);
const motion=matchMedia("(prefers-reduced-motion: reduce)");
const camp=createWorld($("camp-world")),arena=createWorld($("battle-world"));
let soundEnabled=true;
try{soundEnabled=localStorage.getItem("wizurd-sound")!=="off";}catch{/* Sound still works when storage is blocked. */}
const audioSettings={sound_enabled:soundEnabled};
const audio=createAudio(audioSettings);
let data=null,view="camp",busy=false,assetsReady=false,campFrame=null;
let sequence=0,applied=0,lootQueue=[],lootFrame=null;
let battle=null,battleTime=0,battleLast=null,battleFrame=null,battlePaused=false,battleSpeed=1,battleHeard=0;
let nextRefresh=0, refreshPending=false, resetRequested=null, watchQueue=[];
const watched=new Set();
$('watch-all').addEventListener('click',()=>{if(!data)return;watchQueue=data.battles.filter(b=>b.day===String(data.serverTime).slice(0,10)&&b.source!=='practice'&&!watched.has(b.id)&&b.events?.length);const first=watchQueue.shift();if(first)playBattle(first);else showToast('No unwatched battles today.');});
function applyReviewOptions(){
  for(const el of document.querySelectorAll('[data-result]'))el.hidden=$('hide-results').checked&&!watched.has(el.dataset.result);
  for(const el of document.querySelectorAll('.inventory-item'))el.hidden=!!(($('slot-filter').value&&el.dataset.slot!==$('slot-filter').value)||($('rarity-filter').value&&el.dataset.tier!==$('rarity-filter').value));
}
for(const id of ['hide-results','slot-filter','rarity-filter'])$(id).addEventListener('change',applyReviewOptions);

for(const button of document.querySelectorAll("[data-view]"))button.innerHTML=icon(button.dataset.view==="arena"?"swords":button.dataset.view==="collection"?"chest":button.dataset.view==="ranking"?"crown":"camp")+button.textContent;
for(const button of document.querySelectorAll("[data-close]"))if(!button.textContent.trim())button.innerHTML=icon("close");

function renderSound() {
  $("sound-toggle").innerHTML=icon(audioSettings.sound_enabled?"sound":"mute");
  $("sound-toggle").setAttribute("aria-label",audioSettings.sound_enabled?"Mute sound":"Enable sound");
  $("sound-toggle").setAttribute("aria-pressed",String(!audioSettings.sound_enabled));
}
renderSound();
function accept(next,ticket) {
  if(!next||ticket<applied)return;
  applied=ticket;next.clockOffset=Date.parse(next.serverTime)-Date.now();data=next;
  renderGame(data,view);applyReviewOptions();updateCountdown(data);camp.resize();drawCamp();
}
function drawCamp(now=performance.now()) {
  if(!assetsReady||!data||view!=="camp"||document.hidden)return;
  camp.home(data,now,motion.matches);
  if(!motion.matches&&!$("battle-dialog").open&&campFrame===null)campFrame=requestAnimationFrame(campTick);
}
function campTick(now){campFrame=null;drawCamp(now);}
function haltCamp(){if(campFrame!==null)cancelAnimationFrame(campFrame);campFrame=null;}
function changeView(name) {
  if(!data)return;
  view=name;setView(view);
  if(view==="camp"){camp.resize();drawCamp();}else haltCamp();
}
async function action(name,payload={}) {
  const ticket=++sequence;
  const result=await request(name,payload);
  accept(result.data,ticket);
  return result;
}
function handleError(error) {
  if(!data&&error.status===401){$("login-error").textContent=error.message;return;}
  if(error.status===401&&data){data=null;watched.clear();watchQueue=[];resetRequested=null;applied=++sequence;haltCamp();showEntry();}
  showToast(error.message||"Something went wrong.",true);
}
async function mutate(task) {
  if(busy)return;
  busy=true;document.body.classList.add("busy");
  try{return await task();}catch(error){handleError(error);}
  finally{busy=false;document.body.classList.remove("busy");}
}
$("entry-form").addEventListener("submit",async event=>{
  event.preventDefault();
  if(busy)return;
  $("login-error").textContent="";
  await mutate(async()=>{
    const result=await action("login",{login:$("login").value.trim(),password:$("password").value,name:$("entry-name").value.trim()});
    if(result.data){$("password").value="";view="camp";changeView("camp");}
  });
});
$("account-button").addEventListener("click",()=>{
  $("rename-input").value=data.player.name;$("account-dialog").showModal();$("rename-input").focus();
});
$("name-form").addEventListener("submit",event=>{
  event.preventDefault();mutate(async()=>{await action("rename",{name:$("rename-input").value.trim()});$("account-dialog").close();showToast("Name saved.");});
});
$("logout-button").addEventListener("click",()=>mutate(async()=>{
  await action("logout");data=null;watched.clear();watchQueue=[];resetRequested=null;applied=++sequence;haltCamp();showEntry();$("account-dialog").close();$("login").focus();
}));
$("sound-toggle").addEventListener("click",()=>{
  audioSettings.sound_enabled=!audioSettings.sound_enabled;
  try{localStorage.setItem("wizurd-sound",audioSettings.sound_enabled?"on":"off");}catch{/* This preference is optional. */}
  renderSound();
});
document.addEventListener("click",event=>{
  const close=event.target.closest("[data-close]");
  if(close){$(close.dataset.close).close();return;}
  const nav=event.target.closest("[data-view]");
  if(nav){changeView(nav.dataset.view);return;}
  const button=event.target.closest("[data-action]");
  if(!button||!data)return;
  const kind=button.dataset.action;
  if(kind==="style")mutate(async()=>{await action("style",{style:button.dataset.style});showToast("Fighting style saved.");});
  else if(kind==="watch"){const replay=data.battles.find(b=>b.id===button.dataset.id);if(replay){watchQueue=[];playBattle(replay);}}
  else if(kind==="hunt"){
    const old=data.battles.find(b=>b.id===button.dataset.replay);
    if(old)playBattle(old);else mutate(async()=>{const result=await action("hunt");if(result.battle)playBattle(result.battle);});
  }
  else if(kind==="practice"||kind==="spar")mutate(async()=>{const result=await action("practice",kind==="spar"?{opponentId:button.dataset.id}:{});if(result.battle)playBattle(result.battle);});
  else if(kind==="open-chest")openChests("open_chest",{id:button.dataset.id});
  else if(kind==="open-all")openChests("open_all");
  else if(kind==="next-loot")nextLoot();
});
$("camp-world").addEventListener("pointerdown",event=>{
  if(!data)return;
  const box=event.currentTarget.getBoundingClientRect();
  const hit=camp.hit((event.clientX-box.left)/box.width*camp.width,(event.clientY-box.top)/box.height*225);
  if(hit==="chest"&&data.chests[0])openChests("open_chest",{id:data.chests[0].id});
  else if(hit==="chicken"){camp.boop(performance.now());drawCamp();}
});

async function openChests(kind,payload={}) {
  await mutate(async()=>{
    lootQueue=[];$("loot-title").textContent="Opening…";$("loot-rarity").textContent="CHEST";
    $("loot-power").textContent="";$("loot-equipped").textContent="";$("loot-next").disabled=true;$("loot-next").textContent="Opening…";
    $("loot-dialog").dataset.tier="common";$("loot-dialog").showModal();
    const start=performance.now(),ctx=$("loot-canvas").getContext("2d");
    function opening(now){
      ctx.clearRect(0,0,96,96);drawItem(ctx,"chest",0,0,96,Math.min(2,Math.floor((now-start)/190)));
      lootFrame=requestAnimationFrame(opening);
    }
    lootFrame=requestAnimationFrame(opening);
    try{
      const [result]=await Promise.all([action(kind,payload),new Promise(resolve=>setTimeout(resolve,motion.matches?0:650))]);
      lootQueue=(result.opened||[]).filter(entry=>!entry.alreadyOpened);
      cancelAnimationFrame(lootFrame);lootFrame=null;
      if(!lootQueue.length){$("loot-dialog").close();showToast("Already collected.");return;}
      if(!$("loot-dialog").open){showToast(`${lootQueue.length} new finds in your collection.`);lootQueue=[];return;}
      nextLoot();
    }catch(error){if(lootFrame!==null)cancelAnimationFrame(lootFrame);lootFrame=null;$("loot-dialog").close();throw error;}
  });
}
function nextLoot() {
  const found=lootQueue.shift();
  if(!found){$("loot-dialog").close();return;}
  const item=found.item,ctx=$("loot-canvas").getContext("2d");
  ctx.clearRect(0,0,96,96);drawItem(ctx,item.art,0,0,96);
  $("loot-dialog").dataset.tier=item.tier;
  $("loot-rarity").textContent=item.tier.toUpperCase();$("loot-title").textContent=item.name;
  $("loot-power").textContent=`+${item.power} power`;
  const equipped=data.equipment[item.slot]?.id===item.id;
  $("loot-equipped").textContent=equipped?"Auto-equipped":"Added to collection";
  $("loot-equipped").classList.toggle("is-upgrade",equipped);
  $("loot-next").disabled=false;$("loot-next").textContent=lootQueue.length?`Next · ${lootQueue.length}`:"Lovely";
  $("loot-next").focus({preventScroll:true});
}
$("loot-dialog").addEventListener("close",()=>{if(lootFrame!==null)cancelAnimationFrame(lootFrame);lootFrame=null;if(lootQueue.length)showToast(`${lootQueue.length} additional finds in your collection.`);lootQueue=[];});

function playBattle(replay) {
  if(!replay?.events?.length){showToast("Replay unavailable.",true);return;}
  battle=replay;battleTime=0;battleLast=null;battlePaused=false;battleHeard=0;
  haltCamp();
  $("battle-source").textContent=replay.source==="hunt"?"DAILY HUNT":replay.source==="practice"?"PRACTICE":"DAILY DUEL";
  $("battle-hero-name").textContent=replay.actors.wizard.name||data.player.name;
  $("battle-enemy-name").textContent=replay.opponentName||replay.actors.enemy.name||"Opponent";
  if(!$("battle-dialog").open)$("battle-dialog").showModal();
  arena.resize();$("battle-pause").focus();renderBattle(performance.now());startBattleLoop();
}
function renderBattle(now) {
  if(!battle)return;
  const sample=samplePractice(battle,battleTime);
  arena.battle(battle,sample,now,motion.matches);
  for(const [actor,key]of [["wizard","hero"],["enemy","enemy"]]){
    const hp=sample.actors[actor].health,max=battle.actors[actor].health;
    const text=$("battle-"+key+"-hp"),value=`${hp} / ${max}`;if(text.textContent!==value)text.textContent=value;
    const meter=$("battle-"+key+"-health");meter.max=max;meter.value=hp;meter.setAttribute("aria-label",key==="hero"?"Your health":"Opponent health");
  }
  const last=sample.history.at(-1);
  const eventText=last?`${last.critical?"Critical · ":""}${last.damage} damage`:"";
  if($("battle-event").textContent!==eventText)$("battle-event").textContent=eventText;
  $("battle-result").textContent=sample.finished?(sample.outcome==="victory"?"Victory":sample.outcome==="defeat"?"Defeat":"Draw"):battlePaused?"Paused":"Duel";
  $("battle-result").dataset.outcome=sample.finished?sample.outcome:"";
  $("battle-pause").hidden=sample.finished;$("battle-skip").hidden=sample.finished;
  $("battle-replay").hidden=!sample.finished;$("battle-done").hidden=!sample.finished;
  $("battle-pause").textContent=battlePaused?"Resume":"Pause";
  if(sample.finished&&battle.id&&!watched.has(battle.id)){watched.add(battle.id);applyReviewOptions();}
  if(sample.history.length>battleHeard){if(!battlePaused)audio.playHit();battleHeard=sample.history.length;}
  return sample;
}
function battleTick(now) {
  battleFrame=null;
  if(battleLast!==null&&!battlePaused)battleTime+=Math.max(0,now-battleLast)*battleSpeed;
  battleLast=now;
  const sample=renderBattle(now);
  if($("battle-dialog").open&&!document.hidden&&!sample.finished&&!battlePaused)battleFrame=requestAnimationFrame(battleTick);
  else battleLast=null;
}
function startBattleLoop(){if(battleFrame===null&&!document.hidden&&!battlePaused){battleLast=null;battleFrame=requestAnimationFrame(battleTick);}}
$("battle-pause").addEventListener("click",()=>{battlePaused=!battlePaused;battleLast=null;renderBattle(performance.now());if(!battlePaused)startBattleLoop();});
$("battle-speed").addEventListener("click",()=>{battleSpeed=battleSpeed===4?1:battleSpeed*2;$("battle-speed").textContent=battleSpeed+"×";});
$("battle-skip").addEventListener("click",()=>{battleTime=battle.duration;battleHeard=battle.events.length;renderBattle(performance.now());$("battle-done").focus();});
$("battle-replay").addEventListener("click",()=>playBattle(battle));
$("battle-dialog").addEventListener("close",()=>{if(battleFrame!==null)cancelAnimationFrame(battleFrame);battleFrame=null;battleLast=null;const next=data&&battle&&watched.has(battle.id)?watchQueue.shift():null;if(next)playBattle(next);else{watchQueue=[];drawCamp();}});
window.addEventListener("resize",()=>{camp.resize();drawCamp();if($("battle-dialog").open){arena.resize();renderBattle(performance.now());}});
motion.addEventListener("change",()=>{drawCamp();if($("battle-dialog").open)renderBattle(performance.now());});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){haltCamp();if(battleFrame!==null)cancelAnimationFrame(battleFrame);battleFrame=null;battleLast=null;}
  else{drawCamp();if($("battle-dialog").open)startBattleLoop();refresh();}
});
async function refresh() {
  if(!data||busy||refreshPending||document.hidden||document.querySelector("dialog[open]"))return;
  refreshPending=true;
  try{await action("state");}catch(error){handleError(error);}finally{refreshPending=false;}
}
setInterval(()=>{if(data){updateCountdown(data);if(Date.now()+data.clockOffset>=Date.parse(data.nextReset)&&resetRequested!==data.nextReset&&!busy&&!refreshPending&&!document.hidden&&!document.querySelector('dialog[open]')){resetRequested=data.nextReset;nextRefresh=Date.now()+60000;refresh();}}if(Date.now()>nextRefresh){nextRefresh=Date.now()+60000;refresh();}},1000);

const artReady=loadArt().then(()=>{
  assetsReady=true;$("enter-button").disabled=false;$("enter-button").textContent="Enter";
  const ctx=$("entry-portrait").getContext("2d");
  drawActor(ctx,{kind:"wizard",action:"idle"},{x:58,y:82,now:0,scale:3});
  drawActor(ctx,{kind:"chicken",action:"idle"},{x:18,y:92,now:0,scale:2});
}).catch(error=>{
  $("global-error").hidden=false;$("global-error").textContent="Artwork could not load. Account access remains available; reload to restore graphics.";
  $("enter-button").disabled=false;$("enter-button").textContent="Enter";console.error(error);
});
await Promise.all([artReady,(async()=>{
  try{const result=await request("state");if(result.data){await artReady;accept(result.data,++sequence);}}
  catch(error){if(error.status!==401){$("global-error").hidden=false;$("global-error").textContent=error.message;}}
})()]);
