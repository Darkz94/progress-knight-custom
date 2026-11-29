import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const shopCode=fs.readFileSync("js/shop-expansion.js","utf8");
const uiCode=fs.readFileSync("js/shop-expansion-ui.js","utf8");
const main=fs.readFileSync("js/main.js","utf8");
const html=fs.readFileSync("index.html","utf8").replace(/\?v=[^"]+/g,"");
const economyCode=fs.readFileSync("js/estates-companions.js","utf8");
const migrationCode=fs.readFileSync("js/save-migrations.js","utf8");
const ctx={};
vm.runInNewContext(shopCode,ctx);
const Shop=ctx.ProgressKnightLegacyShop;
const cross=x=>JSON.parse(JSON.stringify(x));
const world={};
vm.runInNewContext(shopCode,world);
vm.runInNewContext(economyCode,world);
const Econ=world.ProgressKnightEconomy;
const saveContext={};
vm.runInNewContext(migrationCode,saveContext);
const Saves=saveContext.ProgressKnightSaveMigrations;

function player(normal=0,evil=0,coins=100000000) {
 const taskData={};
 for(const entry of [...Shop.FACILITIES,...Shop.SUPPLIES,...Shop.SPECIALS]){
  const name=entry.unlock?.job||entry.unlock?.skill;
  if(name)taskData[name]={name,level:100,baseData:{effect:.01}};
 }
 for(const name of ["Concentration","Strength","Battle tactics","Mana control","Productivity","Bargaining"])
  taskData[name]={name,level:200,baseData:{effect:.01}};
 const g={
  coins,days:5110,rebirthOneCount:normal,rebirthTwoCount:evil,taskData,
  shopExpansion:Shop.blankShop(),rebirthTalents:Shop.blankTalents(normal),
  businesses:Econ.blankBusinesses(),companions:Econ.blankCompanions()
 };
 return g;
}

test("Shop categories replace a long scroll without modifying the classic Shop table",()=>{
 assert.match(html,/id="shopSectionIntro"/);
 assert.match(html,/id="expandedShopCatalog"/);
 for(const category of ["properties","facilities","supplies","rebirth"])
  assert.match(html,new RegExp('data-shop-section="'+category+'"'));
 assert.match(html,/id="itemTable"/);
 assert.match(html,/id="rebirthTalentCatalog"/);
 assert.match(html,/id="rebirthPreview"/);
 assert.match(html,/src="js\/shop-expansion.js"/);
 assert.match(html,/src="js\/shop-expansion-ui.js"/);
 assert.ok(html.indexOf('src="js/shop-expansion.js"')<html.indexOf('src="js/main.js"'));
 assert.ok(html.indexOf('src="js/shop-expansion-ui.js"')<html.indexOf('src="js/main.js"'));
 assert.match(main,/ProgressKnightShopUI\.mount\(\)/);
 assert.match(main,/ProgressKnightShopUI\.renderRebirth\(\)/);
});

test("Shop offers three facilities, two supplies and five rebirth unlocks",()=>{
 assert.equal(Shop.FACILITIES.length,3);
 assert.equal(Shop.SUPPLIES.length,2);
 assert.equal(Shop.SPECIALS.length,5);
 assert.equal(new Set([...Shop.FACILITIES,...Shop.SUPPLIES,...Shop.SPECIALS].map(x=>x.id)).size,10);
 assert.ok(Shop.FACILITIES.every(x=>x.cost>0&&x.upkeep>0&&x.bonus>0));
 assert.ok(Shop.SUPPLIES.every(x=>x.cost>0&&x.duration>=60&&x.duration<=180));
 assert.ok(Shop.SPECIALS.every(x=>x.cost>0&&x.upkeep>0));
});

test("All new purchase unlocks refer to real careers, skills or rebirth counts",()=>{
 const jobs=main.slice(main.indexOf("const jobBaseData = {"),main.indexOf("const skillBaseData = {"));
 const skills=main.slice(main.indexOf("const skillBaseData = {"),main.indexOf("const itemBaseData = {"));
 for(const item of [...Shop.FACILITIES,...Shop.SUPPLIES,...Shop.SPECIALS]){
  if(item.unlock.job)assert.ok(jobs.includes('"'+item.unlock.job+'":'),item.id);
  if(item.unlock.skill)assert.ok(skills.includes('"'+item.unlock.skill+'":'),item.id);
  if(item.unlock.normal)assert.ok(item.unlock.normal>=2&&item.unlock.normal<=4);
  if(item.unlock.evil)assert.ok(item.unlock.evil>=1&&item.unlock.evil<=2);
 }
});

test("Facility purchases enforce balance, unlocked career and no duplicate payment",()=>{
 const g=player(0,0,0);
 assert.equal(Shop.buyFacility(g,"training-yard").ok,false);
 assert.equal(g.coins,0);
 g.coins=100000;
 g.taskData.Knight.level=0;
 assert.equal(Shop.buyFacility(g,"training-yard").ok,false);
 g.taskData.Knight.level=15;
 assert.equal(Shop.buyFacility(g,"training-yard").ok,true);
 assert.equal(g.coins,50000);
 assert.equal(Shop.buyFacility(g,"training-yard").ok,false);
 assert.equal(g.coins,50000);
 assert.equal(Shop.buyFacility(g,"invented").ok,false);
});

test("At most two facilities can operate; pausing stops upkeep and XP",()=>{
 const g=player();
 for(const item of Shop.FACILITIES)assert.equal(Shop.buyFacility(g,item.id).ok,true);
 assert.equal(Object.values(g.shopExpansion.facilities).filter(x=>x.active).length,2);
 assert.equal(g.shopExpansion.facilities["alchemy-laboratory"].active,false);
 assert.equal(Shop.toggleFacility(g,"alchemy-laboratory").ok,false);
 Shop.toggleFacility(g,"training-yard");
 assert.equal(Shop.toggleFacility(g,"alchemy-laboratory").ok,true);
 assert.equal(g.shopExpansion.facilities["alchemy-laboratory"].active,true);
 assert.equal(Shop.expenses(g),700);
 assert.equal(Shop.xpMultiplier(g,"Concentration",false,{},{}),1.07);
});

test("Guild Ledger discounts business maintenance but not companion wages",()=>{
 const g=player();
 g.taskData.Farmer={level:25};
 Econ.buyBusiness(g,"farm");
 const b=Econ.dailyExpenses(g);
 assert.equal(b,25);
 Shop.buyFacility(g,"guild-ledger");
 const discount=Econ.dailyExpenses(g);
 assert.equal(discount,24);
 assert.equal(Shop.businessMaintenanceMultiplier(g),.95);
 Shop.toggleFacility(g,"guild-ledger");
 assert.equal(Econ.dailyExpenses(g),25);
});

test("Temporary supplies consume original copper, expire by in-game days, not real time",()=>{
 const g=player();
 const old=g.coins;
 assert.equal(Shop.buySupply(g,"focus-tonic").ok,true);
 assert.equal(g.coins,old-25000);
 assert.equal(g.shopExpansion.supply.untilDay,g.days+90);
 assert.equal(Shop.xpMultiplier(g,"Strength",false,{},{}),1.12);
 assert.equal(Shop.buySupply(g,"career-kit").ok,false);
 g.days+=89;
 assert.equal(Shop.xpMultiplier(g,"Strength",false,{},{}),1.12);
 g.days+=1;
 assert.equal(Shop.xpMultiplier(g,"Strength",false,{},{}),1);
 assert.equal(Shop.buySupply(g,"career-kit").ok,true);
 assert.equal(Shop.xpMultiplier(g,"Beggar",true,{},{}),1.12);
});

test("Rebirth-locked residences do not become available early",()=>{
 const g=player(1,0);
 assert.equal(Shop.unlocked(g,Shop.SPECIALS.find(x=>x.id==="royal-keep")),false);
 assert.equal(Shop.buySpecial(g,"royal-keep").ok,false);
 g.rebirthOneCount=2;
 assert.equal(Shop.buySpecial(g,"royal-keep").ok,true);
 assert.equal(Shop.toggleSpecial(g,"royal-keep").ok,true);
 assert.equal(Shop.activeResidence(g).happiness,10);
 assert.equal(Shop.expenses(g),22000);
 Shop.chooseOldResidence(g);
 assert.equal(Shop.activeResidence(g),null);
 assert.equal(Shop.expenses(g),0);
});

test("Only one specialist service and one premium residence operate at once",()=>{
 const g=player(5,3);
 for(const item of Shop.SPECIALS)Shop.buySpecial(g,item.id);
 Shop.toggleSpecial(g,"royal-keep");
 Shop.toggleSpecial(g,"arcane-sanctuary");
 assert.equal(g.shopExpansion.residence,"arcane-sanctuary");
 assert.equal(Shop.activeResidence(g).happiness,24);
 Shop.toggleSpecial(g,"dark-shrine");
 assert.equal(Shop.evilMultiplier(g),1.06);
 Shop.toggleSpecial(g,"soulforge");
 assert.equal(Shop.evilMultiplier(g),1);
 assert.equal(Shop.specialActive(g,"soulforge"),true);
 assert.equal(Shop.specialActive(g,"dark-shrine"),false);
});

test("Dark Shrine improves Evil gain without manufacturing Evil or currency",()=>{
 const g=player(0,1);
 const before=g.coins;
 Shop.buySpecial(g,"dark-shrine");
 Shop.toggleSpecial(g,"dark-shrine");
 assert.equal(Shop.evilMultiplier(g),1.06);
 assert.equal(g.coins,before-7000000);
 assert.equal(g.rebirthTwoCount,1);
});

test("Ancestral Archive only helps the chosen skill",()=>{
 const g=player(4,0);
 Shop.buySpecial(g,"ancestral-archive");
 Shop.toggleSpecial(g,"ancestral-archive");
 assert.equal(Shop.chooseArchiveSkill(g,"Strength").ok,true);
 assert.equal(Shop.xpMultiplier(g,"Strength",false,{},{}),1.1);
 assert.equal(Shop.xpMultiplier(g,"Concentration",false,{},{}),1);
 assert.equal(Shop.chooseArchiveSkill(g,"nonexistent").ok,false);
});

test("Rebirth talents are capped to five ranks with one point per rank",()=>{
 const g=player(6);
 assert.equal(g.rebirthTalents.points,8);
 for(let i=0;i<5;i++)assert.equal(Shop.buyTalent(g,"study").ok,true);
 assert.equal(Shop.talentRank(g,"study"),5);
 assert.equal(g.rebirthTalents.points,3);
 assert.equal(Shop.buyTalent(g,"study").ok,false);
 assert.equal(Shop.xpMultiplier(g,"Concentration",false,{},{}),1.1);
 assert.equal(Shop.buyTalent(g,"unknown").ok,false);
});

test("Normal Rebirth awards a point and milestone bonuses once",()=>{
 const g=player(2);
 assert.equal(g.rebirthTalents.points,2);
 g.rebirthOneCount=3;
 Shop.normalRebirth(g);
 assert.equal(g.rebirthTalents.points,4);
 Shop.normalRebirth(g);
 assert.equal(g.rebirthTalents.points,4,"No double-awarding");
 g.rebirthOneCount=4;Shop.normalRebirth(g);
 assert.equal(g.rebirthTalents.points,5);
 g.rebirthOneCount=5;Shop.normalRebirth(g);
 assert.equal(g.rebirthTalents.points,7);
 assert.equal(g.rebirthTalents.awardedNormal,5);
});

test("Migrated player with existing Normal Rebirths receives retroactive points",()=>{
 const g=player(5);
 g.rebirthTalents=null;
 Shop.prepare(g);
 assert.equal(g.rebirthTalents.points,7);
 assert.equal(g.rebirthTalents.awardedNormal,5);
 Shop.prepare(g);
 assert.equal(g.rebirthTalents.points,7);
});

test("Spent points and ranks survive normalization without duplication",()=>{
 const g=player(5);
 Shop.buyTalent(g,"career");
 Shop.buyTalent(g,"study");
 const restored=cross(g);
 Shop.prepare(restored);
 assert.equal(restored.rebirthTalents.points,5);
 assert.equal(restored.rebirthTalents.ranks.career,1);
 assert.equal(restored.rebirthTalents.ranks.study,1);
 Shop.prepare(restored);
 assert.equal(restored.rebirthTalents.points,5);
});

test("Inheritance starts both rebirth types with copper while keeping talent ranks",()=>{
 const g=player(5);
 Shop.buyTalent(g,"inheritance");Shop.buyTalent(g,"inheritance");
 g.shopExpansion.facilities["training-yard"]={active:true};
 g.coins=0;
 Shop.resetLife(g);
 assert.equal(g.coins,2000);
 assert.equal(Shop.talentRank(g,"inheritance"),2);
 assert.deepEqual(cross(g.shopExpansion),cross(Shop.blankShop()));
});

test("Thrift Talent reduces all daily expenses with a strict 10% cap",()=>{
 const g=player(5);
 for(let i=0;i<5;i++)Shop.buyTalent(g,"thrift");
 assert.equal(Shop.expenseMultiplier(g),.9);
 assert.match(main,/ProgressKnightLegacyShop\.expenseMultiplier\(gameData\)/);
 assert.match(main,/ProgressKnightLegacyShop\.expenses\(gameData\)/);
});

test("Shop state normalization rejects unknown facilities and limits operation counts",()=>{
 const g=player(5);
 g.shopExpansion={
  facilities:{
   "training-yard":{active:true},
   "guild-ledger":{active:true},
   "alchemy-laboratory":{active:true},
   unknown:{active:true}
  },
  specials:{soulforge:{active:true},"dark-shrine":{active:true}},
  residence:"invented",
  archiveSkill:"Unknown"
 };
 Shop.prepare(g);
 assert.equal(Object.keys(g.shopExpansion.facilities).length,3);
 assert.equal(Object.values(g.shopExpansion.facilities).filter(x=>x.active).length,2);
 assert.equal(Object.values(g.shopExpansion.specials).filter(x=>x.active).length,1);
 assert.equal(g.shopExpansion.residence,null);
 assert.equal(g.shopExpansion.archiveSkill,"Concentration");
});

test("Bankruptcy suspends paid upkeep without deleting one-time purchases",()=>{
 const g=player(5,2);
 Shop.buyFacility(g,"training-yard");
 Shop.buySpecial(g,"dark-shrine");Shop.toggleSpecial(g,"dark-shrine");
 assert.ok(Shop.expenses(g)>0);
 Shop.suspendOnBankruptcy(g);
 assert.equal(Shop.expenses(g),0);
 assert.equal(g.shopExpansion.facilities["training-yard"].active,false);
 assert.equal(g.shopExpansion.specials["dark-shrine"].active,false);
 assert.equal(Object.keys(g.shopExpansion.facilities).length,1);
 assert.match(main,/ProgressKnightLegacyShop\.suspendOnBankruptcy\(gameData\)/);
});

test("Old save data migrates to v6 while retaining jobs, existing currency and milestones",()=>{
 const defaults={
  saveVersion:6,coins:0,days:5110,rebirthOneCount:0,taskData:{
   Beggar:{name:"Beggar",baseData:{name:"Beggar",income:5},id:"row Beggar",
    level:0,maxLevel:0,xp:0,xpMultipliers:[],incomeMultipliers:[]}},
  itemData:{Homeless:{name:"Homeless",baseData:{name:"Homeless"},id:"row Homeless",expenseMultipliers:[]}},
  requirements:{Beggar:{type:"task",completed:true,elements:[],requirements:[]}},
  currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
  currentProperty:{name:"Homeless"},currentMisc:[],
  shopExpansion:Shop.blankShop(),rebirthTalents:{points:0,ranks:{},awardedNormal:0}
 };
 const old=cross(defaults);old.saveVersion=5;old.rebirthOneCount=5;
 old.taskData.Beggar.level=75;old.coins=250000;
 const result=Saves.migrateSave(old,defaults);
 assert.equal(result.upgraded,true);
 assert.equal(result.fromVersion,5);
 assert.equal(result.data.saveVersion,6);
 assert.equal(result.data.coins,250000);
 assert.equal(result.data.taskData.Beggar.level,75);
 // Simulate a genuinely old v5 save with neither new optional root field.
 delete old.rebirthTalents;
 const migrated=Saves.migrateSave(old,defaults);
 const g={...migrated.data,taskData:player().taskData};
 Shop.prepare(g);
 assert.equal(g.rebirthTalents.points,7);
});

test("UI never introduces a new main navigation tab or changes the original Shop code",()=>{
 assert.match(main,/const GAME_SAVE_KEY = "gameDataSave"/);
 assert.match(main,/saveVersion: 6,/);
 assert.match(main,/ProgressKnightLegacyShop\.normalRebirth\(gameData\)/);
 assert.match(main,/ProgressKnightLegacyShop\.resetLife\(gameData\)/);
 assert.match(main,/ProgressKnightLegacyShop\.xpMultiplier\(gameData, extendedTaskName/);
 assert.match(html,/id="itemTable"/);
 assert.doesNotMatch(html,/studyPlannerTab/);
 assert.doesNotMatch(shopCode,/Date\.now\s*\(|setInterval\s*\(|offlineEarnings|offlineProgress/);
 assert.doesNotMatch(uiCode,/Date\.now\s*\(|setInterval\s*\(|offlineEarnings|offlineProgress/);
});


test("Consumable price follows current active income and remains denomination-based",()=>{
 const g=player();
 g.currentJob={getIncome:()=>1000000};
 const def=Shop.SUPPLIES.find(x=>x.id==="focus-tonic");
 assert.equal(Shop.supplyPrice(g,def),25000000);
 const old=g.coins;
 assert.equal(Shop.buySupply(g,"focus-tonic").ok,true);
 assert.equal(g.coins,old-25000000);
 assert.equal(g.shopExpansion.supply.untilDay,g.days+90);
});
test("Royal Vanguard is included in military facility XP bonuses",()=>{
 const g=player();
 Shop.buyFacility(g,"training-yard");
 const groups={Military:["Knight"],"Royal Vanguard":["Commander"]};
 assert.equal(Shop.xpMultiplier(g,"Commander",true,groups,{}),1.07);
});
test("Premium residence costs are balanced against the original high-end properties",()=>{
 const keep=Shop.SPECIALS.find(x=>x.id==="royal-keep");
 const sanctuary=Shop.SPECIALS.find(x=>x.id==="arcane-sanctuary");
 assert.ok(keep.upkeep>=20000 && keep.upkeep<25000);
 assert.ok(sanctuary.upkeep>=250000 && sanctuary.upkeep<=300000);
 assert.ok(sanctuary.happiness<25);
});
