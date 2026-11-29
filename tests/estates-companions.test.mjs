import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const text = fs.readFileSync("js/estates-companions.js","utf8");
const main = fs.readFileSync("js/main.js","utf8");
const ui = fs.readFileSync("js/economy-ui.js","utf8");
const html = fs.readFileSync("index.html","utf8").replace(/\?v=[^"]+/g,"");
const migrationScript = fs.readFileSync("js/save-migrations.js","utf8");
const ctx={};
vm.runInNewContext(text,ctx);
const E=ctx.ProgressKnightEconomy;
const migrations={};
vm.runInNewContext(migrationScript,migrations);
const M=migrations.ProgressKnightSaveMigrations;
const plain=obj=>JSON.parse(JSON.stringify(obj));

function game(coins=1000000000) {
    const tasks={};
    for(const d of [...E.BUSINESSES,...E.COMPANIONS]) {
        tasks[d.unlock.job||d.unlock.skill]={level:100};
    }
    return {saveVersion:6,coins,days:5110,paused:false,taskData:tasks,
        businesses:E.blankBusinesses(),companions:E.blankCompanions()};
}
function getDef(id,kind) {
    return (kind==="companion"?E.COMPANIONS:E.BUSINESSES).find(x=>x.id===id);
}
function functionText(name) {
    const start=main.indexOf("function "+name+"(");
    assert.ok(start>=0,"Missing "+name);
    const begin=main.indexOf("{",start);
    let depth=0;
    for(let i=begin;i<main.length;i++){
        if(main[i]==="{")depth++;
        if(main[i]==="}")depth--;
        if(depth===0)return main.slice(start,i+1);
    }
    throw Error("Bad function "+name);
}

test("Both new feature tabs and economy scripts are loaded before the game",()=>{
    for(const id of ["businessesTab","companionsTab","businessCatalog","companionCatalog",
        "businessSummary","companionSummary","businessStatus","companionStatus"])
        assert.ok(html.includes('id="'+id+'"'),"Missing "+id);
    assert.ok(html.indexOf('src="js/estates-companions.js"')>=0);
    assert.ok(html.indexOf('src="js/estates-companions.js"') <
        html.indexOf('src="js/economy-ui.js"'));
    assert.ok(html.indexOf('src="js/economy-ui.js"') <
        html.indexOf('src="js/main.js"'));
    assert.ok(main.includes("mountEconomyPanels()"));
});

test("Businesses and companions have stable IDs and increasing investment tiers",()=>{
    assert.equal(E.BUSINESSES.length,5);
    assert.equal(E.COMPANIONS.length,6);
    assert.equal(new Set(E.BUSINESSES.map(x=>x.id)).size,5);
    assert.equal(new Set(E.COMPANIONS.map(x=>x.id)).size,6);
    assert.equal(E.MAX_BUSINESS_LEVEL,4);
    assert.equal(E.MAX_COMPANION_LEVEL,5);
    assert.ok(E.BUSINESSES.every(x=>x.cost>0 && x.revenue>x.upkeep));
    assert.ok(E.COMPANIONS.every(x=>x.cost>0 && x.wage>0 && x.bonus>0));
    for(let i=1;i<E.BUSINESSES.length;i++)assert.ok(E.BUSINESSES[i].cost>E.BUSINESSES[i-1].cost);
});

test("Insufficient funds, unknown IDs and locked careers cannot buy a business",()=>{
    const g=game(0);
    assert.equal(E.buyBusiness(g,"farm").ok,false);
    assert.equal(g.coins,0);
    g.coins=100000;
    g.taskData.Farmer.level=0;
    assert.equal(E.buyBusiness(g,"farm").ok,false);
    assert.equal(g.coins,100000);
    assert.equal(E.buyBusiness(g,"bogus").ok,false);
    assert.equal(g.coins,100000);
});

test("Business is bought once, starts operating and has one-time purchase cost",()=>{
    const g=game(100000);
    assert.equal(E.buyBusiness(g,"farm").ok,true);
    assert.equal(g.coins,75000);
    assert.deepEqual(plain(g.businesses.owned.farm),{level:1,active:true});
    assert.equal(E.buyBusiness(g,"farm").ok,false);
    assert.equal(g.coins,75000);
});

test("Business net uses upkeep and upgrades have expensive capped costs",()=>{
    const g=game();
    const farm=getDef("farm");
    assert.equal(E.businessDaily(farm,1).net,30);
    assert.equal(E.businessUpgradePrice(farm,1),37500);
    assert.ok(E.businessUpgradePrice(farm,2)>E.businessUpgradePrice(farm,1)*1.4);
    assert.equal(E.upgradeBusiness(g,"farm").ok,false);
    assert.equal(E.buyBusiness(g,"farm").ok,true);
    const money=g.coins;
    for(let i=1;i<E.MAX_BUSINESS_LEVEL;i++){
        assert.equal(E.upgradeBusiness(g,"farm").ok,true);
    }
    assert.equal(g.businesses.owned.farm.level,4);
    assert.ok(g.coins<money-100000);
    assert.equal(E.businessUpgradePrice(farm,4),null);
    assert.equal(E.upgradeBusiness(g,"farm").ok,false);
    assert.ok(E.businessDaily(farm,4).net>E.businessDaily(farm,1).net);
});

test("Business toggles turn income and maintenance off together",()=>{
    const g=game();
    E.buyBusiness(g,"farm");
    assert.equal(E.dailyRevenue(g),55);
    assert.equal(E.dailyExpenses(g),25);
    assert.equal(E.toggleBusiness(g,"farm").ok,true);
    assert.equal(E.dailyRevenue(g),0);
    assert.equal(E.dailyExpenses(g),0);
    assert.equal(E.toggleBusiness(g,"farm").ok,true);
    assert.equal(E.dailyRevenue(g),55);
    assert.equal(E.dailyExpenses(g),25);
});

test("Business earnings advance only during positive active in-game days",()=>{
    const g=game(100000);
    E.buyBusiness(g,"farm");
    const start=g.coins;
    assert.equal(E.advance(g,0),0);
    assert.equal(g.coins,start);
    g.paused=true;
    assert.equal(E.advance(g,180),0);
    assert.equal(g.coins,start);
    g.paused=false;
    const days=2.5;
    assert.equal(E.advance(g,days),55*days);
    assert.equal(g.coins,start+55*days);
    assert.equal(g.businesses.lifetimeRevenue,55*days);
    assert.equal(g.days,5110,"Economy must not change age itself");
});

test("Business revenue is separate from job money and pays upkeep exactly once",()=>{
    const income=functionText("getIncome");
    const job=functionText("increaseCoins");
    const update=functionText("update");
    const expenses=functionText("getExpense");
    assert.match(income,/ProgressKnightEconomy\.dailyRevenue\(gameData\)/);
    assert.match(job,/applySpeed\(gameData\.currentJob\.getIncome\(\)\)/);
    assert.match(update,/ProgressKnightEconomy\.advance\(gameData, advancedDays\)/);
    assert.match(update,/doCurrentTask\(gameData\.currentJob\)/);
    assert.doesNotMatch(update,/earnedFromJob|balanceBeforeJob/);
    assert.match(expenses,/ProgressKnightEconomy\.dailyExpenses\(gameData\)/);
    assert.equal((update.match(/ProgressKnightEconomy\.advance\(/g)||[]).length,1);
});

test("Companion recruitment costs money, requires unlock and cannot be repeated",()=>{
    const g=game(50000);
    g.taskData.Footman.level=0;
    assert.equal(E.hire(g,"squire").ok,false);
    g.taskData.Footman.level=10;
    assert.equal(E.hire(g,"squire").ok,true);
    assert.equal(g.coins,15000);
    assert.equal(E.hire(g,"squire").ok,false);
    assert.equal(E.hire(g,"invented").ok,false);
    assert.equal(g.companions.lifetimeHired,1);
});

test("Companion wages apply daily and switch off with leave",()=>{
    const g=game();
    E.hire(g,"scholar");
    const wages=getDef("scholar","companion").wage;
    assert.equal(E.dailyExpenses(g),wages);
    assert.equal(E.multiplier(g,"skillXp"),1.05);
    E.toggleCompanion(g,"scholar");
    assert.equal(E.dailyExpenses(g),0);
    assert.equal(E.multiplier(g,"skillXp"),1);
    E.toggleCompanion(g,"scholar");
    assert.equal(E.dailyExpenses(g),wages);
});

test("Paid training reaches a cap with increasing cost and no duplicate payment",()=>{
    const g=game();
    E.hire(g,"squire");
    const def=getDef("squire","companion");
    assert.ok(E.companionTrainingPrice(def,2)>E.companionTrainingPrice(def,1)*2);
    for(let i=1;i<E.MAX_COMPANION_LEVEL;i++)assert.equal(E.train(g,"squire").ok,true);
    assert.equal(g.companions.roster.squire.level,5);
    assert.equal(E.companionTrainingPrice(def,5),null);
    const after=g.coins;
    assert.equal(E.train(g,"squire").ok,false);
    assert.equal(g.coins,after);
});

test("Companion experience accrues only during active game days, not while on leave",()=>{
    const g=game();
    E.hire(g,"squire");
    const entry=g.companions.roster.squire;
    assert.equal(entry.experience,0);
    E.advance(g,199);
    assert.equal(entry.experience,199);
    assert.equal(E.multiplier(g,"jobXp"),1.04);
    E.advance(g,2);
    assert.equal(entry.experience,201);
    assert.ok(E.multiplier(g,"jobXp")>1.04);
    E.toggleCompanion(g,"squire");
    E.advance(g,500);
    assert.equal(entry.experience,201);
    assert.equal(E.multiplier(g,"jobXp"),1);
    E.toggleCompanion(g,"squire");
    g.paused=true;
    E.advance(g,300);
    assert.equal(entry.experience,201);
});

test("Wages and maintenance combine, but earn no passive income on reload",()=>{
    const g=game();
    E.buyBusiness(g,"farm");
    E.hire(g,"squire");
    assert.equal(E.dailyExpenses(g),40);
    const save=plain(g);
    E.prepare(save);
    assert.equal(save.coins,g.coins);
    assert.equal(save.businesses.lifetimeRevenue,0);
    assert.equal(save.companions.roster.squire.experience,0);
    assert.equal(E.dailyRevenue(save),55);
    assert.equal(E.dailyExpenses(save),40);
});

test("Bankruptcy pauses the whole economy without deleting investments or training",()=>{
    const g=game();
    E.buyBusiness(g,"farm");
    E.hire(g,"squire");
    E.train(g,"squire");
    E.suspendOnBankruptcy(g);
    assert.equal(g.businesses.owned.farm.level,1);
    assert.equal(g.companions.roster.squire.level,2);
    assert.equal(g.businesses.owned.farm.active,false);
    assert.equal(g.companions.roster.squire.active,false);
    assert.equal(E.dailyRevenue(g),0);
    assert.equal(E.dailyExpenses(g),0);
    assert.match(functionText("goBankrupt"),/ProgressKnightEconomy\.suspendOnBankruptcy\(gameData\)/);
});

test("Rebirth loses current businesses and companions but keeps lifetime counters",()=>{
    const g=game();
    E.buyBusiness(g,"farm");
    E.advance(g,100);
    E.hire(g,"squire");
    E.resetLife(g);
    assert.deepEqual(plain(g.businesses.owned),{});
    assert.deepEqual(plain(g.companions.roster),{});
    assert.equal(g.businesses.lifetimeRevenue,5500);
    assert.equal(g.companions.lifetimeHired,1);
    assert.match(functionText("rebirthReset"),/ProgressKnightEconomy\.resetLife\(gameData\)/);
});

test("Normalization removes invalid/unknown assets but preserves valid paid ranks",()=>{
    const b=E.normalizeBusinesses({owned:{
        farm:{level:2,active:true},
        bogus:{level:4,active:true},
        mine:{level:99,active:true},
    },lifetimeRevenue:123456});
    assert.deepEqual(plain(b),{owned:{farm:{level:2,active:true}},lifetimeRevenue:123456});
    const c=E.normalizeCompanions({roster:{
        scholar:{level:3,active:true,experience:555},
        mercenary:{level:-1,active:true},
        impostor:{level:5,active:true},
    },lifetimeHired:8});
    assert.deepEqual(plain(c),{
        roster:{scholar:{level:3,active:true,experience:555}},lifetimeHired:8});
});

test("The original housing Shop remains distinct from the new properties and businesses",()=>{
    assert.match(html, /id="itemTable"/);
    assert.match(html, /id="shop"/);
    assert.match(html, /id="businessesTab"/);
    assert.match(main,/gameData\.currentProperty\.getExpense\(\)/);
    assert.match(main,/for \(misc of gameData\.currentMisc\)/);
    assert.match(main,/ProgressKnightEconomy\.dailyExpenses\(gameData\)/);
});

test("All new screens use the original platinum/gold/silver/copper formatter",()=>{
    assert.match(ui,/formatCurrency\(def\.cost\)/);
    assert.match(ui,/formatCurrency\(def\.wage\)/);
    assert.match(ui,/formatCurrency\(cost\)/);
    assert.match(ui,/formatCurrency\(revenue\)/);
    assert.match(ui,/formatCurrency\(operating\)/);
    assert.match(ui,/formatCurrency\(payroll\)/);
    assert.match(main,/var tiers = \["p", "g", "s"\]/);
    assert.match(main,/const GAME_SAVE_KEY = "gameDataSave"/);
});

test("New features introduce no wall-clock catch-up, age advance or offline earnings",()=>{
    for(const script of [text,ui]) {
        assert.doesNotMatch(script,/Date\.now|lastPlayedAt|offlineEarnings|offlineProgress|setInterval\(/);
    }
    assert.match(main,/setInterval\(update, 1000 \/ updateSpeed\)/);
    assert.doesNotMatch(functionText("update").replace(/\/\/[^\n]*/g, ""),/Date\.now\s*\(/);
    assert.match(functionText("update"),/if \(advancedDays > 0 && gameData\.days < getLifespan\(\)\)/);
    const g=game();
    const age=g.days;
    E.advance(g,1);
    assert.equal(g.days,age);
});

test("Save v4 migrates to v6 with empty assets; v6 round-trips owned data",()=>{
    const defaults={
        saveVersion:6,coins:12,days:5110,
        taskData:{Beggar:{name:"Beggar",baseData:{name:"Beggar",income:5},id:"row Beggar",
            level:0,maxLevel:0,xp:0,xpMultipliers:[],incomeMultipliers:[]}},
        itemData:{Homeless:{name:"Homeless",id:"row Homeless",baseData:{name:"Homeless"}}},
        requirements:{Beggar:{type:"task",completed:false,elements:[],requirements:[]}},
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
        currentProperty:{name:"Homeless"},currentMisc:[],
        businesses:E.blankBusinesses(),companions:E.blankCompanions()
    };
    const old=plain(defaults);
    old.saveVersion=4;old.coins=123456;
    delete old.businesses;delete old.companions;
    const migrated=M.migrateSave(old,defaults);
    assert.equal(migrated.upgraded,true);
    assert.equal(migrated.data.saveVersion,6);
    assert.equal(migrated.data.coins,123456);
    assert.deepEqual(plain(migrated.data.businesses),plain(E.blankBusinesses()));
    assert.deepEqual(plain(migrated.data.companions),plain(E.blankCompanions()));
    const next=plain(defaults);
    next.businesses.owned.farm={level:3,active:false};
    next.companions.roster.scholar={level:2,active:true,experience:777};
    const result=M.migrateSave(next,defaults);
    assert.equal(result.upgraded,false);
    assert.equal(result.data.businesses.owned.farm.level,3);
    assert.equal(result.data.companions.roster.scholar.experience,777);
    assert.throws(()=>M.migrateSave({...next,saveVersion:7},defaults),/newer version/i);
});
