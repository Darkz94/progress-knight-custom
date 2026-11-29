import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const featureText = fs.readFileSync("js/progression-features.js", "utf8");
const migrationText = fs.readFileSync("js/save-migrations.js", "utf8");
const gameText = fs.readFileSync("js/main.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");

const featuresContext = {};
vm.runInNewContext(featureText, featuresContext);
const { StudyPlanner, Achievements } = featuresContext.ProgressKnightFeatures;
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
        saveVersion: 5,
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
    for (const id of ["studyPlannerTab", "studyPlannerEnabled", "studyPlannerList",
        "studyPlannerStatus", "achievementsTab", "achievementList", "achievementSummary"]) {
        assert.ok(html.includes('id="' + id + '"'), "Missing " + id);
    }
});

test("planner defaults to disabled and original Auto-learn remains the fallback", () => {
    const planner = StudyPlanner.normalize({}, ["Concentration", "Strength"]);
    assert.equal(planner.enabled, false);
    assert.deepEqual(convert(planner.entries.Concentration), { priority: 1, target: 0, skipped: false });
    assert.equal(StudyPlanner.pickSkill(planner, [{name:"Strength", level:0, unlocked:true}]), null);
    assert.match(gameText, /if \(gameData\.studyPlanner && gameData\.studyPlanner\.enabled\)/);
    assert.match(gameText, /if \(!autoLearnElement\.checked \|\| !skillWithLowestMaxXp\) return/);
});

test("planner prioritizes high skills, then the lowest level", () => {
    const planner = StudyPlanner.normalize({
        enabled: true, entries: {
            Strength: { priority: 2, target: 40 },
            Meditation: { priority: 2, target: 0 },
            Concentration: { priority: 1, target: 0 },
        }
    }, ["Strength", "Meditation", "Concentration"]);
    const candidates = [
        { name: "Concentration", level: 1, unlocked: true },
        { name: "Strength", level: 10, unlocked: true },
        { name: "Meditation", level: 3, unlocked: true },
    ];
    assert.equal(StudyPlanner.pickSkill(planner, candidates), "Meditation");
    candidates[2].level = 16;
    assert.equal(StudyPlanner.pickSkill(planner, candidates), "Strength");
});

test("planner skips locked, manually excluded and target-completed skills", () => {
    const planner = StudyPlanner.normalize({
        enabled: true, entries: {
            Strength: { priority: 2, target: 30 },
            Meditation: { priority: 2, target: 0, skipped: true },
            Concentration: { priority: 1, target: 10 },
        }
    }, ["Strength", "Meditation", "Concentration"]);
    const candidates = [
        { name: "Strength", level: 30, unlocked: true },
        { name: "Meditation", level: 2, unlocked: true },
        { name: "Concentration", level: 9, unlocked: true },
    ];
    assert.equal(StudyPlanner.pickSkill(planner, candidates), "Concentration");
    candidates[2].level = 10;
    assert.equal(StudyPlanner.pickSkill(planner, candidates), null);
    candidates[0].level = 2;
    candidates[0].unlocked = false;
    assert.equal(StudyPlanner.pickSkill(planner, candidates), null);
    candidates[0].unlocked = true;
    candidates[0].skipped = true;
    assert.equal(StudyPlanner.pickSkill(planner, candidates), null);
});

test("malformed planner inputs are constrained and old records are not modified", () => {
    const old = { enabled: true, entries: {
        Strength: { priority: 999, target: -30, skipped: "true" },
        NoLongerHere: { priority: 2, target: 1000, skipped: true },
    }};
    const before = JSON.stringify(old);
    const planner = StudyPlanner.normalize(old, ["Concentration", "Strength"]);
    assert.deepEqual(convert(planner.entries.Strength), { priority: 1, target: 0, skipped: false });
    assert.equal(Object.hasOwn(planner.entries, "NoLongerHere"), false);
    assert.equal(JSON.stringify(old), before);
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
        assert.equal(migrated.data.saveVersion, 5);
        assert.equal(migrated.data.coins, 75896);
        assert.equal(migrated.data.taskData.Beggar.level, 75);
        assert.equal(migrated.data.automation.shop.purchased, true);
        assert.equal(migrated.data.studyPlanner.enabled, false);
        assert.equal(migrated.data.studyPlanner.entries.Strength.target, 0);
        assert.deepEqual(convert(migrated.data.achievements), { completed: {} });
    }
});

test("v5 round trips preserve study priorities, targets and achieved milestones", () => {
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

test("live auto-study uses planner priorities and stops selecting when all targets are met", () => {
    class Skill {}
    const concentration = Object.assign(new Skill(), { name: "Concentration", level: 20 });
    const strength = Object.assign(new Skill(), { name: "Strength", level: 49 });
    const ctx = {
        gameData: {
            taskData: { Concentration: concentration, Strength: strength },
            requirements: {
                Concentration: { isCompleted: () => true },
                Strength: { isCompleted: () => true },
            },
            studyPlanner: {
                enabled: true,
                entries: {
                    Concentration: { priority: 1, target: 21, skipped: false },
                    Strength: { priority: 2, target: 50, skipped: false },
                }
            },
        },
        skillBaseData: { Concentration: {}, Strength: {} }, Skill,
        checkSkillSkipped: () => false,
        ProgressKnightFeatures: featuresContext.ProgressKnightFeatures,
        skillWithLowestMaxXp: null,
    };
    const select = gameFn("setSkillWithLowestMaxXp", ctx);
    select();
    assert.equal(ctx.skillWithLowestMaxXp, strength);
    strength.level = 50;
    select();
    assert.equal(ctx.skillWithLowestMaxXp, concentration);
    concentration.level = 21;
    select();
    assert.equal(ctx.skillWithLowestMaxXp, null);
});

test("auto-learn honours the original age-20 unlock even with planner goals saved", () => {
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

test("with all planned targets complete the game stops skill XP but keeps jobs running", () => {
    const job = { name: "Beggar" }, skill = { name: "Concentration" };
    const progressed = [];
    const ctx = {
        gameData: {
            studyPlanner: { enabled: true },
            requirements: { Automation: { isCompleted: () => true } },
            currentJob: job, currentSkill: skill,
        },
        autoLearnElement: { checked: true },
        skillWithLowestMaxXp: null,
        increaseDays: () => {}, ensureActiveTasksAreUnlocked: () => {},
        autoPromote: () => {}, autoLearn: () => {},
        setSkillWithLowestMaxXp: () => { ctx.skillWithLowestMaxXp = null },
        doCurrentTask: value => { progressed.push(value.name) },
        applyExpenses: () => {}, updateUI: () => {},
    };
    const update = gameFn("update", ctx);
    update();
    assert.deepEqual(progressed, ["Beggar"]);
    ctx.gameData.studyPlanner.enabled = false;
    update();
    assert.deepEqual(progressed, ["Beggar", "Beggar", "Concentration"]);
});

test("achievement progress does not run retroactive timers or age a closed character", () => {
    assert.doesNotMatch(gameText, /lastPlayedAt|lastVisit|offlineEarnings|offlineDays/);
    const age = makeGame().days;
    const game = makeGame();
    Achievements.check(game);
    assert.equal(game.days, age);
    assert.match(gameText, /setInterval\(progressionTick, 1000\)/);
});
