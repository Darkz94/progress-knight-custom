/* Shop and Rebirth UI. Uses the original game's formatter and DOM only. */
(function(root){
"use strict";
const Core=()=>root.ProgressKnightLegacyShop;
let section="properties";
function el(tag,cls,content){
 const result=document.createElement(tag);
 if(cls)result.className=cls;
 if(content!==undefined)result.textContent=String(content);
 return result;
}
function price(value){return formatCurrency(value);}
function button(label,callback){
 const b=el("button","w3-button button shop-extension-action",label);
 b.type="button";b.addEventListener("click",callback);return b;
}
function showStatus(message){
 const target=document.getElementById("extendedShopStatus");
 if(target)target.textContent=message;
}
function run(action){
 const result=action();
 if(result?.ok)saveGameData();
 showStatus(result?.message||"Unable to complete that purchase.");
 render();
 renderRebirth();
}
function setSection(id){
 if(!["properties","facilities","supplies","rebirth"].includes(id))return;
 section=id;
 const table=document.getElementById("itemTable");
 const holder=document.getElementById("expandedShopCatalog");
 if(table){
   table.hidden=id!=="properties"&&id!=="supplies";
   table.style.display=table.hidden?"none":"";
   // Preserve the original row visibility rules and their saved ownership.
   const category=id==="properties"?"Properties":"Misc";
   let active=false;
   for(const row of table.children){
     if(row.classList.contains("headerRow"))active=row.classList.contains(category);
     row.style.display=active?"":"none";
     if(row.classList.contains("requiredRow"))
       row.style.display=row.id===category?"":"none";
   }
 }
 if(holder)holder.hidden=id==="properties";
 const help=document.getElementById("shopSectionIntro");
 if(help)help.textContent={
  properties:Core().activeResidence(gameData)?
   "Your active home is "+Core().activeResidence(gameData).name+
   ". Selecting a classic home below replaces it.":
   "Original homes and residences with daily upkeep. Select one home at a time.",
  facilities:"Buy specialist facilities; operate at most two at once. Upkeep is charged per active in-game day.",
  supplies:"Existing miscellaneous items and two one-time, temporary training supplies.",
  rebirth:"Special residences and services unlock after Normal or Evil Rebirths. Locked rewards remain visible."
 }[id];
 for(const option of document.querySelectorAll("[data-shop-section]")){
  const chosen=option.getAttribute("data-shop-section")===id;
  option.classList.toggle("section-active",chosen);
  option.setAttribute("aria-pressed",String(chosen));
 }
 render();
}
function card(d,type) {
 const node=el("article","shop-extension-card");
 const title=el("h3","shop-extension-name",d.icon+" "+d.name);
 node.appendChild(title);
 node.appendChild(el("p","shop-extension-description",d.description));
 const state=gameData.shopExpansion;
 let owned=false,active=false,cost=type==="supply"?Core().supplyPrice(gameData,d):d.cost,
   upkeep=d.upkeep||0;
 if(type==="facility"){owned=!!state.facilities[d.id];active=!!state.facilities[d.id]?.active;}
 if(type==="special"){owned=!!state.specials[d.id];active=!!state.specials[d.id]?.active;}
 if(type==="supply"){active=state.supply?.id===d.id && state.supply.untilDay>gameData.days;}
 const ready=Core().unlocked(gameData,d);
 const meta=el("p","shop-extension-meta",
  (type==="supply"?"One-time cost: ":"Purchase: ")+price(cost)+
  (upkeep?" · Upkeep/day: "+price(upkeep):"")+
  " · Unlock: "+Core().unlockLabel(d));
 node.appendChild(meta);
 const tags=el("p","shop-extension-state",owned?(active?"● Active":"Owned · inactive"):
  active?"● Active":"Not purchased");
 if(!ready)tags.textContent="🔒 Requires "+Core().unlockLabel(d);
 if(type==="supply"&&active)
   tags.textContent="● Active until in-game day "+Math.floor(state.supply.untilDay).toLocaleString();
 node.appendChild(tags);
 const actions=el("div","shop-extension-actions");
 if(type==="supply"){
  const buy=button("Use · "+price(cost),()=>run(()=>Core().buySupply(gameData,d.id)));
  buy.disabled=!ready||!!(state.supply&&state.supply.untilDay>gameData.days)||gameData.coins<cost;
  actions.appendChild(buy);
 }else{
  if(!owned){
   const buy=button(ready?"Purchase · "+price(cost):"Locked",()=>run(()=>
    type==="facility"?Core().buyFacility(gameData,d.id):Core().buySpecial(gameData,d.id)));
   buy.disabled=!ready||gameData.coins<cost;
   actions.appendChild(buy);
  }else{
   const toggle=button(active?"Deactivate":"Activate",()=>run(()=>
    type==="facility"?Core().toggleFacility(gameData,d.id):Core().toggleSpecial(gameData,d.id)));
   actions.appendChild(toggle);
  }
 }
 if(type==="special"&&d.id==="ancestral-archive"&&owned){
  const select=el("select","shop-extension-select");
  select.setAttribute("aria-label","Choose the skill supported by Ancestral Archive");
  for(const name of Object.values(skillCategories).flat()){
    const opt=el("option",null,name);opt.value=name;select.appendChild(opt);
  }
  select.value=state.archiveSkill;
  select.addEventListener("change",()=>run(()=>Core().chooseArchiveSkill(gameData,select.value)));
  actions.appendChild(select);
 }
 node.appendChild(actions);
 return node;
}
function render(){
 const holder=document.getElementById("expandedShopCatalog");
 if(!holder || !gameData.shopExpansion)return;
 // Don't rebuild the selected-skill dropdown while its native menu is open.
 // A once-per-second refresh would otherwise steal focus on mobile.
 if(document.activeElement?.classList?.contains("shop-extension-select"))return;
 holder.replaceChildren();
 if(section==="facilities"){
  const count=Object.values(gameData.shopExpansion.facilities).filter(x=>x.active).length;
  holder.appendChild(el("p","shop-extension-summary",
   "Facilities operating: "+count+" / "+Core().MAX_ACTIVE_FACILITIES+
   " · Specialist costs/day: "+price(Core().expenses(gameData))));
  for(const d of Core().FACILITIES)holder.appendChild(card(d,"facility"));
 } else if(section==="supplies"){
  holder.appendChild(el("p","shop-extension-summary",
   "One training supply at a time. Effects expire after active in-game days, not elapsed real time."));
  for(const d of Core().SUPPLIES)holder.appendChild(card(d,"supply"));
 } else if(section==="rebirth"){
  const normal=gameData.rebirthOneCount||0,evil=gameData.rebirthTwoCount||0;
  holder.appendChild(el("p","shop-extension-summary",
   "Normal Rebirths: "+normal+" · Evil Rebirths: "+evil+
   " · Only one specialist service and one residence can be active at a time."));
  for(const d of Core().SPECIALS)holder.appendChild(card(d,"special"));
 }
}
function renderRebirth(){
 const holder=document.getElementById("rebirthTalentCatalog");
 const preview=document.getElementById("rebirthPreview");
 if(!gameData.rebirthTalents)return;
 const t=gameData.rebirthTalents;
 if(preview)preview.textContent="Normal Rebirth: resets age to 14, coins, current levels, equipment, shop services, businesses and companions; keeps highest levels, Evil, achievements and permanent talents. Earn "+
  (1+([3,5].includes(gameData.rebirthOneCount+1)?1:0))+
  " new Talent point(s). Evil Rebirth: clears highest task levels too, but grants Evil and keeps earned talents. Both rebirths retain past milestones."+
  " Your starting inheritance is "+price(1000*Core().talentRank(gameData,"inheritance"))+".";
 const points=document.getElementById("rebirthTalentPoints");
 if(points)points.textContent=t.points+" unspent Talent point"+(t.points===1?"":"s");
 if(!holder)return;
 holder.replaceChildren();
 const milestones=el("p","shop-extension-summary",
   "Normal Rebirth milestones: 1 unlocks talents; 3 and 5 award a bonus Talent point. "+
   "Special Shop items unlock at 2, 3 and 4 Normal Rebirths, and 1 or 2 Evil Rebirths.");
 holder.appendChild(milestones);
 for(const d of Core().TALENTS){
  const rank=Core().talentRank(gameData,d.id);
  const node=el("article","shop-extension-card");
  node.appendChild(el("h3","shop-extension-name",d.name+" · "+rank+"/"+d.max));
  node.appendChild(el("p","shop-extension-description",d.description));
  const buy=button(rank>=d.max?"Maximum rank":"Upgrade · 1 Talent point",
   ()=>run(()=>Core().buyTalent(gameData,d.id)));
  buy.disabled=rank>=d.max||t.points<=0;
  node.appendChild(buy);
  holder.appendChild(node);
 }
}
function mount(){
 for(const opt of document.querySelectorAll("[data-shop-section]")){
  opt.addEventListener("click",()=>setSection(opt.getAttribute("data-shop-section")));
 }
 setSection("properties");
 renderRebirth();
}
root.ProgressKnightShopUI=Object.freeze({mount,setSection,render,renderRebirth});
})(typeof window!=="undefined"?window:globalThis);
