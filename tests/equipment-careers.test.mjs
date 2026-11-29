import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const gearSource = fs.readFileSync("js/equipment.js", "utf8");
const gameSource = fs.readFileSync("js/main.js", "utf8");
const migrationSource = fs.readFileSync("js/save-migrations.js", "utf8");
const html = fs.readFileSync("index.html", "utf8").replace(/\?v=[^"]+/g,"");
const globals = {};
vm.runInNewContext(gearSource, globals);
const Gear = globals.ProgressKnightEquipment;
const migrations = {};
vm.runInNewContext(migrationSource, migrations);
const Saves = migrations.ProgressKnightSaveMigrations;
const plain = value => JSON.parse(JSON.stringify(value));

function startGame(coins = 100000000) {
    const tasks = {
        Strength: { level: 1000 }, Concentration: { level: 1000 },
        Meditation: { level: 1000 }, "Mana control": { level: 2000 },
        Miner: { level: 100 }, Merchant: { level: 100 },
        Knight: { level: 100 }, Footman: { level: 100 },
        "Holy knight": { level: 100 }, "Master Craftsman": { level: 100 },
    };
    return { coins, taskData:tasks, equipment:Gear.blankState() };
}

function getFunction(name) {
    const start = gameSource.indexOf("function " + name + "(");
    assert.notEqual(start, -1, name + " does not exist");
    const open = gameSource.indexOf("{", start);
    let depth = 0;
    for (let i = open; i < gameSource.length; i++) {
        if (gameSource[i] === "{") depth++;
        if (gameSource[i] === "}") depth--;
        if (depth === 0) return gameSource.slice(start, i + 1);
    }
    throw new Error("Unclosed " + name);
}

test("Equipment is a separate script loaded before main, with its own tab and controls", () => {
    assert.ok(html.includes('id="equipmentTab"'));
    assert.ok(html.includes('id="equipmentCatalog"'));
    assert.ok(html.includes('id="equipmentSlots"'));
    assert.ok(html.includes('id="equipmentStatus"'));
    assert.ok(html.indexOf('src="js/equipment.js"') < html.indexOf('src="js/main.js"'));
    assert.ok(html.indexOf('src="js/equipment.js"') > html.indexOf('src="js/save-migrations.js"'));
    assert.match(gameSource, /function renderEquipment\(/);
    assert.match(gameSource, /function transactEquipment\(/);
});

test("Equipment has four slots and three tiers with stable unique IDs", () => {
    assert.deepEqual(plain(Gear.SLOTS), ["weapon", "armour", "tool", "accessory"]);
    assert.equal(Gear.CATALOG.length, 12);
    assert.equal(new Set(Gear.CATALOG.map(x => x.id)).size, 12);
    for (const slot of Gear.SLOTS) {
        assert.equal(Gear.CATALOG.filter(x => x.slot === slot).length, 3);
    }
    for (const item of Gear.CATALOG) {
        assert.ok(item.cost > 0 && Number.isInteger(item.cost));
        assert.ok(item.tier >= 1 && item.tier <= 3);
        assert.ok(item.bonus > 0 && item.bonus <= .2);
        assert.ok(item.unlock && item.unlock.level > 0);
    }
});

test("Unlocked equipment costs coins exactly once and never affects daily expenses", () => {
    const game = startGame(10000);
    const bought = Gear.buy(game, "forged-blade");
    assert.equal(bought.ok, true);
    assert.equal(game.coins, 7500);
    assert.equal(game.equipment.owned["forged-blade"], 0);
    assert.equal(game.equipment.equipped.weapon, "forged-blade");
    assert.equal(Gear.buy(game, "forged-blade").ok, false);
    assert.equal(game.coins, 7500);
    // This system does not edit the original currentProperty or currentMisc fields.
    assert.equal(game.currentProperty, undefined);
    assert.equal(game.currentMisc, undefined);
});

test("Insufficient coins, locked requirements and unknown items never deduct funds", () => {
    const game = startGame(2000);
    assert.equal(Gear.buy(game, "forged-blade").ok, false);
    assert.equal(game.coins, 2000);
    game.coins = 20000000;
    game.taskData["Holy knight"].level = 0;
    assert.equal(Gear.buy(game, "runebound-edge").ok, false);
    assert.equal(game.coins, 20000000);
    assert.equal(Gear.buy(game, "__invalid__").ok, false);
    assert.equal(game.coins, 20000000);
});

test("Upgrades are expensive, capped at +5 and cannot be bought before ownership", () => {
    const game = startGame();
    const item = Gear.CATALOG.find(x => x.id === "forged-blade");
    assert.equal(Gear.upgrade(game, item.id).ok, false);
    assert.equal(Gear.buy(game, item.id).ok, true);
    const moneyAfterPurchase = game.coins;
    assert.equal(Gear.upgradeCost(item, 0), 4000);
    assert.equal(Gear.upgradeCost(item, 1), 8000);
    assert.equal(Gear.upgradeCost(item, 4), 64000);
    for (let i=0;i<Gear.MAX_UPGRADE;i++) assert.equal(Gear.upgrade(game,item.id).ok,true);
    assert.equal(game.equipment.owned[item.id], Gear.MAX_UPGRADE);
    assert.equal(Gear.upgradeCost(item, Gear.MAX_UPGRADE), null);
    assert.equal(Gear.upgrade(game,item.id).ok,false);
    assert.ok(game.coins < moneyAfterPurchase - 100000);
});

test("Equipment slots can be swapped and unequipped without losing ownership", () => {
    const game = startGame();
    assert.equal(Gear.buy(game,"forged-blade").ok,true);
    assert.equal(Gear.buy(game,"royal-greatsword").ok,true);
    assert.equal(game.equipment.equipped.weapon,"forged-blade");
    assert.equal(Gear.equip(game,"royal-greatsword").ok,true);
    assert.equal(game.equipment.equipped.weapon,"royal-greatsword");
    assert.equal(Gear.unequip(game,"weapon").ok,true);
    assert.equal(game.equipment.equipped.weapon,null);
    assert.equal(Gear.equip(game,"forged-blade").ok,true);
    assert.equal(game.equipment.owned["royal-greatsword"],0);
    assert.equal(Gear.unequip(game,"invented-slot").ok,false);
});

test("Bonuses apply only for equipped owned gear, with modest scaling", () => {
    const game = startGame();
    assert.equal(Gear.multiplier(game, "militaryXp"), 1);
    Gear.buy(game,"forged-blade");
    assert.equal(Gear.multiplier(game,"militaryXp"), 1.05);
    assert.equal(Gear.multiplier(game,"skillXp"), 1);
    Gear.upgrade(game,"forged-blade");
    assert.equal(Gear.multiplier(game,"militaryXp"), 1.07);
    Gear.unequip(game,"weapon");
    assert.equal(Gear.multiplier(game,"militaryXp"), 1);
    assert.equal(Gear.multiplier(game,"jobXp"), 1);
});

test("Equipment data from a save is normalized and cannot create free or invalid gear", () => {
    const bad = {
        owned: { "forged-blade": 4, "unknown-gear": 5, "royal-greatsword": -1,
            "copper-charm": 99, "leather-vest": "3" },
        equipped: { weapon: "unknown-gear", armour: "forged-blade",
            accessory: "copper-charm", tool: "not-owned" }
    };
    const clean = Gear.normalize(bad);
    assert.deepEqual(plain(clean), {owned:{"forged-blade":4},
        equipped:{weapon:null,armour:null,tool:null,accessory:null}});
    assert.equal(Gear.multiplier({equipment:bad},"militaryXp"),1);
});

test("Fully valid owned equipment and equipped choice survive save normalization", () => {
    const game = startGame();
    Gear.buy(game,"forged-blade");
    Gear.upgrade(game,"forged-blade");
    Gear.buy(game,"sages-ring");
    const before = plain(game.equipment);
    const after = Gear.normalize(JSON.parse(JSON.stringify(game.equipment)));
    assert.deepEqual(plain(after),before);
});

test("Original career names and progression are retained in their original order", () => {
    const definitions = gameSource.slice(gameSource.indexOf("const jobBaseData = {"),
        gameSource.indexOf("const skillBaseData = {"));
    for (const name of ["Beggar","Farmer","Fisherman","Miner","Blacksmith","Merchant",
        "Squire","Footman","Veteran footman","Knight","Veteran knight","Elite knight",
        "Holy knight","Legendary knight","Student","Apprentice mage","Mage",
        "Wizard","Master wizard","Chairman"]) {
        assert.ok(definitions.includes('"' + name + '":'), name + " was removed");
    }
    assert.match(gameSource, /"Common work": \["Beggar", "Farmer", "Fisherman", "Miner", "Blacksmith", "Merchant"\]/);
});

test("All twelve new jobs have a separate career category and gated requirements", () => {
    const branches = {
        "Guild Professions": ["Carpenter","Master Craftsman","Alchemist","Guild Merchant"],
        "Royal Vanguard": ["Royal Guard","Commander","Champion","Dragon Hunter"],
        "High Arcana": ["Enchanter","Sorcerer","Archmage","Grand Magister"]
    };
    for (const [category,names] of Object.entries(branches)) {
        assert.ok(gameSource.includes('"' + category + '": ['), "missing "+category);
        for (const name of names) {
            assert.ok(gameSource.includes('"' + name + '": {name: "'+name+'"'), "job base: "+name);
            assert.ok(gameSource.includes('"' + name + '": new TaskRequirement([getTaskElement("'+name+'")]'),
                "missing gated requirement: "+name);
        }
    }
});

test("New jobs inherit existing military, magic and standard XP multipliers", () => {
    assert.match(gameSource, /jobCategories\["Royal Vanguard"\]\.includes\(task\.name\)/);
    assert.match(gameSource, /jobCategories\["High Arcana"\]\.includes\(task\.name\)/);
    assert.match(gameSource, /jobCategories\["Guild Professions"\]\.includes\(task\.name\)/);
    assert.match(gameSource, /getBindedTaskEffect\("Productivity"\)/);
    assert.match(gameSource, /getBindedTaskEffect\("Mana control"\)/);
    assert.match(gameSource, /ProgressKnightEquipment\.multiplier\(gameData, "jobXp"\)/);
});

test("Rebirth resets purchased gear but retains original rebirth rules and achievements", () => {
    const text = getFunction("rebirthReset");
    assert.match(text, /gameData\.equipment = ProgressKnightEquipment\.blankState\(\)/);
    assert.match(text, /gameData\.days = 365 \* 14/);
    assert.match(text, /gameData\.currentJob = gameData\.taskData\["Beggar"\]/);
    assert.doesNotMatch(text, /gameData\.achievements\s*=/);
    assert.doesNotMatch(text, /gameData\.studyPlanner\s*=/);
});

test("Older-version saves receive equipment defaults and new jobs without resetting levels", () => {
    const defaults = {
        coins:0, days:14*365, saveVersion:6, evil:0,
        taskData: {
            Beggar:{name:"Beggar",baseData:{name:"Beggar",income:5},
                level:0,maxLevel:0,xp:0,id:"row Beggar",xpMultipliers:[],incomeMultipliers:[]},
            "Carpenter":{name:"Carpenter",baseData:{name:"Carpenter",income:125},
                level:0,maxLevel:0,xp:0,id:"row Carpenter",xpMultipliers:[],incomeMultipliers:[]},
        },
        itemData:{ Homeless:{name:"Homeless",baseData:{name:"Homeless"},expenseMultipliers:[]} },
        requirements:{
            Beggar:{type:"task",completed:true,elements:[],requirements:[]},
            Carpenter:{type:"task",completed:false,elements:[],requirements:[{task:"Beggar",requirement:10}]},
        },
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
        currentProperty:{name:"Homeless"},currentMisc:[],
        equipment:Gear.blankState(),
    };
    for (const version of [0,1,2]) {
        const old = JSON.parse(JSON.stringify(defaults));
        old.saveVersion = version;
        old.coins = 123456;
        old.taskData.Beggar.level = 25;
        delete old.taskData.Carpenter;
        delete old.equipment;
        const m = Saves.migrateSave(old,defaults);
        assert.equal(m.upgraded,true);
        assert.equal(m.data.saveVersion,6);
        assert.equal(m.data.coins,123456);
        assert.equal(m.data.taskData.Beggar.level,25);
        assert.equal(m.data.taskData.Carpenter.level,0);
        assert.deepEqual(plain(m.data.equipment),plain(Gear.blankState()));
    }
});

test("Save v6 keeps owned equipment, and no future saves are silently downgraded", () => {
    const equipment = {owned:{"forged-blade":2},equipped:{weapon:"forged-blade"}};
    const defaults = {
        coins:2,days:5110,taskData:{Beggar:{name:"Beggar",level:0,maxLevel:0,xp:0,
            id:"row Beggar",baseData:{name:"Beggar",income:5},xpMultipliers:[],incomeMultipliers:[]}},
        itemData:{Homeless:{name:"Homeless",baseData:{name:"Homeless"}}},
        requirements:{Beggar:{type:"task",completed:false,elements:[],requirements:[]}},
        currentJob:{name:"Beggar"},currentSkill:{name:"Concentration"},
        currentProperty:{name:"Homeless"},currentMisc:[],equipment:Gear.blankState()
    };
    const saved={...defaults,saveVersion:6,equipment};
    const result=Saves.migrateSave(JSON.parse(JSON.stringify(saved)),defaults);
    assert.equal(result.upgraded,false);
    assert.equal(result.data.equipment.owned["forged-blade"],2);
    assert.equal(result.data.equipment.equipped.weapon,"forged-blade");
    assert.throws(()=>Saves.migrateSave({...saved,saveVersion:7},defaults),/newer version/i);
});

test("No offline earnings, age jumps or catch-up are added", () => {
    for (const script of [gearSource,gameSource,migrationSource]) {
        assert.doesNotMatch(script,/lastPlayedAt|offlineEarnings|offlineDays|offlineProgress/);
    }
    assert.ok(gameSource.includes("setInterval(update, 1000 / updateSpeed)"));
    assert.equal(typeof Gear.upgrade, "function");
});
