import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const worldText = fs.readFileSync("js/world-activities.js", "utf8");
const mainText = fs.readFileSync("js/main.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const migrationText = fs.readFileSync("js/save-migrations.js", "utf8");
const ctx = {};
vm.runInNewContext(worldText, ctx);
const World = ctx.ProgressKnightWorld;
const migrationContext = {};
vm.runInNewContext(migrationText, migrationContext);
const Saves = migrationContext.ProgressKnightSaveMigrations;
const plain = value => JSON.parse(JSON.stringify(value));

function game(coins = 1000000) {
    const g = {
        saveVersion:5,days:5110,coins,evil:0,paused:false,
        taskData: {
            Beggar:{name:"Beggar",level:12,maxLevel:12,xp:0},
            Farmer:{name:"Farmer",level:2,maxLevel:2,xp:0},
            Miner:{name:"Miner",level:12,maxLevel:12,xp:0},
            Knight:{name:"Knight",level:11,maxLevel:11,xp:0},
            Mage:{name:"Mage",level:1,maxLevel:1,xp:0},
            Blacksmith:{name:"Blacksmith",level:1,maxLevel:1,xp:0},
            Carpenter:{name:"Carpenter",level:1,maxLevel:1,xp:0},
            Merchant:{name:"Merchant",level:11,maxLevel:11,xp:0},
            Concentration:{name:"Concentration",level:25,maxLevel:25,xp:0},
            Strength:{name:"Strength",level:25,maxLevel:25,xp:0},
            "Battle tactics":{name:"Battle tactics",level:5,maxLevel:5,xp:0},
            "Mana control":{name:"Mana control",level:0,maxLevel:0,xp:0},
        },
        contracts:World.blankContracts(),
        lifeEvents:World.blankEvents(5110),
    };
    return g;
}
function tick(g,days,job,earn,rng) {
    g.days+=days;
    return World.recordTick(g,days,job,earn,rng);
}
function extract(name) {
    const start = mainText.indexOf("function " + name + "(");
    assert.ok(start >= 0, "Missing function " + name);
    const open = mainText.indexOf("{",start);
    let depth=0;
    for(let i=open;i<mainText.length;i++){
        if(mainText[i]==="{")depth++;
        if(mainText[i]==="}")depth--;
        if(!depth)return mainText.slice(start,i+1);
    }
    throw Error("Unterminated "+name);
}

test("new script precedes main, with contract and life-event UI panels and visible status", () => {
    assert.ok(html.indexOf('src="js/world-activities.js"') >= 0);
    assert.ok(html.indexOf('src="js/world-activities.js"') < html.indexOf('src="js/main.js"'));
    for(const id of ["contractsTab","contractSummary","contractCatalog","contractStatus",
        "lifeEventsTab","lifeEventsTabButton","lifeEventPanel","lifeEventSummary",
        "lifeEventStatus","worldEventNotice"]) {
        assert.ok(html.includes('id="'+id+'"'),"Missing "+id);
    }
    assert.ok(mainText.includes("ProgressKnightWorld.prepare(gameData)"));
    assert.match(mainText,/function renderWorldPanels\(/);
});

test("there are 13 unique contracts with sensible coin rewards and up to 3 active", () => {
    assert.equal(World.CONTRACTS.length,13);
    assert.equal(World.MAX_ACTIVE,3);
    assert.equal(new Set(World.CONTRACTS.map(c=>c.id)).size,13);
    for(const c of World.CONTRACTS){
        assert.ok(Number.isInteger(c.reward) && c.reward>0);
        assert.ok(c.goal>0);
        assert.ok(["work","skill","earn"].includes(c.type));
    }
});

test("accepts up to three unlocked contracts but no duplicate or invented IDs", () => {
    const g=game();
    for(const id of ["beggars-round","concentration-training","first-savings"])
        assert.equal(World.accept(g,id).ok,true);
    assert.equal(g.contracts.active.length,3);
    assert.equal(World.accept(g,"strength-training").ok,false);
    assert.equal(World.accept(g,"beggars-round").ok,false);
    assert.equal(World.accept(g,"invalid-id").ok,false);
});

test("contracts with gated professions cannot be accepted before job unlock", () => {
    const g=game();
    g.taskData.Mage.level=0;
    assert.equal(World.accept(g,"arcane-service").ok,false);
    g.taskData.Mage.level=1;
    assert.equal(World.accept(g,"arcane-service").ok,true);
});

test("contracts only gain work and earnings from the real active game tick", () => {
    const g=game();
    World.accept(g,"beggars-round");
    World.accept(g,"first-savings");
    const before=g.days;
    World.recordTick(g,0,"Beggar",1500);
    assert.equal(g.days,before);
    assert.equal(g.contracts.active[1].earned,0);
    assert.equal(g.contracts.active[0].worked,0);
    g.paused=true;
    World.recordTick(g,50,"Beggar",1000);
    assert.equal(g.contracts.active[1].earned,0);
    assert.equal(g.contracts.active[0].worked,0);
    g.paused=false;
    tick(g,20,"Farmer",300);
    assert.equal(g.contracts.active[0].worked,0);
    assert.equal(g.contracts.active[1].earned,300);
    tick(g,35,"Beggar",100);
    assert.equal(g.contracts.active[0].worked,35);
    assert.equal(g.contracts.active[1].earned,400);
});

test("job income earned before expenses counts, but event or contract coins do not", () => {
    const g=game();
    World.accept(g,"first-savings");
    tick(g,50,"Beggar",150);
    g.coins+=10000; // Event or other money does not call recordTick with a job gain.
    assert.equal(World.progress(g,g.contracts.active[0]),150);
    tick(g,20,"Beggar",100);
    assert.equal(World.progress(g,g.contracts.active[0]),250);
    assert.match(mainText,/var earnedFromJob = Math.max\(0, gameData.coins - balanceBeforeJob\)/);
    assert.match(mainText,/ProgressKnightWorld.recordTick\(gameData, advancedDays/);
});

test("skill contracts count only levels earned after acceptance", () => {
    const g=game();
    World.accept(g,"concentration-training");
    let e=g.contracts.active[0];
    assert.equal(e.startLevel,25);
    assert.equal(World.progress(g,e),0);
    g.taskData.Concentration.level=31;
    assert.equal(World.progress(g,e),6);
    g.taskData.Concentration.level=35;
    assert.equal(World.progress(g,e),World.contractTerms(g,World.CONTRACTS.find(c=>c.id===e.id),e).goal);
});

test("claims award coins once, free a slot, and cannot be repeated", () => {
    const g=game(0);
    assert.equal(World.accept(g,"beggars-round").ok,true);
    const definition=World.CONTRACTS.find(c=>c.id==="beggars-round");
    const terms=World.contractTerms(g,definition,g.contracts.active[0]);
    tick(g,terms.goal,"Beggar",0);
    const reward=terms.reward;
    assert.equal(World.claim(g,"beggars-round").ok,true);
    assert.equal(g.coins,reward);
    assert.equal(g.contracts.active.length,0);
    assert.equal(g.contracts.lifetimeCompleted,1);
    assert.equal(World.claim(g,"beggars-round").ok,false);
    assert.equal(World.accept(g,"beggars-round").ok,false);
    assert.equal(g.coins,reward);
});

test("cannot claim incomplete contracts and abandon loses progress without any payout", () => {
    const g=game(1000);
    World.accept(g,"first-savings");
    tick(g,1,"Beggar",10);
    assert.equal(World.claim(g,"first-savings").ok,false);
    assert.equal(World.abandon(g,"first-savings"),true);
    assert.equal(g.contracts.active.length,0);
    assert.equal(g.coins,1000);
    assert.equal(World.accept(g,"first-savings").ok,true);
    assert.equal(World.progress(g,g.contracts.active[0]),0);
});

test("contracts never pay while the game is closed, paused or simply reloaded", () => {
    const g=game(15);
    World.accept(g,"beggars-round");
    const stored=plain(g);
    const restored=plain(stored);
    World.prepare(restored);
    assert.equal(restored.coins,15);
    assert.equal(restored.contracts.active[0].worked,0);
    assert.equal(World.claim(restored,"beggars-round").ok,false);
    assert.equal(World.recordTick(restored,0,"Beggar",500),null);
    assert.equal(restored.coins,15);
});

test("there are 7 unique event encounters with selectable consequences", () => {
    assert.equal(World.EVENTS.length,7);
    assert.equal(new Set(World.EVENTS.map(e=>e.id)).size,7);
    for(const event of World.EVENTS){
        assert.ok(event.options.length>=2);
        assert.equal(new Set(event.options.map(x=>x.id)).size,event.options.length);
    }
});

test("events appear after active in-game days and stay pending until chosen", () => {
    const g=game();
    g.lifeEvents.nextAtDay=g.days+10;
    const before=tick(g,9,"Beggar",0,()=>0);
    assert.equal(before,null);
    assert.equal(g.lifeEvents.pending,null);
    const spawned=tick(g,1,"Beggar",0,()=>0);
    assert.ok(spawned);
    assert.equal(World.eventDefinition(g).id,spawned.id);
    tick(g,270,"Beggar",0,()=>0);
    assert.equal(World.eventDefinition(g).id,spawned.id);
    assert.equal(g.lifeEvents.lifetimeResolved,0);
});

test("event actions cannot be paid without funds, and invalid choices cannot claim rewards", () => {
    const g=game(100);
    g.lifeEvents.pending={id:"wandering-trader"};
    assert.equal(World.chooseEvent(g,"lesson").ok,false);
    assert.equal(World.chooseEvent(g,"unknown").ok,false);
    assert.equal(g.coins,100);
    assert.equal(g.lifeEvents.pending.id,"wandering-trader");
    assert.equal(g.lifeEvents.lifetimeResolved,0);
});

test("events grant one choice at a time, do not stack, and do not repeat on refresh", () => {
    const g=game(10000);
    g.lifeEvents.pending={id:"wandering-trader"};
    const response=World.chooseEvent(g,"lesson");
    assert.equal(response.ok,true);
    assert.equal(g.coins,9550);
    assert.equal(g.lifeEvents.pending,null);
    assert.equal(g.lifeEvents.lifetimeResolved,1);
    assert.equal(World.multiplier(g,"skillXp"),1.06);
    assert.equal(World.multiplier(g,"jobXp"),1);
    assert.equal(World.chooseEvent(g,"lesson").ok,false);
    assert.equal(g.coins,9550);
    g.lifeEvents.pending={id:"village-festival"};
    assert.equal(World.chooseEvent(g,"study").ok,true);
    assert.equal(World.multiplier(g,"skillXp"),1.08);
    assert.equal(g.lifeEvents.lifetimeResolved,2);
});

test("event XP boosts expire in game days and do not change age themselves", () => {
    const g=game(5000);
    const start=g.days;
    g.lifeEvents.pending={id:"wandering-trader"};
    assert.equal(World.chooseEvent(g,"lesson").ok,true);
    assert.equal(g.days,start);
    assert.equal(World.multiplier(g,"skillXp"),1.06);
    g.days=start+80;
    assert.equal(World.multiplier(g,"skillXp"),1);
    assert.equal(g.days,start+80);
});

test("event choices cannot subtract coins below zero or overflow safe balances", () => {
    const g=game(Number.MAX_SAFE_INTEGER);
    g.lifeEvents.pending={id:"wandering-trader"};
    assert.equal(World.chooseEvent(g,"work").ok,false);
    assert.equal(g.coins,Number.MAX_SAFE_INTEGER);
    assert.equal(World.chooseEvent(g,"leave").ok,true);
    assert.equal(g.coins,Number.MAX_SAFE_INTEGER);
});

test("events are generated only from unlocked pools and avoid immediate repeats", () => {
    const g=game();
    g.lifeEvents.nextAtDay=g.days;
    g.lifeEvents.lastEventId="wandering-trader";
    const event=tick(g,1,"Beggar",0,()=>0);
    assert.notEqual(event.id,"wandering-trader");
    assert.ok(World.EVENTS.some(e=>e.id===event.id));
    const locked=game();
    locked.lifeEvents.nextAtDay=locked.days;
    locked.taskData.Mage.level=0;
    locked.taskData["Mana control"].level=0;
    const eligible=World.EVENTS.filter(e=>!e.unlock || (locked.taskData[e.unlock.job||e.unlock.skill]?.level>=e.unlock.level));
    assert.ok(eligible.length < World.EVENTS.length);
});

test("contract and event state survive reload and invalid records are discarded", () => {
    const g=game(1000);
    World.accept(g,"beggars-round");
    tick(g,30,"Beggar",0);
    g.lifeEvents.pending={id:"wandering-trader"};
    const saved=plain(g);
    World.prepare(saved);
    assert.equal(saved.contracts.active[0].worked,30);
    assert.equal(saved.lifeEvents.pending.id,"wandering-trader");
    saved.contracts.active.push({id:"invented",earned:99999});
    saved.contracts.completed.push("fake");
    saved.lifeEvents.pending={id:"invented"};
    World.prepare(saved);
    assert.equal(saved.contracts.active.length,1);
    assert.equal(saved.contracts.completed.length,0);
    assert.equal(saved.lifeEvents.pending,null);
});

test("rebirth clears unfinished contracts and pending encounters, preserving lifetime totals", () => {
    const g=game(1000);
    World.accept(g,"beggars-round");
    const goal=World.contractTerms(g,World.CONTRACTS.find(x=>x.id==="beggars-round"),g.contracts.active[0]).goal;
    tick(g,goal,"Beggar",0);
    World.claim(g,"beggars-round");
    g.lifeEvents.pending={id:"wandering-trader"};
    World.chooseEvent(g,"work");
    g.lifeEvents.pending={id:"village-festival"};
    g.days=365*14;
    World.resetLife(g);
    assert.deepEqual(plain(g.contracts.active),[]);
    assert.deepEqual(plain(g.contracts.completed),[]);
    assert.equal(g.contracts.lifetimeCompleted,1);
    assert.equal(g.lifeEvents.pending,null);
    assert.equal(g.lifeEvents.lifetimeResolved,1);
    assert.equal(g.lifeEvents.boost,null);
    assert.equal(g.lifeEvents.nextAtDay,g.days+World.EVENT_GAP_DAYS);
    const resetFunction = extract("rebirthReset");
    assert.ok(resetFunction.includes("ProgressKnightWorld.resetLife(gameData)"));
    assert.ok(resetFunction.indexOf("gameData.days = 365 * 14") <
        resetFunction.indexOf("ProgressKnightWorld.resetLife(gameData)"),
        "Event cooldown must restart after resetting to the new character's age.");
});

test("version-3 migration still preserves world state with v5 saves", () => {
    const defaults={coins:0,days:5110,taskData:{
        Beggar:{name:"Beggar",baseData:{name:"Beggar",income:5},id:"row Beggar",
            level:0,maxLevel:0,xp:0,xpMultipliers:[],incomeMultipliers:[]}},
        itemData:{Homeless:{name:"Homeless",baseData:{name:"Homeless"},id:"row Homeless",expenseMultipliers:[]}},
        requirements:{Beggar:{type:"task",completed:true,elements:[],requirements:[]}},
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},currentProperty:{name:"Homeless"},
        currentMisc:[],saveVersion:5};
    const old=JSON.parse(JSON.stringify(defaults));
    old.saveVersion=3;
    old.coins=456789;
    old.taskData.Beggar.level=250;
    old.days=365*85;
    const m=Saves.migrateSave(old,defaults);
    assert.equal(m.upgraded,true);
    assert.equal(m.fromVersion,3);
    assert.equal(m.data.saveVersion,5);
    assert.equal(m.data.coins,456789);
    assert.equal(m.data.taskData.Beggar.level,250);
    assert.equal(m.data.contracts.active.length,0);
    assert.equal(m.data.lifeEvents.nextAtDay,old.days+World.EVENT_GAP_DAYS);
});

test("version-5 saves round-trip active contract progress, completed IDs and pending events", () => {
    const g=game();
    World.accept(g,"concentration-training");
    g.taskData.Concentration.level+=3;
    g.contracts.completed.push("first-savings");
    g.lifeEvents.pending={id:"village-festival"};
    g.lifeEvents.lastEventId="wandering-trader";
    const old=plain(g);
    const restored=plain(g);
    World.prepare(restored);
    assert.equal(restored.contracts.active[0].startLevel,25);
    assert.equal(World.progress(restored,restored.contracts.active[0]),3);
    assert.equal(restored.contracts.completed[0],"first-savings");
    assert.equal(restored.lifeEvents.pending.id,"village-festival");
    assert.deepEqual(plain(restored.contracts),old.contracts);
});

test("no offline timestamps, catch-up coins, XP or aging were introduced", () => {
    assert.doesNotMatch(worldText,/lastPlayedAt|lastLogin|offlineEarnings|offlineProgress|offlineDays|Date\.now\(/);
    assert.doesNotMatch(mainText,/lastPlayedAt|offlineEarnings|offlineProgress|offlineDays/);
    assert.match(mainText,/setInterval\(update, 1000 \/ updateSpeed\)/);
    assert.ok(!worldText.includes("setInterval("));
});
