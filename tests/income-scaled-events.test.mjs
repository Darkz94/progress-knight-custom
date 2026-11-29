import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const gameScript=fs.readFileSync("js/main.js","utf8");
const moduleText=fs.readFileSync("js/world-activities.js","utf8");
const saveText=fs.readFileSync("js/save-migrations.js","utf8");
const ctx={};vm.runInNewContext(moduleText,ctx);
const World=ctx.ProgressKnightWorld;
const migrate={};vm.runInNewContext(saveText,migrate);
const Saves=migrate.ProgressKnightSaveMigrations;
const plain=x=>JSON.parse(JSON.stringify(x));
function game(income=10000){
 const names=["Beggar","Farmer","Miner","Merchant","Knight","Royal Guard",
  "Master Craftsman","Concentration","Mana control"];
 const taskData=Object.fromEntries(names.map(name=>[name,{name,level:60}]));
 return {
   days:5110,coins:500000000,paused:false,taskData,
   lifeEvents:World.blankEvents(5110),dailyIncome:income
 };
}
function event(id){return World.EVENTS.find(e=>e.id===id)}
function spawn(g,rng=()=>0){
 g.days+=World.EVENT_GAP_DAYS;
 return World.recordTick(g,World.EVENT_GAP_DAYS,rng,g.dailyIncome);
}

test("All eleven events have income-priced rewards, optional paid training and decline",()=>{
 assert.equal(World.EVENTS.length,11);
 for(const def of World.EVENTS) {
   const positive=def.options.find(x=>x.coins>0);
   const paid=def.options.find(x=>x.coins<0);
   const decline=def.options.find(x=>x.coins===0);
   assert.ok(positive&&paid&&decline,def.id);
   assert.ok(paid.boost&&paid.boost.bonus<=.20,def.id);
 }
});
test("Early and high-income characters receive appropriate scaled event payouts",()=>{
 const early=game(50),late=game(5000000);
 spawn(early);spawn(late);
 const def=World.eventDefinition(early);
 const offer=def.options.find(x=>x.coins>0);
 const small=World.eventOptionTerms(early,def,offer).coins;
 const large=World.eventOptionTerms(late,def,offer).coins;
 assert.ok(large>small*100000);
 assert.ok(large<=1e12);
 assert.equal(late.lifeEvents.pending.incomePerDay,5000000);
});
test("Promotions cannot reprice choices after event appears",()=>{
 const g=game(50000);spawn(g);
 const def=World.eventDefinition(g);
 const option=def.options.find(x=>x.coins<0);
 const price=World.eventOptionTerms(g,def,option).coins;
 g.dailyIncome=5000000;
 assert.equal(World.eventOptionTerms(g,def,option).coins,price);
 const saved=plain(g);World.prepare(saved);
 assert.equal(World.eventOptionTerms(saved,def,option).coins,price);
});
test("Training purchase cannot exceed balance and never grants a free bonus",()=>{
 const g=game(300000);g.coins=2000;
 g.lifeEvents.pending={id:"travelling-healer",incomePerDay:300000};
 const def=World.eventDefinition(g);
 assert.equal(World.chooseEvent(g,"lesson").ok,false);
 assert.equal(World.multiplier(g,"skillXp"),1);
 assert.equal(g.lifeEvents.pending.id,"travelling-healer");
 assert.equal(g.coins,2000);
});
test("Encounter choice labels show scaled price rather than the original baseline",()=>{
 const g=game(500000);g.lifeEvents.pending={id:"royal-tournament",incomePerDay:500000};
 const def=World.eventDefinition(g);
 const choice=def.options.find(x=>x.coins>0);
 const amount=World.eventOptionTerms(g,def,choice).coins;
 assert.ok(World.eventChoiceLabel(g,def,choice).includes(amount.toLocaleString("en-US")));
 assert.match(gameScript,/formatCurrencyText\(caption\)/);
});
test("Old waiting Life Events preserve old prices without snapshot data",()=>{
 const g=game();
 g.lifeEvents.pending={id:"travelling-scholar"};
 const def=World.eventDefinition(g),choice=def.options.find(x=>x.coins>0);
 assert.equal(World.eventOptionTerms(g,def,choice).coins,choice.coins);
});
test("New event definitions survive normalization and preserve saved income snapshots",()=>{
 const g=game();g.lifeEvents.pending={id:"royal-tournament",incomePerDay:500000};
 World.prepare(g);
 assert.equal(g.lifeEvents.pending.id,"royal-tournament");
 assert.equal(g.lifeEvents.pending.incomePerDay,500000);
 const old=plain(g);
 World.prepare(g);
 assert.deepEqual(plain(g.lifeEvents),old.lifeEvents);
});
test("Normal/Evil rebirth clears a pending choice and boost but retains event history",()=>{
 const g=game();g.lifeEvents.pending={id:"harvest-fair",incomePerDay:1000};
 assert.equal(World.chooseEvent(g,"trade").ok,true);
 const counter=g.lifeEvents.lifetimeResolved;
 World.resetLife(g);
 assert.equal(g.lifeEvents.pending,null);
 assert.equal(g.lifeEvents.boost,null);
 assert.equal(g.lifeEvents.lifetimeResolved,counter);
});
test("Event logic cannot run during paused play or infer offline activity",()=>{
 const g=game();
 g.paused=true;
 g.days+=World.EVENT_GAP_DAYS;
 assert.equal(World.recordTick(g,World.EVENT_GAP_DAYS,()=>0,1000),null);
 assert.equal(g.lifeEvents.pending,null);
 assert.doesNotMatch(moduleText,/Date\.now\s*\(|lastPlayedAt|offlineEarnings|setInterval\s*\(/);
});
