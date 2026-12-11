import { icon } from "./icons.js";
import { paintIcons } from "./art.js";

export const slots = ["staff","hat","robe","boots","amulet"];
const titles = {staff:"Staff",hat:"Hat",robe:"Robe",boots:"Boots",amulet:"Amulet"};
export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
const e=escapeHTML;
const $=id=>document.getElementById(id);
const sprite=(key,cls="")=>`<canvas class="item-sprite ${cls}" data-art="${e(key)}" width="32" height="32" aria-hidden="true"></canvas>`;
export function itemPowerLabel(item) {return `+${Number(item.power)||0} power`;}
function relativeDate(value,serverTime) {
  const d=new Date(value),now=new Date(serverTime);
  if(d.toISOString().slice(0,10)===now.toISOString().slice(0,10))return "Today";
  return d.toLocaleDateString(undefined,{month:"short",day:"numeric"});
}
export function renderGame(data,view) {
  const p=data.player;
  document.body.classList.remove("signed-out");
  $("entry").hidden=true;$("game").hidden=false;$("navigation").hidden=false;$("account-controls").hidden=false;
  $("account-button").innerHTML=`${icon("user")}<span>${e(p.name)}</span>`;
  $("day-label").textContent=`Level ${p.level}`;
  $("profile-panel").innerHTML=`
    <div class="profile-top"><span class="eyebrow">YOUR WIZARD</span><h1>${e(p.name)}</h1><span class="level-tag">Level ${p.level}</span></div>
    <div class="stats-grid">
      <div title="Health">${icon("heart")}<strong>${data.stats.health}</strong><span>Health</span></div>
      <div title="Magic damage">${icon("spark")}<strong>${data.stats.magic}</strong><span>Magic</span></div>
      <div title="Armour">${icon("shield")}<strong>${data.stats.armor}</strong><span>Armour</span></div>
      <div title="Speed decides who strikes first">${icon("boot")}<strong>${data.stats.speed}</strong><span>Speed</span></div>
    </div>
    <div class="style-section"><h2>Fighting style</h2><div class="style-options">
      ${[["balanced","Balanced","moon","Balanced stats"],["aggressive","Aggressive","spark","+15% magic, −1 armour"],["defensive","Defensive","shield","+10% health, +2 armour, −5% magic"]].map(([id,label,glyph,title])=>`<button class="style-button ${p.style===id?"selected":""}" data-action="style" data-style="${id}" title="${title}" aria-pressed="${p.style===id}">${icon(glyph)}<span>${label}</span><small class="style-detail">${title}</small></button>`).join("")}
    </div></div>
    <div class="next-day"><span>Next upgrade</span><strong id="reset-countdown">—</strong></div>
    <div class="record"><span>${p.wins} wins</span><span>${p.losses} losses</span></div>`;
  $("equipment-panel").innerHTML=`<div class="section-heading"><h2>Equipment</h2></div><div class="equipment-list">
    ${slots.map(slot=>{const item=data.equipment[slot];return `<div class="equipment-row rarity-${e(item?.tier||"empty")}">${sprite(slot)}<div><span class="slot-label">${titles[slot]}</span><strong>${item?e(item.name):"—"}</strong></div>${item?`<span class="power">+${item.power}</span>`:""}</div>`;}).join("")}
    </div><span class="auto-equip-note">${icon("spark")} Better finds equip automatically · changes affect future duels</span>`;
  const count=data.pendingChestCount??data.chests.length;
  $("chest-count").textContent=count?String(count):"";
  $("open-all").hidden=count<2;
  $("chest-shelf").innerHTML=count?`${data.chests.slice(0,6).map(chest=>`<button class="chest-button rarity-${e(chest.tier)}" data-action="open-chest" data-id="${e(chest.id)}" aria-label="Open ${e(chest.tier)} chest">${sprite("chest")}<span>${chest.source==="welcome"?"Welcome":chest.tier==="rare"?"Rare chest":"Chest"}</span></button>`).join("")}${count>6?`<span class="more-chests">+${count-6}</span>`:""}`:`<div class="empty-chests">${sprite("chest")}<span>Win battles. Bring back treasure.</span></div>`;
  const today=String(data.serverTime).slice(0,10);
  const hunt=data.battles.find(b=>b.source==="hunt"&&b.day===today);
  $("hunt-button").textContent=hunt?"Replay hunt":"Daily hunt";
  $("hunt-button").dataset.replay=hunt?.id||"";
  $("arena-list").innerHTML=data.battles.filter(b=>b.source!=="practice").map(b=>`
    <button class="duel-row" data-action="watch" data-id="${e(b.id)}">
      <span class="duel-emblem">${icon(b.source==="hunt"?"camp":b.source==="player"?"user":"swords")}</span>
      <span class="duel-opponent"><strong>${e(b.opponentName)}</strong><span>${relativeDate(b.createdAt,data.serverTime)} · ${b.source==="hunt"?"Hunt":b.source==="player"?"Duel":"Monster"}</span></span>
      <span class="outcome ${e(b.outcome)}" data-result="${e(b.id)}">${b.outcome==="victory"?"Win":b.outcome==="defeat"?"Loss":"Draw"}</span><span class="watch-icon">${icon("play")}</span>
    </button>`).join("")||'<p class="empty-state">Your next battles arrive with the new day.</p>';
  $("inventory-count").textContent=`${data.inventoryTotal??data.inventory.length} finds`;
  $("inventory-grid").innerHTML=data.inventory.map(item=>`
    <article data-slot="${e(item.slot)}" data-tier="${e(item.tier)}" class="inventory-item rarity-${e(item.tier)}">${sprite(item.art)}<span class="item-tier">${e(item.tier)}</span><h2>${e(item.name)}</h2><strong>+${item.power}</strong><span class="item-state">${data.equipment[item.slot]?.id===item.id?"Equipped":"Collected"}</span></article>`).join("")||'<p class="empty-state">Your first find is waiting in a chest.</p>';
  const rank=data.ladder.find(row=>row.id===p.id)?.rank;
  $("ranking-you").textContent=rank?`You · #${rank}`:"";
  $("ranking-list").innerHTML=data.ladder.map(row=>`
    <div class="ranking-row ${row.id===p.id?"is-you":""}"><span class="rank">${row.rank<4?`${icon("crown")} ${row.rank}`:row.rank}</span><div><strong>${e(row.name)}</strong><span>Level ${row.level} · ${row.wins} wins</span></div><strong class="rating">${row.rating}</strong>${row.id!==p.id?`<button class="button small secondary" data-action="spar" data-id="${e(row.id)}">Spar</button>`:'<span class="you-label">You</span>'}</div>`).join("");
  setView(view);
  paintIcons($("game"));
}
export function setView(view) {
  for(const name of ["camp","arena","collection","ranking"])$(name+"-view").hidden=name!==view;
  for(const button of document.querySelectorAll("[data-view]")){button.classList.toggle("active",button.dataset.view===view);button.setAttribute("aria-current",button.dataset.view===view?"page":"false");}
}
export function showEntry() {
  document.body.classList.add("signed-out");
  $("entry").hidden=false;$("game").hidden=true;$("navigation").hidden=true;$("account-controls").hidden=true;
  for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();
}
export function showToast(message,error=false) {
  const toast=$("toast");toast.textContent=message;toast.dataset.type=error?"error":"success";toast.hidden=false;
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>{toast.hidden=true;},4200);
}
export function updateCountdown(data) {
  const target=$("reset-countdown");if(!target)return;
  const seconds=Math.max(0,Math.floor((Date.parse(data.nextReset)-(Date.now()+(data.clockOffset||0)))/1000));
  const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
  target.textContent=[h,m,s].map(x=>String(x).padStart(2,"0")).join(":");
}
