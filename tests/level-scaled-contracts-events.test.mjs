import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const worldText=fs.readFileSync("js/world-activities.js","utf8");
const gameText=fs.readFileSync("js/main.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const migrationText=fs.readFileSync("js/save-migrations.js","utf8");
const worldContext={};
vm.runInNewContext(worldText,worldContext);
const World=worldContext.ProgressKnightWorld;
const saveContext={};
vm.runInNewContext(migrationText,saveContext);
const Saves=saveContext.ProgressKnightSaveMigrations;
const plain=x=>JSON.parse(JSON.stringify(x));
const contract=id=>World.CONTRACTS.find(x=>x.id===id);
const event=id=>World.EVENTS.find(x=>x.id===id);

function player(level=10,income=30) {
    const skillNames=["Concentration","Strength","Productivity","Battle tactics",
        "Mana control","Bargaining"];
    const careerNames=["Beggar","Farmer","Miner","Blacksmith","Knight","Mage",
        "Carpenter","Merchant"];
    const tasks={};
    for(const name of [...skillNames,...careerNames])tasks[name]={name,level};
    return {
        days:365*18,coins:100000000,paused:false, incomePerDay:income,
        taskData:tasks,contracts:World.blankContracts(),lifeEvents:World.blankEvents(365*18)
    };
}

test("all contracts are tied to an actual skill, not obsolete historical max levels",()=>{
    const g=player();
    for(const c of World.CONTRACTS) {
        assert.ok(World.relevantSkill(c), "No skill linked to "+c.id);
        assert.ok(Object.hasOwn(g.taskData,World.relevantSkill(c)));
    }
    const c=contract("royal-escort");
    const early=World.contractTerms(g,c);
    g.taskData["Battle tactics"].maxLevel=100000;
    assert.equal(World.contractTerms(g,c).reward,early.reward);
    g.taskData["Battle tactics"].level=100;
    assert.ok(World.contractTerms(g,c).reward>early.reward);
});

test("new skill contracts set their target from the level at acceptance",()=>{
    const novice=player(3);
    const advanced=player(300);
    assert.equal(World.accept(novice,"concentration-training").ok,true);
    assert.equal(World.accept(advanced,"concentration-training").ok,true);
    const a=novice.contracts.active[0],b=advanced.contracts.active[0];
    assert.equal(a.basisLevel,3);
    assert.equal(b.basisLevel,300);
    assert.equal(a.startLevel,3);
    assert.equal(b.startLevel,300);
    assert.ok(b.reward>a.reward,"experienced players should earn larger rewards");
    assert.ok(b.goal<=a.goal,"high-level skills should not require more new levels");
    assert.ok(b.goal>0,"advanced contracts remain attainable");
});

test("work and earnings contracts scale targets and rewards with relevant skills",()=>{
    const low=player(1),high=player(500);
    for(const id of ["beggars-round","royal-escort","first-savings","traders-profit"]) {
        const c=contract(id);
        const lt=World.contractTerms(low,c),ht=World.contractTerms(high,c);
        assert.ok(ht.reward>lt.reward,"advanced payout for "+id);
        assert.ok(ht.goal>=lt.goal,"scaled effort for "+id);
        assert.ok(ht.reward>0 && ht.goal>0);
    }
});

test("accepted rewards and targets stay fixed even after raising skill levels",()=>{
    const g=player(25),c=contract("strength-training");
    World.accept(g,c.id);
    const entry=g.contracts.active[0];
    const old=plain(World.contractTerms(g,c,entry));
    g.taskData.Strength.level=1250;
    assert.deepEqual(plain(World.contractTerms(g,c,entry)),old);
    assert.equal(World.progress(g,entry),old.goal);
    const oldCoins=g.coins;
    assert.equal(World.claim(g,c.id).ok,true);
    assert.equal(g.coins,oldCoins+old.reward);
    assert.equal(World.claim(g,c.id).ok,false);
});

test("new accepted contract records survive save reload with precise frozen amounts",()=>{
    const g=player(650),c=contract("miners-shift");
    World.accept(g,c.id);
    const before=plain(g.contracts.active[0]);
    const restored=plain(g);
    World.prepare(restored);
    assert.deepEqual(plain(restored.contracts.active[0]),before);
    assert.equal(World.contractTerms(restored,c,restored.contracts.active[0]).reward,before.reward);
    assert.equal(World.contractTerms(restored,c,restored.contracts.active[0]).goal,before.goal);
});

test("a pre-upgrade accepted contract keeps its original requirements and reward",()=>{
    const g=player(600),c=contract("beggars-round");
    g.contracts.active.push({id:c.id,startLevel:0,worked:80,earned:0});
    World.prepare(g);
    const entry=g.contracts.active[0];
    const terms=World.contractTerms(g,c,entry);
    assert.equal(terms.legacy,true);
    assert.equal(terms.goal,c.goal);
    assert.equal(terms.reward,c.reward);
    assert.equal(World.progress(g,entry),80);
    g.contracts.active[0].worked=c.goal;
    const old=g.coins;
    assert.equal(World.claim(g,c.id).ok,true);
    assert.equal(g.coins,old+c.reward);
});

test("incomplete contracts cannot be claimed at any scaled level",()=>{
    const g=player(1000);
    World.accept(g,"royal-escort");
    const coins=g.coins;
    assert.equal(World.claim(g,"royal-escort").ok,false);
    assert.equal(g.coins,coins);
});

test("event cash rewards rise with income on spawn and remain capped safely",()=>{
    const early=player(50,5),late=player(50,1000000);
    for(const g of [early,late]) {
        g.lifeEvents.nextAtDay=g.days;
        g.days+=1;
        World.recordTick(g,1,"Beggar",5,()=>0,g.incomePerDay);
        assert.ok(g.lifeEvents.pending);
    }
    const choice=event("wandering-trader").options[0];
    const novice=World.eventOptionTerms(early,event("wandering-trader"),choice);
    const veteran=World.eventOptionTerms(late,event("wandering-trader"),choice);
    assert.ok(veteran.coins>novice.coins*1000);
    assert.ok(veteran.coins<=1000000000000);
    assert.ok(novice.coins>=choice.coins);
});

test("event tuition cost scales with income without changing XP bonus",()=>{
    const g=player(50,20000);
    g.lifeEvents.pending={id:"wandering-trader",incomePerDay:20000};
    const definition=event("wandering-trader"),option=definition.options[1];
    const terms=World.eventOptionTerms(g,definition,option);
    assert.ok(terms.coins< -option.coins,"Training should cost more than original at higher incomes");
    assert.equal(terms.boost.bonus,option.boost.bonus);
    assert.equal(terms.boost.duration,option.boost.duration);
    const coins=g.coins;
    assert.equal(World.chooseEvent(g,"lesson").ok,true);
    assert.equal(g.coins,coins+terms.coins);
    assert.equal(World.multiplier(g,"skillXp"),1.06);
});

test("event payouts snapshot original income and do not reprice after job changes",()=>{
    const g=player(40,10000);
    g.lifeEvents.nextAtDay=g.days;
    g.days++;
    World.recordTick(g,1,"Beggar",0,()=>0,10000);
    const def=World.eventDefinition(g);
    const option=def.options.find(x=>x.coins>0);
    const captured=World.eventOptionTerms(g,def,option).coins;
    g.incomePerDay=9999999;
    assert.equal(World.eventOptionTerms(g,def,option).coins,captured);
    const clone=plain(g);
    World.prepare(clone);
    assert.equal(clone.lifeEvents.pending.incomePerDay,10000);
    assert.equal(World.eventOptionTerms(clone,def,option).coins,captured);
});

test("legacy pending events retain original amounts instead of changing without consent",()=>{
    const g=player(15,2000000);
    g.lifeEvents.pending={id:"wandering-trader"};
    const def=event("wandering-trader"),option=def.options[0];
    assert.equal(World.eventOptionTerms(g,def,option).coins,option.coins);
    const before=g.coins;
    World.chooseEvent(g,"work");
    assert.equal(g.coins,before+220);
});

test("event action labels contain actual snapshot prices, not legacy numbers",()=>{
    const g=player(15,25000);
    g.lifeEvents.pending={id:"wandering-trader",incomePerDay:25000};
    const def=event("wandering-trader");
    for(const option of def.options) {
        const label=World.eventChoiceLabel(g,def,option);
        const terms=World.eventOptionTerms(g,def,option);
        if (terms.coins!==0) {
            assert.ok(label.includes(Math.abs(terms.coins).toLocaleString("en-US")));
        }
    }
    assert.match(gameText,/ProgressKnightWorld\.eventChoiceLabel\(gameData,pending,option\)/);
});

test("event purchase checks scaled affordability and does not grant free XP",()=>{
    const g=player(15,500000);
    g.coins=1000;
    g.lifeEvents.pending={id:"wandering-trader",incomePerDay:500000};
    const def=event("wandering-trader");
    const option=def.options.find(x=>x.coins<0);
    const cost=World.eventOptionTerms(g,def,option).coins;
    assert.ok(cost < -g.coins);
    assert.equal(World.chooseEvent(g,option.id).ok,false);
    assert.equal(g.coins,1000);
    assert.equal(g.lifeEvents.pending.id,"wandering-trader");
    assert.equal(World.multiplier(g,"skillXp"),1);
});

test("saved event snapshot survives v5 save migration",()=>{
    const g=player();
    g.lifeEvents.pending={id:"wandering-trader",incomePerDay:95000};
    const migrated=plain(Saves.migrateSave({
        saveVersion:5,coins:20,days:g.days,
        taskData:{Beggar:{name:"Beggar",level:2,maxLevel:2,xp:0,
            id:"row Beggar",baseData:{name:"Beggar",income:5},xpMultipliers:[],incomeMultipliers:[]}},
        itemData:{Homeless:{name:"Homeless",id:"row Homeless",baseData:{name:"Homeless"}}},
        requirements:{Beggar:{type:"task",completed:true,elements:[],requirements:[]}},
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
        currentProperty:{name:"Homeless"},currentMisc:[],
        lifeEvents:g.lifeEvents
    },{
        coins:0,days:g.days,
        taskData:{Beggar:{name:"Beggar",level:0,maxLevel:0,xp:0,
            id:"row Beggar",baseData:{name:"Beggar",income:5},xpMultipliers:[],incomeMultipliers:[]}},
        itemData:{Homeless:{name:"Homeless",id:"row Homeless",baseData:{name:"Homeless"}}},
        requirements:{Beggar:{type:"task",completed:true,elements:[],requirements:[]}},
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
        currentProperty:{name:"Homeless"},currentMisc:[]
    }).data);
    assert.equal(migrated.lifeEvents.pending.incomePerDay,95000);
});

test("the removed planner cannot interfere with active skill XP",()=>{
    assert.doesNotMatch(html,/Study Planner|studyPlannerTab/);
    assert.doesNotMatch(gameText,/studyPlanner|StudyPlanner|plannerTraining/);
    assert.match(gameText,/doCurrentTask\(gameData\.currentSkill\)/);
    assert.match(gameText,/autoLearn\(\)/);
});

test("existing denominations and the no-offline-progress rule remain unchanged",()=>{
    assert.match(gameText,/var tiers = \["p", "g", "s"\]/);
    assert.match(gameText,/function formatCurrency\(amount\)/);
    assert.match(gameText,/const GAME_SAVE_KEY = "gameDataSave"/);
    assert.doesNotMatch(worldText,/Date\.now\(|lastPlayedAt|offlineEarnings|offlineDays/);
    assert.match(gameText,/setInterval\(update, 1000 \/ updateSpeed\)/);
});
