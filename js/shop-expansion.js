/* Shop expansion + rebirth talents. Original copper units, no offline timers.
 * Ordinary housing, miscellaneous goods, jobs and original Evil rules remain.
 */
(function(root) {
"use strict";
const MAX=Number.MAX_SAFE_INTEGER;
const MAX_ACTIVE_FACILITIES=2;
const FACILITIES=Object.freeze([
 {id:"training-yard",name:"Training Yard",icon:"⚔️",cost:50000,upkeep:40,
  effect:"militaryXp",bonus:.07,unlock:{job:"Knight",level:10},
  description:"An active military training ground. +7% military job XP."},
 {id:"guild-ledger",name:"Guild Ledger",icon:"📒",cost:600000,upkeep:150,
  effect:"maintenance",bonus:.05,unlock:{job:"Merchant",level:20},
  description:"An accountant reduces operating business maintenance by 5%."},
 {id:"alchemy-laboratory",name:"Alchemy Laboratory",icon:"⚗️",cost:3000000,upkeep:550,
  effect:"skillXp",bonus:.07,unlock:{job:"Alchemist",level:10},
  description:"Fund controlled research for +7% skill XP."},
]);
const SUPPLIES=Object.freeze([
 {id:"focus-tonic",name:"Focus Tonic",icon:"🧪",cost:25000,duration:90,
  effect:"skillXp",bonus:.12,unlock:{skill:"Concentration",level:30},
  description:"+12% skill XP for 90 active in-game days."},
 {id:"career-kit",name:"Career Preparation Kit",icon:"🎒",cost:80000,duration:90,
  effect:"jobXp",bonus:.12,unlock:{skill:"Productivity",level:40},
  description:"+12% job XP for 90 active in-game days."},
]);
const SPECIALS=Object.freeze([
 {id:"royal-keep",name:"Royal Training Keep",icon:"🏯",type:"residence",
  cost:8000000,upkeep:22000,happiness:10,effect:"militaryXp",bonus:.08,
  unlock:{normal:2},description:"Alternative residence, x10 happiness and +8% military XP."},
 {id:"arcane-sanctuary",name:"Arcane Sanctuary",icon:"✨",type:"residence",
  cost:22000000,upkeep:260000,happiness:24,effect:"magicXp",bonus:.08,
  unlock:{normal:3},description:"Alternative residence, x24 happiness and +8% magical XP."},
 {id:"ancestral-archive",name:"Ancestral Archive",icon:"📜",type:"service",
  cost:15000000,upkeep:12000,effect:"selectedSkill",bonus:.1,
  unlock:{normal:4},description:"+10% XP to one chosen skill while this archive operates."},
 {id:"dark-shrine",name:"Dark Shrine",icon:"🕯️",type:"service",
  cost:7000000,upkeep:18000,effect:"evilGain",bonus:.06,
  unlock:{evil:1},description:"+6% Evil gained on your next Evil Rebirth while active."},
 {id:"soulforge",name:"Soulforge",icon:"🔥",type:"service",
  cost:20000000,upkeep:50000,effect:"combatMagicXp",bonus:.08,
  unlock:{evil:2},description:"+8% military and magical XP while active."},
]);
const TALENTS=Object.freeze([
 {id:"study",name:"Learned Instinct",effect:"skillXp",bonus:.02,max:5,
  description:"+2% skill XP per permanent rank."},
 {id:"career",name:"Career Heritage",effect:"jobXp",bonus:.02,max:5,
  description:"+2% job XP per permanent rank."},
 {id:"thrift",name:"Frugal Living",effect:"expenses",bonus:.02,max:5,
  description:"Reduces all daily expenses by 2% per rank (up to 10%)."},
 {id:"inheritance",name:"Starting Inheritance",effect:"startCoins",bonus:1000,max:5,
  description:"Start every new life with an extra 10s per rank."},
]);
const byId=items=>Object.freeze(Object.fromEntries(items.map(x=>[x.id,x])));
const FAC=byId(FACILITIES),SUP=byId(SUPPLIES),SPEC=byId(SPECIALS),TAL=byId(TALENTS);
const obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const validMoney=x=>Number.isFinite(x)&&x>=0&&x<=MAX;
const own=(map,id)=>Object.prototype.hasOwnProperty.call(map,id);
const capped=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000000?x:0;
function blankShop(){return {facilities:{},supply:null,specials:{},residence:null,archiveSkill:"Concentration"};}
function credited(count){return count+(count>=3?1:0)+(count>=5?1:0);}
function blankTalents(count=0){return {points:credited(capped(count)),ranks:{},awardedNormal: capped(count)};}
function normalizeShop(raw){
 const src=obj(raw)?raw:{},ret=blankShop();
 for(const id of Object.keys(obj(src.facilities)?src.facilities:{})){
  if(FAC[id]&&obj(src.facilities[id]))ret.facilities[id]={active:src.facilities[id].active===true};
 }
 // Enforce the simultaneous facility limit when importing old or edited saves.
 let operating=0;
 for(const id of FACILITIES.map(x=>x.id)){
  if(ret.facilities[id]?.active){operating++;if(operating>MAX_ACTIVE_FACILITIES)ret.facilities[id].active=false;}
 }
 for(const id of Object.keys(obj(src.specials)?src.specials:{})){
  if(SPEC[id]&&obj(src.specials[id]))ret.specials[id]={active:src.specials[id].active===true};
 }
 let serviceSelected=false;
 for(const d of SPECIALS.filter(x=>x.type==="service")){
  const entry=ret.specials[d.id];
  if(entry?.active){if(serviceSelected)entry.active=false;serviceSelected=true;}
 }
 if(src.residence&&SPEC[src.residence]?.type==="residence"&&ret.specials[src.residence])
  ret.residence=src.residence;
 if(typeof src.archiveSkill==="string"&&src.archiveSkill.length<=80)ret.archiveSkill=src.archiveSkill;
 if(obj(src.supply)&&SUP[src.supply.id]&&validMoney(src.supply.untilDay))
  ret.supply={id:src.supply.id,untilDay:src.supply.untilDay};
 return ret;
}
function normalizeTalents(raw,count){
 if(!obj(raw))return blankTalents(count);
 const state=blankTalents(count);
 state.ranks={};
 let spent=0;
 for(const t of TALENTS){
  const rank=raw.ranks&&raw.ranks[t.id];
  const valid=Number.isInteger(rank)&&rank>=0&&rank<=t.max?rank:0;
  state.ranks[t.id]=valid;spent+=valid;
 }
 state.awardedNormal=Math.max(capped(count),capped(raw.awardedNormal));
 // Never create talent points out of thin air or lose previously earned ranks.
 const earned=credited(state.awardedNormal);
 state.points=Math.max(0,Math.min(earned-spent,capped(raw.points)));
 if(!Number.isSafeInteger(raw.points))state.points=Math.max(0,earned-spent);
 return state;
}
function prepare(game){
 game.shopExpansion=normalizeShop(game.shopExpansion);
 game.rebirthTalents=normalizeTalents(game.rebirthTalents,game.rebirthOneCount);
 if(!game.taskData?.[game.shopExpansion.archiveSkill])
  game.shopExpansion.archiveSkill="Concentration";
}
function unlocked(game,def){
 if(!game||!def)return false;
 const rule=def.unlock||{};
 if(rule.normal&&capped(game.rebirthOneCount)<rule.normal)return false;
 if(rule.evil&&capped(game.rebirthTwoCount)<rule.evil)return false;
 const name=rule.job||rule.skill;
 if(name&&(!game.taskData?.[name]||game.taskData[name].level<rule.level))return false;
 return true;
}
function unlockLabel(def){
 const u=def.unlock||{};
 return u.normal?u.normal+" Normal Rebirths":u.evil?u.evil+" Evil Rebirths":
  (u.job||u.skill)+" level "+u.level;
}
function spend(game,cost){if(!validMoney(cost)||!validMoney(game?.coins)||game.coins<cost)return false;game.coins-=cost;return true;}
function buyFacility(game,id){
 const d=FAC[id],s=game?.shopExpansion;
 if(!d||!s)return {ok:false,message:"Unknown facility."};
 if(own(s.facilities,id))return {ok:false,message:"Already purchased."};
 if(!unlocked(game,d))return {ok:false,message:"Requires "+unlockLabel(d)+"."};
 if(!spend(game,d.cost))return {ok:false,message:"Insufficient funds."};
 const count=Object.values(s.facilities).filter(x=>x.active).length;
 s.facilities[id]={active:count<MAX_ACTIVE_FACILITIES};
 return {ok:true,message:d.name+" purchased"+(s.facilities[id].active?" and activated.":"; inactive until a slot is free.")};
}
function toggleFacility(game,id){
 const s=game?.shopExpansion;
 if(!FAC[id]||!s?.facilities[id])return {ok:false,message:"Not purchased."};
 if(!s.facilities[id].active && Object.values(s.facilities).filter(x=>x.active).length>=MAX_ACTIVE_FACILITIES)
  return {ok:false,message:"Only two facilities may run at a time."};
 s.facilities[id].active=!s.facilities[id].active;
 return {ok:true,message:FAC[id].name+(s.facilities[id].active?" activated.":" paused.")};
}
function supplyPrice(game,d) {
 if(!d)return null;
 // A modest skill supply stays a meaningful coin sink even for late-game
 // professions; business revenue uses the same active-day income scale.
 let daily=0;
 try {
  daily=Math.max(0,(game?.currentJob?.getIncome?.()||0)+
   (typeof ProgressKnightEconomy!=="undefined"?ProgressKnightEconomy.dailyRevenue(game):0));
 }catch(error){daily=0;}
 return Math.min(1000000000000,Math.max(d.cost,Math.round(daily*25)));
}
function buySupply(game,id){
 const d=SUP[id],s=game?.shopExpansion;
 if(!d||!s)return {ok:false,message:"Unknown supply."};
 if(!unlocked(game,d))return {ok:false,message:"Requires "+unlockLabel(d)+"."};
 if(s.supply&&s.supply.untilDay>game.days)
  return {ok:false,message:"Finish the current supply first."};
 if(!spend(game,supplyPrice(game,d)))return {ok:false,message:"Insufficient funds."};
 s.supply={id,untilDay:game.days+d.duration};
 return {ok:true,message:d.name+" active for "+d.duration+" in-game days."};
}
function buySpecial(game,id){
 const d=SPEC[id],s=game?.shopExpansion;
 if(!d||!s)return {ok:false,message:"Unknown unlock."};
 if(own(s.specials,id))return {ok:false,message:"Already owned this life."};
 if(!unlocked(game,d))return {ok:false,message:"Requires "+unlockLabel(d)+"."};
 if(!spend(game,d.cost))return {ok:false,message:"Insufficient funds."};
 s.specials[id]={active:false};
 return {ok:true,message:d.name+" purchased. Choose Activate to use it."};
}
function toggleSpecial(game,id){
 const d=SPEC[id],s=game?.shopExpansion;
 if(!d||!s?.specials[id])return {ok:false,message:"Not purchased."};
 const current=s.specials[id].active;
 if(d.type==="residence"){
  for(const def of SPECIALS.filter(x=>x.type==="residence")){
   if(s.specials[def.id])s.specials[def.id].active=false;
  }
  s.residence=current?null:id;
  s.specials[id].active=!current;
 }else{
  if(!current)for(const def of SPECIALS.filter(x=>x.type==="service")){
   if(s.specials[def.id])s.specials[def.id].active=false;
  }
  s.specials[id].active=!current;
 }
 return {ok:true,message:d.name+(s.specials[id].active?" activated.":" deactivated.")};
}
function chooseArchiveSkill(game,name){
 if(!game?.shopExpansion?.specials["ancestral-archive"]||!game.taskData?.[name]||
   !game.taskData[name].baseData?.effect)return {ok:false,message:"Choose an available skill after purchasing the Archive."};
 game.shopExpansion.archiveSkill=name;
 return {ok:true,message:"Ancestral Archive now supports "+name+"."};
}
function chooseOldResidence(game){if(game?.shopExpansion){game.shopExpansion.residence=null;
 for(const id of ["royal-keep","arcane-sanctuary"])
  if(game.shopExpansion.specials[id])game.shopExpansion.specials[id].active=false;}}
function activeResidence(game){const id=game?.shopExpansion?.residence;return id&&SPEC[id]?.type==="residence"&&game.shopExpansion.specials[id]?.active?SPEC[id]:null;}
function facilityActive(game,id){return game?.shopExpansion?.facilities[id]?.active===true;}
function specialActive(game,id){return game?.shopExpansion?.specials[id]?.active===true;}
function expenses(game){
 const s=game?.shopExpansion;if(!s)return 0;
 let daily=0;
 for(const d of FACILITIES)if(facilityActive(game,d.id))daily+=d.upkeep;
 for(const d of SPECIALS)if(specialActive(game,d.id))daily+=d.upkeep;
 return daily;
}
function businessMaintenanceMultiplier(game){return facilityActive(game,"guild-ledger")?0.95:1;}
function talentRank(game,id){return game?.rebirthTalents?.ranks?.[id]||0;}
function expenseMultiplier(game){return 1-.02*talentRank(game,"thrift");}
function xpMultiplier(game,name,isJob,jobGroups,skillGroups){
 let bonus=0;
 const groups= isJob?jobGroups:skillGroups;
 const military=isJob?!!(groups?.Military?.includes(name)||
   groups?.["Royal Vanguard"]?.includes(name)):!!groups?.Combat?.includes(name);
 const magical=isJob?!!(groups?.["The Arcane Association"]?.includes(name)||
   groups?.["High Arcana"]?.includes(name)):!!groups?.Magic?.includes(name);
 bonus+=.02*talentRank(game,isJob?"career":"study");
 if(isJob){
  if(military&&facilityActive(game,"training-yard"))bonus+=.07;
 }else{
  if(facilityActive(game,"alchemy-laboratory"))bonus+=.07;
  if(specialActive(game,"ancestral-archive")&&game.shopExpansion.archiveSkill===name)bonus+=.1;
 }
 const residence=activeResidence(game);
 if(residence && ((residence.effect==="militaryXp"&&military)||
    (residence.effect==="magicXp"&&magical)))bonus+=residence.bonus;
 if(specialActive(game,"soulforge")&&(military||magical))bonus+=.08;
 const supply=game?.shopExpansion?.supply;
 const item=SUP[supply?.id];
 if(item && supply.untilDay>game.days && item.effect===(isJob?"jobXp":"skillXp"))
  bonus+=item.bonus;
 // One-off improvements are deliberately modest compared with native multipliers.
 return 1+Math.min(.6,bonus);
}
function evilMultiplier(game){return specialActive(game,"dark-shrine")?1.06:1;}
function buyTalent(game,id){
 const t=TAL[id],s=game?.rebirthTalents;
 if(!t||!s)return {ok:false,message:"Unknown talent."};
 const rank=talentRank(game,id);
 if(rank>=t.max)return {ok:false,message:"Talent at maximum rank."};
 if(s.points<1)return {ok:false,message:"No Rebirth Talent points remaining."};
 s.points--;s.ranks[id]=rank+1;
 return {ok:true,message:t.name+" upgraded to rank "+(rank+1)+"."};
}
function normalRebirth(game){
 const s=game?.rebirthTalents;if(!s)return;
 const count=capped(game.rebirthOneCount);
 if(count<=s.awardedNormal)return;
 s.points+=credited(count)-credited(s.awardedNormal);
 s.awardedNormal=count;
}
function suspendOnBankruptcy(game){
  const s=game?.shopExpansion;if(!s)return;
  for(const facility of Object.values(s.facilities))facility.active=false;
  for(const special of Object.values(s.specials))special.active=false;
  s.residence=null;
 }
 function resetLife(game){
 game.shopExpansion=blankShop();
 // Talents earned in past lives are permanent. Start-cash is intentionally
 // small and uses the same copper units as every other price.
 game.coins=Math.min(MAX,game.coins+1000*talentRank(game,"inheritance"));
}
root.ProgressKnightLegacyShop=Object.freeze({
 FACILITIES,SUPPLIES,SPECIALS,TALENTS,MAX_ACTIVE_FACILITIES,
 blankShop,blankTalents,credited,normalizeShop,normalizeTalents,prepare,
 unlocked,unlockLabel,buyFacility,toggleFacility,supplyPrice,buySupply,
 buySpecial,toggleSpecial,chooseArchiveSkill,chooseOldResidence,activeResidence,
 facilityActive,specialActive,expenses,businessMaintenanceMultiplier,
 expenseMultiplier,xpMultiplier,evilMultiplier,talentRank,buyTalent,
 normalRebirth,suspendOnBankruptcy,resetLife
});
})(typeof window!=="undefined"?window:globalThis);
