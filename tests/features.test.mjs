import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const featureText = fs.readFileSync("js/progression-features.js", "utf8");
const migrationText = fs.readFileSync("js/save-migrations.js", "utf8");
const gameText = fs.readFileSync("js/main.js", "utf8");
const html = fs.readFileSync("index.html", "utf8").replace(/\?v=[^"]+/g,"");

const featuresContext = {};
vm.runInNewContext(featureText, featuresContext);
const { Achievements } = featuresContext.ProgressKnightFeatures;
const migrationsContext = {};
vm.runInNewContext(migrationText, migrationsContext);
const migrations = migrationsContext.ProgressKnightSaveMigrations;

function convert(value) { return JSON.parse(JSON.stringify(value)); }
function makeGame() {
    const job = (name, level = 0) => ({
        name, level, maxLevel: 0, xp: 0, id: "row " + name, baseData: { name, income: 5 },
        xpMultipliers: [], incomeMultipliers: [],
    });
    const skill = (name, level = 0) => ({
        name, level, maxLevel: 0, xp: 0, id: "row " + name, baseData: { name, effect: .01 },
        xpMultipliers: [],
    });
    const item = (name) => ({ name, baseData: { name }, id: "row " + name, expenseMultipliers: [] });
    return {
        saveVersion: 6,
        coins: 0, days: 365 * 14, evil: 0,
        rebirthOneCount: 0, rebirthTwoCount: 0, paused: false,
        taskData: { Beggar: job("Beggar"), Farmer: job("Farmer"),
            Concentration: skill("Concentration"), Strength: skill("Strength"),
            Meditation: skill("Meditation"), Knight: job("Knight"),
            Mage: job("Mage"), Blacksmith: job("Blacksmith") },
        itemData: { Homeless: item("Homeless") },
        requirements: { Beggar: { type: "task", completed: true, elements: [], requirements: [] } },
        currentJob: { name: "Beggar" }, currentSkill: { name: "Concentration" },
        currentProperty: { name: "Homeless" }, currentMisc: [],
        automation: { shop: { purchased: false, enabled: false }, career: { purchased: false, enabled: false } },
        studyPlanner: { enabled: false, entries: {} },
        achievements: { completed: {} },
    };
}

test("feature modules load before the game, with separate accessible panels", () => {
    assert.ok(html.indexOf('src="js/progression-features.js"') > html.indexOf('src="js/save-migrations.js"'));
    assert.ok(html.indexOf('src="js/progression-features.js"') < html.indexOf('src="js/main.js"'));
    for (const id of ["achievementsTab", "achievementList", "achievementSummary"]) {
        assert.ok(html.includes('id="' + id + '"'), "Missing " + id);
    }
});

test("Study Planner is fully removed from the interface and running game", () => {
    assert.doesNotMatch(html,/studyPlannerTab|studyPlannerEnabled|studyPlannerList|Study Planner/);
    assert.doesNotMatch(gameText,/studyPlanner|StudyPlanner|plannerTraining/);
    assert.equal(featuresContext.ProgressKnightFeatures.StudyPlanner, undefined);
    assert.match(gameText,/function autoLearn\(/);
});

test("achievement list has stable unique IDs, tiers and strictly cosmetic points", () => {
    const defs = Achievements.DEFINITIONS;
    assert.equal(new Set(defs.map(a => a.id)).size, defs.length);
    assert.ok(defs.length >= 12);
    assert.ok(defs.some(a => a.tier === "Legendary"));
    assert.deepEqual(convert(Object.keys(Achievements.TIER_POINTS).sort()),
        ["Bronze", "Gold", "Legendary", "Silver"]);
    for (const a of defs) assert.ok(a.goal > 0 && a.title && a.description);
});

test("achievements unlock once, record progress and never change coins, age or XP", () => {
    const game = makeGame();
    game.coins = 10000;
    game.taskData.Beggar.level = 10;
    game.taskData.Strength.level = 50;
    const snapshot = { coins: game.coins, days: game.days, level: game.taskData.Strength.level };
    const first = Achievements.check(game);
    assert.ok(first.some(a => a.id === "coins-100"));
    assert.ok(first.some(a => a.id === "coins-10000"));
    assert.ok(first.some(a => a.id === "beggar-10"));
    assert.ok(first.some(a => a.id === "strength-50"));
    assert.equal(Achievements.check(game).length, 0);
    const stats = Achievements.summary(game);
    assert.equal(stats.count, first.length);
    assert.ok(stats.points > 0);
    assert.deepEqual({ coins: game.coins, days: game.days, level: game.taskData.Strength.level }, snapshot);
});

test("rebirth awards remain earned even when levels and coins are reset", () => {
    const game = makeGame();
    game.taskData.Beggar.level = 10;
    game.days = 365 * 100;
    const initial = Achievements.check(game);
    assert.ok(initial.some(a => a.id === "age-100"));
    game.coins = 0;
    game.days = 365 * 14;
    game.taskData.Beggar.level = 0;
    game.rebirthOneCount = 1;
    const later = Achievements.check(game);
    assert.ok(later.some(a => a.id === "rebirth-1"));
    assert.equal(game.achievements.completed["age-100"], true);
    assert.equal(game.achievements.completed["beggar-10"], true);
});

test("historical max levels and advanced prior saves count toward milestones", () => {
    const game = makeGame();
    game.taskData.Knight.maxLevel = 15;
    game.taskData.Mage.maxLevel = 2;
    game.rebirthTwoCount = 10;
    game.evil = 105;
    const unlocked = Achievements.check(game).map(a => a.id);
    for (const id of ["knight-1", "mage-1", "rebirth-10", "evil-100"]) {
        assert.ok(unlocked.includes(id), "Expected " + id);
    }
});

test("v0 and v1 migrate to v2 with safe new defaults and unchanged old progress", () => {
    for (const version of [0, 1]) {
        const original = makeGame();
        original.coins = 75896;
        original.taskData.Beggar.level = 75;
        original.automation.shop = { purchased: true, enabled: true };
        original.achievements = undefined;
        original.studyPlanner = undefined;
        if (version === 0) delete original.saveVersion;
        else original.saveVersion = 1;
        const defaults = makeGame();
        const migrated = migrations.migrateSave(original, defaults);
        assert.equal(migrated.fromVersion, version);
        assert.equal(migrated.upgraded, true);
        assert.equal(migrated.data.saveVersion, 6);
        assert.equal(migrated.data.coins, 75896);
        assert.equal(migrated.data.taskData.Beggar.level, 75);
        assert.equal(migrated.data.automation.shop.purchased, true);
        assert.equal(migrated.data.studyPlanner.enabled, false);
        assert.equal(migrated.data.studyPlanner.entries.Strength.target, 0);
        assert.deepEqual(convert(migrated.data.achievements), { completed: {} });
    }
});

test("v6 round trips preserve legacy save fields and achievements", () => {
    const original = makeGame();
    original.studyPlanner = {
        enabled: true, entries: {
            Concentration: { priority: 2, target: 100, skipped: false },
            Strength: { priority: 0, target: 0, skipped: true },
            Unknown: { priority: 2, target: 50, skipped: true },
        }
    };
    original.achievements.completed["beggar-10"] = true;
    original.achievements.completed["coins-10000"] = true;
    const migrated = migrations.migrateSave(JSON.parse(JSON.stringify(original)), makeGame());
    assert.equal(migrated.upgraded, false);
    assert.equal(migrated.data.studyPlanner.enabled, true);
    assert.deepEqual(convert(migrated.data.studyPlanner.entries.Concentration),
        { priority: 2, target: 100, skipped: false });
    assert.equal(migrated.data.studyPlanner.entries.Strength.skipped, true);
    assert.equal(Object.hasOwn(migrated.data.studyPlanner.entries, "Unknown"), false);
    assert.equal(migrated.data.achievements.completed["beggar-10"], true);
    assert.equal(migrated.data.achievements.completed["coins-10000"], true);
});

test("migration strips invalid feature values but never resets valid older progression", () => {
    const old = makeGame();
    old.taskData.Beggar.maxLevel = 400;
    old.studyPlanner = { enabled: true, entries: { Strength: {
        priority: -100, target: 1e20, skipped: "not-boolean" } } };
    old.achievements = { completed: { "beggar-10": true, invalid: "true" } };
    const data = migrations.migrateSave(old, makeGame()).data;
    assert.equal(data.taskData.Beggar.maxLevel, 400);
    assert.deepEqual(convert(data.studyPlanner.entries.Strength), { priority: 1, target: 0, skipped: false });
    assert.equal(data.achievements.completed["beggar-10"], true);
    assert.equal(data.achievements.completed.invalid, undefined);
});

test("no feature uses wall-clock timestamps, offline gain or offline aging", () => {
    assert.doesNotMatch(featureText, /lastPlayedAt|offlineEarnings|offlineDays|Date\.now\(/);
    assert.doesNotMatch(gameText, /lastPlayedAt|offlineEarnings|offlineDays/);
    assert.match(gameText, /setInterval\(progressionTick, 1000\)/);
});


function extractGameFunction(name) {
    const start = gameText.indexOf("function " + name + "(");
    assert.ok(start >= 0, "Missing " + name);
    const open = gameText.indexOf("{", start);
    let depth = 0;
    for (let i = open; i < gameText.length; i++) {
        if (gameText[i] === "{") depth++;
        if (gameText[i] === "}") depth--;
        if (depth === 0) return gameText.slice(start, i + 1);
    }
    throw Error("Unterminated " + name);
}

function gameFn(name, ctx) {
    vm.runInNewContext(extractGameFunction(name), ctx);
    return ctx[name];
}

test("Original Auto-learn selects the lowest-level unlocked and non-skipped skill", () => {
    class Skill {}
    const concentration=Object.assign(new Skill(),{name:"Concentration",level:20});
    const strength=Object.assign(new Skill(),{name:"Strength",level:49});
    const ctx={
        gameData:{taskData:{Concentration:concentration,Strength:strength},
          requirements:{Concentration:{isCompleted:()=>true},Strength:{isCompleted:()=>true}}},
        skillBaseData:{Concentration:{},Strength:{}},Skill,
        checkSkillSkipped:()=>false, skillWithLowestMaxXp:null,
        getKeyOfLowestValueFromDict:dict=>Object.keys(dict).sort((a,b)=>dict[a]-dict[b])[0]
    };
    const select=gameFn("setSkillWithLowestMaxXp",ctx);
    select();assert.equal(ctx.skillWithLowestMaxXp,concentration);
    concentration.level=50;
    select();assert.equal(ctx.skillWithLowestMaxXp,strength);
    ctx.checkSkillSkipped=skill=>skill.name==="Strength";
    select();assert.equal(ctx.skillWithLowestMaxXp,concentration);
});
test("auto-learn honours the original age-20 unlock without a planner", () => {
    const before = { name: "Concentration" };
    const selected = { name: "Strength" };
    let unlocked = false;
    const ctx = {
        autoLearnElement: { checked: true },
        skillWithLowestMaxXp: selected,
        gameData: {
            currentSkill: before,
            requirements: {
                Automation: { isCompleted: () => unlocked },
                Strength: { isCompleted: () => true },
            },
        },
    };
    const learn = gameFn("autoLearn", ctx);
    learn();
    assert.equal(ctx.gameData.currentSkill, before);
    unlocked = true;
    learn();
    assert.equal(ctx.gameData.currentSkill, selected);
});

test("the active update trains the selected skill normally, without planner stopping", () => {
    const job={name:"Beggar"},skill={name:"Concentration"},progressed=[];
    const ctx={
        gameData:{coins:500,days:365*14,currentJob:job,currentSkill:skill},
        increaseDays:()=>{ctx.gameData.days+=1},
        ensureActiveTasksAreUnlocked:()=>{},autoPromote:()=>{},autoLearn:()=>{},
        doCurrentTask:value=>progressed.push(value.name),
        ProgressKnightEconomy:{advance:()=>{}},
        ProgressKnightWorld:{recordTick:()=>{}},
        getLifespan:()=>10000000,getIncome:()=>10,applyExpenses:()=>{},updateUI:()=>{}
    };
    gameFn("update",ctx)();
    assert.deepEqual(progressed,["Beggar","Concentration"]);
});
test("achievement progress does not run retroactive timers or age a closed character", () => {
    assert.doesNotMatch(gameText, /lastPlayedAt|lastVisit|offlineEarnings|offlineDays/);
    const age = makeGame().days;
    const game = makeGame();
    Achievements.check(game);
    assert.equal(game.days, age);
    assert.match(gameText, /setInterval\(progressionTick, 1000\)/);
});
