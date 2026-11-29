import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("js/main.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const theme = fs.readFileSync("css/custom.css", "utf8");

// Extract real production functions, without evaluating the entire live game loop.
function extract(name) {
    const start = source.indexOf("function " + name + "(");
    assert.notEqual(start, -1, "missing function " + name);
    const open = source.indexOf("{", start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
        if (source[i] === "{") depth++;
        if (source[i] === "}") depth--;
        if (depth === 0) return source.slice(start, i + 1);
    }
    throw Error("unclosed function " + name);
}

function evaluate(name, context) {
    vm.runInNewContext(extract(name), context);
    return context[name];
}

test("game retains all core sections, loads responsive theme and original scripts", () => {
    for (const id of ["jobs", "skills", "shop", "rebirth", "settings", "saveStatus"]) {
        assert.match(index, new RegExp('id="' + id + '"'));
    }
    for (const file of ["css/styles.css", "css/dark.css", "css/custom.css", "js/HackTimer.js", "js/classes.js", "js/main.js"]) {
        assert.ok(index.includes(file));
        assert.ok(fs.existsSync(file), "file missing: " + file);
    }
    assert.match(index, /game-layout/);
    assert.match(theme, /max-width:\s*760px/);
    assert.doesNotMatch(index, /width: 1220px/);
});

test("valid original-style saves are accepted, unrelated objects rejected", () => {
    const ctx = {
        jobBaseData: { Beggar: {}, Farmer: {} },
        skillBaseData: { Concentration: {}, Strength: {} },
        itemBaseData: { Homeless: {}, Tent: {} },
    };
    const validate = evaluate("isValidSaveData", ctx);
    const save = {
        coins: 12, days: 5110, taskData: {}, itemData: {}, requirements: {},
        currentJob: { name: "Beggar" },
        currentSkill: { name: "Concentration" },
        currentProperty: { name: "Homeless" },
        currentMisc: [],
    };
    assert.equal(validate(save), true);
    assert.equal(validate({ ...save, currentJob: { name: "Unknown job" } }), false);
    assert.equal(validate({ ...save, coins: "Infinity" }), false);
    assert.equal(validate({ ...save, currentMisc: [{ name: "Not an item" }] }), false);
});

test("auto-learn falls back safely if all skills are unavailable or skipped", () => {
    class Skill {}
    const concentration = Object.assign(new Skill(), { name: "Concentration", level: 0 });
    const ctx = {
        Skill, gameData: { taskData: { Concentration: concentration }, requirements: {
            Concentration: { isCompleted: () => false },
        } },
        skillWithLowestMaxXp: null,
        checkSkillSkipped: () => true,
        getKeyOfLowestValueFromDict: () => { throw Error("must not be called when empty"); },
    };
    evaluate("setSkillWithLowestMaxXp", ctx)();
    assert.equal(ctx.skillWithLowestMaxXp, concentration);
});

test("auto-learn does not select a now-locked skill", () => {
    const current = { name: "Concentration" };
    const locked = { name: "Magic" };
    const ctx = {
        autoLearnElement: { checked: true },
        skillWithLowestMaxXp: locked,
        gameData: { currentSkill: current, requirements: { Magic: { isCompleted: () => false } } },
    };
    evaluate("autoLearn", ctx)();
    assert.equal(ctx.gameData.currentSkill, current);
});

test("rebirth lock guard resets only locked tasks", () => {
    const beggar = { name: "Beggar" }, starterSkill = { name: "Concentration" };
    const ctx = { gameData: {
        currentJob: { name: "Mage" }, currentSkill: starterSkill,
        taskData: { Beggar: beggar, Concentration: starterSkill },
        requirements: {
            Mage: { isCompleted: () => false },
            Concentration: { isCompleted: () => true },
        },
    } };
    evaluate("ensureActiveTasksAreUnlocked", ctx)();
    assert.equal(ctx.gameData.currentJob, beggar);
    assert.equal(ctx.gameData.currentSkill, starterSkill);
});

test("hard reset asks first and only removes the game save key", () => {
    let confirmed = false, removed = "", reloads = 0;
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        window: { confirm: () => confirmed },
        localStorage: {
            removeItem: key => { removed = key },
            clear: () => { throw Error("must not clear all site storage") },
        },
        location: { reload: () => { reloads++ } },
    };
    const reset = evaluate("resetGameData", ctx);
    reset();
    assert.equal(removed, "");
    assert.equal(reloads, 0);
    confirmed = true;
    reset();
    assert.equal(removed, "gameDataSave");
    assert.equal(reloads, 1);
});

test("save backup functions are available and autosave key stays compatible", () => {
    assert.match(source, /const GAME_SAVE_KEY = "gameDataSave"/);
    for (const name of ["downloadSaveFile", "importSaveFile", "importGameData", "exportGameData", "saveGameData", "loadGameData"]) {
        assert.ok(source.includes("function " + name + "("));
    }
    assert.doesNotMatch(source, /localStorage\.clear\(/);
});


test("unreadable saved games disable autosave and retain original raw bytes", () => {
    let written = 0, status = "";
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        saveWriteBlocked: false,
        gameData: { taskData: {}, itemData: {}, requirements: {} },
        localStorage: {
            getItem: () => "{this is not JSON}",
            setItem: () => { written++ },
        },
        isValidSaveData: () => false,
        assignMethods: () => {},
        setSaveStatus: message => { status = message },
        console: { warn: () => {} },
    };
    evaluate("loadGameData", ctx)();
    assert.equal(ctx.saveWriteBlocked, true);
    assert.match(status, /Autosave paused/i);
    evaluate("saveGameData", ctx)();
    assert.equal(written, 0);
});

test("autosave remains enabled for a healthy saved game", () => {
    let written = 0;
    const ctx = {
        GAME_SAVE_KEY: "gameDataSave",
        saveWriteBlocked: false,
        gameData: { coins: 42 },
        localStorage: { setItem: () => { written++ } },
        console: { error: () => {} },
        setSaveStatus: () => {},
    };
    evaluate("saveGameData", ctx)();
    assert.equal(written, 1);
});


test("purchased automation deducts coins once, persists, and rejects unaffordable hires", () => {
    let saves = 0, renders = 0, status = "";
    const ctx = {
        AUTOMATION_COSTS: { shop: 25000, career: 75000 },
        gameData: {
            coins: 30000, automation: {
                shop: { purchased: false, enabled: false },
                career: { purchased: false, enabled: false },
            },
        },
        ensureAutomationState: () => {},
        saveGameData: () => { saves++ },
        renderAutomation: () => { renders++ },
        setAutomationStatus: text => { status = text },
    };
    const buy = evaluate("buyAutomation", ctx);
    assert.equal(buy("career"), false);
    assert.equal(ctx.gameData.coins, 30000);
    assert.equal(buy("shop"), true);
    assert.equal(ctx.gameData.coins, 5000);
    assert.equal(ctx.gameData.automation.shop.purchased, true);
    assert.equal(ctx.gameData.automation.shop.enabled, true);
    assert.equal(buy("shop"), false);
    assert.equal(buy("unknown"), false);
    assert.equal(ctx.gameData.coins, 5000);
    assert.equal(saves, 1);
    assert.equal(renders, 1);
    assert.match(status, /Already hired/);
});

test("automation switches off and on without costing extra coins", () => {
    let saves = 0;
    const ctx = {
        AUTOMATION_COSTS: { shop: 25000, career: 75000 },
        gameData: { coins: 1000, automation: {
            shop: { purchased: true, enabled: true },
            career: { purchased: false, enabled: false },
        } },
        ensureAutomationState: () => {},
        saveGameData: () => { saves++ },
        renderAutomation: () => {},
        setAutomationStatus: () => {},
    };
    const toggle = evaluate("toggleAutomation", ctx);
    assert.equal(toggle("shop"), false);
    assert.equal(ctx.gameData.coins, 1000);
    assert.equal(toggle("shop"), true);
    assert.equal(ctx.gameData.coins, 1000);
    assert.equal(toggle("career"), false);
    assert.equal(saves, 2);
});

test("old saves gain safe automation defaults without buying anything", () => {
    const ctx = {
        AUTOMATION_COSTS: { shop: 25000, career: 75000 },
        gameData: {},
    };
    evaluate("ensureAutomationState", ctx)();
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.gameData.automation)), {
        shop: { purchased: false, enabled: false },
        career: { purchased: false, enabled: false },
    });
    ctx.gameData.automation.shop = { purchased: true, enabled: true };
    ctx.gameData.automation.career = { purchased: false, enabled: true };
    evaluate("ensureAutomationState", ctx)();
    assert.equal(ctx.gameData.automation.shop.enabled, true);
    assert.equal(ctx.gameData.automation.career.enabled, false);
});

test("automation works only during active living unpaused gameplay", () => {
    const ctx = {
        gameData: { automation: { shop: { purchased: true, enabled: true } }, paused: false, days: 6000 },
        getLifespan: () => 10000,
    };
    const active = evaluate("isAutomationRunning", ctx);
    assert.equal(active("shop"), true);
    ctx.gameData.paused = true;
    assert.equal(active("shop"), false);
    ctx.gameData.paused = false;
    ctx.gameData.days = 10000;
    assert.equal(active("shop"), false);
    ctx.gameData.days = 6000;
    ctx.gameData.automation.shop.enabled = false;
    assert.equal(active("shop"), false);
});

test("career advisor selects highest-paying eligible career and skips locked jobs", () => {
    const common = { name: "Beggar", getIncome: () => 5 };
    const farmer = { name: "Farmer", getIncome: () => 40 };
    const mage = { name: "Mage", getIncome: () => 9000 };
    const knight = { name: "Knight", getIncome: () => 2000 };
    const ctx = {
        gameData: {
            currentJob: common, taskData: { Beggar: common, Farmer: farmer, Mage: mage, Knight: knight },
            requirements: {
                Beggar: { isCompleted: () => true },
                Farmer: { isCompleted: () => true },
                Mage: { isCompleted: () => false },
                Knight: { isCompleted: () => true },
            },
        },
        isAutomationRunning: () => true,
        jobCategories: { Common: ["Beggar", "Farmer"], Military: ["Knight"], Magic: ["Mage"] },
    };
    const advise = evaluate("selectBestCareer", ctx);
    assert.equal(advise(), true);
    assert.equal(ctx.gameData.currentJob, knight);
    assert.equal(advise(), false);
});

test("guild steward maintains expense and coin buffers while improving lifestyle", () => {
    const item = (name, expense) => ({ name, getExpense: () => expense });
    const homeless = item("Homeless", 0), tent = item("Tent", 15);
    const hut = item("Wooden hut", 100), palace = item("Palace", 700);
    const book = item("Book", 10), sword = item("Sword", 80), butler = item("Butler", 200);
    const items = { Homeless: homeless, Tent: tent, "Wooden hut": hut, Palace: palace,
        Book: book, Sword: sword, Butler: butler };
    const ctx = {
        gameData: {
            coins: 50000, currentProperty: tent, currentMisc: [], itemData: items,
            requirements: Object.fromEntries(Object.keys(items).map(k => [k, { isCompleted: () => true }])),
        },
        itemCategories: { Properties: ["Homeless", "Tent", "Wooden hut", "Palace"],
            Misc: ["Book", "Sword", "Butler"] },
        isAutomationRunning: () => true,
        ProgressKnightLegacyShop: {activeResidence: () => false},
        getIncome: () => 500,
    };
    ctx.getExpense = () => ctx.gameData.currentProperty.getExpense() +
        ctx.gameData.currentMisc.reduce((total, x) => total + x.getExpense(), 0);
    const steward = evaluate("manageLifestyle", ctx);
    assert.equal(steward(), true);
    assert.equal(ctx.gameData.currentProperty, hut);
    assert.deepEqual(ctx.gameData.currentMisc.map(x => x.name), ["Book", "Sword"]);
    assert.ok(ctx.getExpense() <= ctx.getIncome() / 2);
    assert.equal(ctx.gameData.coins, 50000, "Selecting upkeep-based items should not deduct one-off purchase coins");
    assert.equal(steward(), false, "No repeat purchases or duplicates");
    ctx.isAutomationRunning = () => false;
    ctx.gameData.currentProperty = tent;
    assert.equal(steward(), false);
    assert.equal(ctx.gameData.currentProperty, tent);
});

test("rebirth resets paid automation while preserving original job and skill rules", () => {
    const rebirthSource = extract("rebirthReset");
    assert.ok(rebirthSource.includes("gameData.automation ="));
    assert.match(rebirthSource, /purchased: false/);
    assert.match(rebirthSource, /enabled: false/);
    assert.ok(rebirthSource.includes("gameData.days = 365 * 14"));
    assert.ok(rebirthSource.includes('gameData.currentJob = gameData.taskData["Beggar"]'));
});

test("Phase 2 adds no offline catch-up, age advancement, or real-world timestamp rewards", () => {
    assert.match(index, /id="automationTab"/);
    assert.match(index, /id="buyAutoShop"/);
    assert.match(index, /id="buyAutoCareer"/);
    assert.match(index, /No offline earnings or aging are added/);
    assert.doesNotMatch(source, /offlineEarnings|offlineProgress|offlineDays|lastPlayedAt/);
});
