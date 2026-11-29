import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const script = fs.readFileSync("js/save-migrations.js", "utf8");
const gameScript = fs.readFileSync("js/main.js", "utf8");
const html = fs.readFileSync("index.html", "utf8").replace(/\?v=[^"]+/g,"");

const globals = {};
vm.runInNewContext(script, globals);
const saves = globals.ProgressKnightSaveMigrations;

function makeDefaults() {
    const task = (name, income) => ({
        name, id: "row " + name, baseData: Object.assign({ name }, income === undefined ? {} : { income }),
        level: 0, maxLevel: 0, xp: 0, xpMultipliers: [], ...(income === undefined ? {} : { incomeMultipliers: [] }),
    });
    const item = name => ({ name, id: "row " + name, baseData: { name }, expenseMultipliers: [] });
    const requirement = (type, elements) => ({ type, completed: false, elements, requirements: [{ task: "Beggar", requirement: 10 }] });
    return {
        saveVersion: 6,
        coins: 0, days: 14 * 365, evil: 0, paused: false,
        rebirthOneCount: 0, rebirthTwoCount: 0,
        automation: { shop: { purchased: false, enabled: false }, career: { purchased: false, enabled: false } },
        taskData: {
            Beggar: task("Beggar", 5),
            Farmer: task("Farmer", 9),
            Concentration: task("Concentration"),
            Strength: task("Strength"),
        },
        itemData: { Homeless: item("Homeless"), Book: item("Book") },
        requirements: {
            Beggar: requirement("task", [{ nodeId: "current-rule-element" }]),
            Farmer: requirement("task", [{ nodeId: "current-farmer-element" }]),
        },
        currentJob: { name: "Beggar" },
        currentSkill: { name: "Concentration" },
        currentProperty: { name: "Homeless" },
        currentMisc: [],
    };
}

function legacySave() {
    const save = structuredClone(makeDefaults());
    delete save.saveVersion;
    save.coins = 9854321;
    save.days = 365 * 122;
    save.evil = 95.3;
    save.rebirthOneCount = 12;
    save.rebirthTwoCount = 2;
    save.taskData.Beggar = {
        name: "Beggar", level: 255, maxLevel: 300, xp: 5412,
        baseData: { name: "Beggar", income: 5 },
        xpMultipliers: [null],
    };
    save.taskData.Farmer.level = 44;
    save.currentJob = { name: "Farmer" };
    save.requirements.Beggar = { type: "task", completed: true, elements: [{ obsolete: true }], requirements: [{ task: "Beggar", requirement: 1 }] };
    save.automation.shop = { purchased: true, enabled: true };
    save.automation.career = { purchased: true, enabled: false };
    save.currentMisc = [{ name: "Book" }];
    save.quests = { unfinished: ["future-extension"] };
    return save;
}

function extractFunction(name) {
    const start = gameScript.indexOf("function " + name + "(");
    assert.notEqual(start, -1, "function not found: " + name);
    const open = gameScript.indexOf("{", start);
    let depth = 0;
    for (let i = open; i < gameScript.length; i++) {
        if (gameScript[i] === "{") depth++;
        if (gameScript[i] === "}") depth--;
        if (depth === 0) return gameScript.slice(start, i + 1);
    }
    throw new Error("Unterminated function " + name);
}

function fn(name, ctx) {
    vm.runInNewContext(extractFunction(name), ctx);
    return ctx[name];
}

test("migrator is included before the game code in HTML", () => {
    const migrationIndex = html.indexOf('src="js/save-migrations.js"');
    assert.ok(migrationIndex > -1);
    assert.ok(migrationIndex < html.indexOf('src="js/main.js"'));
    assert.equal(saves.CURRENT_VERSION, 6);
    assert.match(gameScript, /saveVersion:\s*6/);
});

test("migrates advanced legacy saves without losing levels, wealth, rebirths or automation", () => {
    const old = legacySave();
    const before = JSON.stringify(old);
    const defaults = makeDefaults();
    const out = saves.migrateSave(old, defaults);
    assert.equal(out.fromVersion, 0);
    assert.equal(out.upgraded, true);
    const d = out.data;
    assert.equal(d.saveVersion, 6);
    for (const name of ["coins", "days", "evil", "rebirthOneCount", "rebirthTwoCount"]) {
        assert.equal(d[name], old[name]);
    }
    assert.equal(d.taskData.Beggar.level, 255);
    assert.equal(d.taskData.Beggar.maxLevel, 300);
    assert.equal(d.taskData.Beggar.xp, 5412);
    assert.equal(d.taskData.Farmer.level, 44);
    assert.equal(d.currentJob.name, "Farmer");
    assert.equal(d.currentMisc[0].name, "Book");
    assert.equal(d.automation.shop.purchased, true);
    assert.equal(d.automation.shop.enabled, true);
    assert.equal(d.automation.career.purchased, true);
    assert.equal(d.requirements.Beggar.completed, true);
    assert.equal(d.requirements.Beggar.elements[0].nodeId, "current-rule-element");
    assert.equal(d.requirements.Beggar.requirements[0].requirement, 10);
    assert.deepEqual(JSON.parse(JSON.stringify(d.quests)), old.quests);
    assert.equal(JSON.stringify(old), before, "legacy save must never be mutated");
    assert.equal(defaults.taskData.Beggar.level, 0, "default template must not be mutated");
});

test("missing new tasks, items and requirements are initialized from the current game", () => {
    const old = legacySave();
    delete old.taskData.Strength;
    delete old.itemData.Book;
    delete old.requirements.Farmer;
    const d = saves.migrateSave(old, makeDefaults()).data;
    assert.equal(d.taskData.Strength.level, 0);
    assert.equal(d.itemData.Book.name, "Book");
    assert.equal(d.requirements.Farmer.type, "task");
    assert.equal(d.requirements.Farmer.completed, false);
});

test("version 1 saves migrate to v6 and keep existing progress", () => {
    const existing = legacySave();
    existing.saveVersion = 1;
    const m = saves.migrateSave(existing, makeDefaults());
    assert.equal(m.fromVersion, 1);
    assert.equal(m.upgraded, true);
    assert.equal(m.data.saveVersion, 6);
    assert.equal(m.data.taskData.Beggar.maxLevel, 300);
    assert.equal(m.data.coins, 9854321);
});

test("version 2 saves upgrade to v6 without losing older progress", () => {
    const existing = legacySave();
    existing.saveVersion = 2;
    const m = saves.migrateSave(existing, makeDefaults());
    assert.equal(m.fromVersion, 2);
    assert.equal(m.upgraded, true);
    assert.equal(m.data.saveVersion, 6);
    assert.equal(m.data.taskData.Beggar.maxLevel, 300);
    assert.equal(m.data.coins, 9854321);
    assert.deepEqual(JSON.parse(JSON.stringify(m.data.equipment)),
        { owned:{}, equipped:{ weapon:null, armour:null, tool:null, accessory:null } });
});

test("version 3 saves upgrade to v6 without losing progress", () => {
    const existing = legacySave();
    existing.saveVersion = 3;
    const m = saves.migrateSave(existing, makeDefaults());
    assert.equal(m.upgraded, true);
    assert.equal(m.fromVersion, 3);
    assert.equal(m.data.saveVersion, 6);
    assert.equal(m.data.taskData.Beggar.maxLevel, 300);
    assert.equal(m.data.coins, 9854321);
    assert.deepEqual(JSON.parse(JSON.stringify(m.data.contracts)),
        {active:[],completed:[],lifetimeCompleted:0});
    assert.equal(m.data.lifeEvents.nextAtDay, existing.days+270);
});

test("version 4 saves upgrade to v6 with business and companion defaults", () => {
    const existing=legacySave();
    existing.saveVersion=4;
    const m=saves.migrateSave(existing,makeDefaults());
    assert.equal(m.upgraded,true);
    assert.equal(m.fromVersion,4);
    assert.equal(m.data.saveVersion,6);
    assert.equal(m.data.coins,9854321);
    assert.equal(m.data.taskData.Beggar.maxLevel,300);
    assert.deepEqual(JSON.parse(JSON.stringify(m.data.businesses)),
        {owned:{},lifetimeRevenue:0});
    assert.deepEqual(JSON.parse(JSON.stringify(m.data.companions)),
        {roster:{},lifetimeHired:0});
});

test("version 5 saves upgrade safely to v6 while preserving progress", () => {
    const existing=legacySave();
    existing.saveVersion=5;
    const m=saves.migrateSave(existing,makeDefaults());
    assert.equal(m.upgraded,true);
    assert.equal(m.fromVersion,5);
    assert.equal(m.data.saveVersion,6);
    assert.equal(m.data.coins,9854321);
    assert.equal(m.data.taskData.Beggar.maxLevel,300);
    assert.equal(m.data.rebirthTalents,null,"Existing rebirths are credited on prepare");
});

test("version 6 saves do not repeat the migration", () => {
    const existing=legacySave();
    existing.saveVersion=6;
    const m=saves.migrateSave(existing,makeDefaults());
    assert.equal(m.upgraded,false);
    assert.equal(m.fromVersion,6);
    assert.equal(m.data.coins,9854321);
    assert.equal(m.data.taskData.Beggar.maxLevel,300);
});

test("unknown future versions are rejected rather than silently destroyed", () => {
    const newer = legacySave();
    newer.saveVersion = 7;
    assert.throws(() => saves.migrateSave(newer, makeDefaults()), /newer version/i);
    assert.throws(() => saves.getSaveVersion({ saveVersion: -1 }), /Unrecognized/);
    assert.throws(() => saves.getSaveVersion({ saveVersion: "1" }), /Unrecognized/);
    assert.throws(() => saves.getSaveVersion({ saveVersion: 1.5 }), /Unrecognized/);
    assert.throws(() => saves.migrateSave({ taskData: {} }, makeDefaults()), /incomplete/i);
});

test("missing or malformed player data cannot be converted into a valid save", () => {
    const old = legacySave();
    old.coins = Infinity;
    assert.throws(() => saves.migrateSave(old, makeDefaults()), /damaged/i);
    old.coins = 1;
    old.currentMisc = "invalid";
    assert.throws(() => saves.migrateSave(old, makeDefaults()), /damaged/i);
});

test("first load saves untouched legacy backup before replacing in-memory data", () => {
    const old = legacySave();
    const originalText = JSON.stringify(old);
    const store = new Map([["gameDataSave", originalText]]);
    const log = [];
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        saveWriteBlocked: false,
        gameData: makeDefaults(),
        localStorage: {
            getItem: key => store.get(key) ?? null,
            setItem: (key, value) => { log.push(key); store.set(key, value); },
        },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {},
        setSaveStatus: () => {},
        console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(store.get("gameDataSave"), originalText, "migration must not write to save slot during load");
    assert.equal(store.get("pk-save-backup-v0"), originalText);
    assert.deepEqual(log, ["pk-save-backup-v0"]);
    assert.equal(ctx.gameData.saveVersion, 6);
    assert.equal(ctx.gameData.taskData.Beggar.level, 255);
    assert.equal(ctx.saveWriteBlocked, false);
});

test("existing pre-upgrade recovery backup is never overwritten", () => {
    const old = JSON.stringify(legacySave());
    const store = new Map([["gameDataSave", old], ["pk-save-backup-v0", "first generation recovery"]]);
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave", LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        saveWriteBlocked: false, gameData: makeDefaults(),
        localStorage: { getItem: k => store.get(k) ?? null, setItem: () => { throw Error("backup was overwritten") } },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(store.get("pk-save-backup-v0"), "first generation recovery");
    assert.equal(ctx.saveWriteBlocked, false);
});

test("backup write failure stops autosaving and preserves original save", () => {
    const original = JSON.stringify(legacySave());
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave", LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        saveWriteBlocked: false, gameData: makeDefaults(),
        localStorage: { getItem: k => k === "gameDataSave" ? original : null, setItem: () => { throw Error("Quota exceeded") } },
        isValidSaveData: () => true, ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(ctx.saveWriteBlocked, true);
    assert.equal(ctx.gameData.taskData.Beggar.level, 0);
});

test("save created by a newer version blocks write and retains bytes unchanged", () => {
    const future = legacySave();
    future.saveVersion = 42;
    const original = JSON.stringify(future);
    let saved = 0;
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave", LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        saveWriteBlocked: false, gameData: makeDefaults(),
        localStorage: { getItem: key => key === "gameDataSave" ? original : null, setItem: () => { saved++ } },
        isValidSaveData: () => true, ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(ctx.saveWriteBlocked, true);
    fn("saveGameData", ctx)();
    assert.equal(saved, 0);
});

test("unsupported future-version import is rejected before overwriting game storage", () => {
    const future = legacySave();
    future.saveVersion = 77;
    let called = 0, message = "";
    const ctx = {
        isValidSaveData: () => true, ProgressKnightSaveMigrations: saves,
        window: { confirm: () => { called++; return true; } },
        setSaveStatus: value => { message = value },
        localStorage: { setItem: () => { throw Error("Must not save") } },
    };
    assert.equal(fn("restoreSaveData", ctx)(future), false);
    assert.equal(called, 0);
    assert.match(message, /newer version/i);
});

test("no offline catch-up or real-time aging is introduced", () => {
    assert.doesNotMatch(script, /lastPlayedAt|offlineEarnings|offlineProgress|offlineDays/);
    assert.doesNotMatch(gameScript, /lastPlayedAt|offlineEarnings|offlineProgress|offlineDays/);
});


test("corrupt task or item records block migration instead of resetting earned progress", () => {
    const brokenTask = legacySave();
    brokenTask.taskData.Beggar = { name: "Beggar", level: "invalid", maxLevel: 300, xp: 50 };
    assert.throws(() => saves.migrateSave(brokenTask, makeDefaults()), /Damaged saved task/i);

    const brokenItem = legacySave();
    brokenItem.itemData.Book = { name: "Unknown item" };
    assert.throws(() => saves.migrateSave(brokenItem, makeDefaults()), /Damaged saved item/i);
});

test("missing optional legacy level fields use a zero default without touching valid fields", () => {
    const old = legacySave();
    delete old.taskData.Beggar.maxLevel;
    const result = saves.migrateSave(old, makeDefaults()).data;
    assert.equal(result.taskData.Beggar.level, 255);
    assert.equal(result.taskData.Beggar.xp, 5412);
    assert.equal(result.taskData.Beggar.maxLevel, 0);
});


test("upgrading a v1 save stores a separate write-once v1 backup without replacing original v0 backup", () => {
    const old = legacySave();
    old.saveVersion = 1;
    const raw = JSON.stringify(old);
    const saved = new Map([
        ["gameDataSave", raw],
        ["pk-save-backup-v0", "earliest original save"],
    ]);
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY: "pk-save-backup-v1",
        saveWriteBlocked: false,
        gameData: makeDefaults(),
        localStorage: {
            getItem: key => saved.get(key) ?? null,
            setItem: (key, value) => { saved.set(key, value); },
        },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {},
        setSaveStatus: () => {},
        console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(saved.get("pk-save-backup-v0"), "earliest original save");
    assert.equal(saved.get("pk-save-backup-v1"), raw);
    assert.equal(saved.get("gameDataSave"), raw, "Migration must not overwrite save until the next autosave");
    assert.equal(ctx.gameData.saveVersion, 6);
    assert.equal(ctx.gameData.taskData.Beggar.maxLevel, 300);
});

test("version 6 saves do not produce unnecessary recovery snapshots", () => {
    const old = legacySave();
    old.saveVersion = 6;
    const raw = JSON.stringify(old);
    let writes = 0;
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY: "pk-save-backup-v1",
        saveWriteBlocked: false,
        gameData: makeDefaults(),
        localStorage: {
            getItem: key => key === "gameDataSave" ? raw : null,
            setItem: () => { writes++ },
        },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {},
        setSaveStatus: () => {},
        console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(writes, 0);
    assert.equal(ctx.saveWriteBlocked, false);
    assert.equal(ctx.gameData.saveVersion, 6);
});


test("version 2 saves get an independent write-once backup before migration to v4", () => {
    const old = legacySave();
    old.saveVersion = 2;
    const raw = JSON.stringify(old);
    const stored = new Map([["gameDataSave", raw], ["pk-save-backup-v1", "earlier backup"]]);
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY: "pk-save-backup-v1",
        V2_SAVE_BACKUP_KEY: "pk-save-backup-v2",
        saveWriteBlocked: false,
        gameData: makeDefaults(),
        localStorage: {
            getItem: key => stored.get(key) ?? null,
            setItem: (key, value) => stored.set(key, value),
        },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(stored.get("pk-save-backup-v2"), raw);
    assert.equal(stored.get("pk-save-backup-v1"), "earlier backup");
    assert.equal(stored.get("gameDataSave"), raw);
    assert.equal(ctx.gameData.saveVersion, 6);
    assert.equal(ctx.gameData.taskData.Beggar.level, 255);
});


test("version 3 to v6 stores an independent, write-once snapshot before any autosave", () => {
    const old = legacySave();
    old.saveVersion = 3;
    old.coins = 777777;
    const raw = JSON.stringify(old);
    const memory = new Map([["gameDataSave", raw], ["pk-save-backup-v2", "previous v2 snapshot"]]);
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY: "pk-save-backup-v1",
        V2_SAVE_BACKUP_KEY: "pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY: "pk-save-backup-v3",
        saveWriteBlocked: false,
        gameData: makeDefaults(),
        localStorage: {
            getItem: key => memory.get(key) ?? null,
            setItem: (key, value) => memory.set(key, value),
        },
        isValidSaveData: () => true,
        ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(memory.get("gameDataSave"), raw, "Original save untouched until autosave");
    assert.equal(memory.get("pk-save-backup-v3"), raw);
    assert.equal(memory.get("pk-save-backup-v2"), "previous v2 snapshot");
    assert.equal(ctx.gameData.saveVersion, 6);
    assert.equal(ctx.gameData.coins, 777777);
    assert.equal(ctx.gameData.taskData.Beggar.level, 255);
    assert.equal(ctx.saveWriteBlocked, false);
});

test("preexisting v3 recovery copy is never overwritten by a later v6 migration", () => {
    const old = legacySave();
    old.saveVersion = 3;
    const raw = JSON.stringify(old);
    let writes = 0;
    const memory = new Map([
        ["gameDataSave", raw],["pk-save-backup-v3", "earliest copy"],
    ]);
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave", LEGACY_SAVE_BACKUP_KEY: "pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY: "pk-save-backup-v1", V2_SAVE_BACKUP_KEY: "pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY: "pk-save-backup-v3",
        saveWriteBlocked: false, gameData: makeDefaults(),
        localStorage: {
            getItem: key => memory.get(key) ?? null,
            setItem: () => { writes++ },
        },
        isValidSaveData: () => true, ProgressKnightSaveMigrations: saves,
        assignMethods: () => {}, setSaveStatus: () => {}, console: { warn: () => {} },
    };
    fn("loadGameData", ctx)();
    assert.equal(writes, 0);
    assert.equal(memory.get("pk-save-backup-v3"), "earliest copy");
    assert.equal(ctx.gameData.saveVersion, 6);
});


test("version 4 to v6 writes a separate original backup without touching earlier versions", () => {
    const old=legacySave();
    old.saveVersion=4;
    old.coins=1234567;
    const raw=JSON.stringify(old);
    const memory=new Map([
        ["gameDataSave",raw],
        ["pk-save-backup-v3","prior version three"],
    ]);
    const ctx={
        GAME_SAVE_KEY:"gameDataSave",
        LEGACY_SAVE_BACKUP_KEY:"pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY:"pk-save-backup-v1",
        V2_SAVE_BACKUP_KEY:"pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY:"pk-save-backup-v3",
        V4_SAVE_BACKUP_KEY:"pk-save-backup-v4",
        saveWriteBlocked:false,
        gameData:makeDefaults(),
        localStorage:{
            getItem:key=>memory.get(key)??null,
            setItem:(key,value)=>memory.set(key,value)
        },
        isValidSaveData:()=>true,
        ProgressKnightSaveMigrations:saves,
        assignMethods:()=>{},
        setSaveStatus:()=>{},
        console:{warn:()=>{}}
    };
    fn("loadGameData",ctx)();
    assert.equal(memory.get("pk-save-backup-v4"),raw);
    assert.equal(memory.get("pk-save-backup-v3"),"prior version three");
    assert.equal(memory.get("gameDataSave"),raw);
    assert.equal(ctx.gameData.saveVersion,6);
    assert.equal(ctx.gameData.coins,1234567);
    assert.equal(ctx.gameData.taskData.Beggar.level,255);
});

test("original v4 snapshot is write-once even across repeated migrations", () => {
    const old=legacySave();
    old.saveVersion=4;
    const memory=new Map([
        ["gameDataSave",JSON.stringify(old)],
        ["pk-save-backup-v4","earliest snapshot"],
    ]);
    let writes=0;
    const ctx={
        GAME_SAVE_KEY:"gameDataSave",
        LEGACY_SAVE_BACKUP_KEY:"pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY:"pk-save-backup-v1",
        V2_SAVE_BACKUP_KEY:"pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY:"pk-save-backup-v3",
        V4_SAVE_BACKUP_KEY:"pk-save-backup-v4",
        saveWriteBlocked:false,gameData:makeDefaults(),
        localStorage:{
            getItem:key=>memory.get(key)??null,
            setItem:()=>{writes++}
        },
        isValidSaveData:()=>true,
        ProgressKnightSaveMigrations:saves,
        assignMethods:()=>{},setSaveStatus:()=>{},console:{warn:()=>{}},
    };
    fn("loadGameData",ctx)();
    assert.equal(writes,0);
    assert.equal(memory.get("pk-save-backup-v4"),"earliest snapshot");
    assert.equal(ctx.saveWriteBlocked,false);
    assert.equal(ctx.gameData.saveVersion,6);
});


test("v5 save migrates to v6 with a distinct write-once v5 snapshot", () => {
    const old=legacySave();old.saveVersion=5;old.rebirthOneCount=3;
    const raw=JSON.stringify(old);
    const data=new Map([["gameDataSave",raw],["pk-save-backup-v4","original v4 copy"]]);
    const ctx={
        GAME_SAVE_KEY:"gameDataSave",
        LEGACY_SAVE_BACKUP_KEY:"pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY:"pk-save-backup-v1",
        V2_SAVE_BACKUP_KEY:"pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY:"pk-save-backup-v3",
        V4_SAVE_BACKUP_KEY:"pk-save-backup-v4",
        V5_SAVE_BACKUP_KEY:"pk-save-backup-v5",
        saveWriteBlocked:false,
        gameData:makeDefaults(),
        localStorage:{
            getItem:key=>data.get(key)??null,
            setItem:(key,val)=>data.set(key,val)
        },
        isValidSaveData:()=>true,
        ProgressKnightSaveMigrations:saves,
        assignMethods:()=>{},setSaveStatus:()=>{},console:{warn:()=>{}}
    };
    fn("loadGameData",ctx)();
    assert.equal(data.get("pk-save-backup-v5"),raw);
    assert.equal(data.get("pk-save-backup-v4"),"original v4 copy");
    assert.equal(data.get("gameDataSave"),raw);
    assert.equal(ctx.gameData.saveVersion,6);
    assert.equal(ctx.gameData.rebirthOneCount,3);
    assert.equal(ctx.gameData.coins,9854321);
});

test("v6 migration never overwrites an existing v5 recovery snapshot",()=>{
    const old=legacySave();old.saveVersion=5;
    const data=new Map([
        ["gameDataSave",JSON.stringify(old)],
        ["pk-save-backup-v5","original v5 bytes"]
    ]);
    let writes=0;
    const ctx={
        GAME_SAVE_KEY:"gameDataSave",LEGACY_SAVE_BACKUP_KEY:"pk-save-backup-v0",
        PREVIOUS_SAVE_BACKUP_KEY:"pk-save-backup-v1",V2_SAVE_BACKUP_KEY:"pk-save-backup-v2",
        V3_SAVE_BACKUP_KEY:"pk-save-backup-v3",V4_SAVE_BACKUP_KEY:"pk-save-backup-v4",
        V5_SAVE_BACKUP_KEY:"pk-save-backup-v5",saveWriteBlocked:false,
        gameData:makeDefaults(),
        localStorage:{getItem:k=>data.get(k)??null,setItem:()=>{writes++}},
        isValidSaveData:()=>true,ProgressKnightSaveMigrations:saves,
        assignMethods:()=>{},setSaveStatus:()=>{},console:{warn:()=>{}}
    };
    fn("loadGameData",ctx)();
    assert.equal(writes,0);
    assert.equal(data.get("pk-save-backup-v5"),"original v5 bytes");
    assert.equal(ctx.gameData.saveVersion,6);
});
