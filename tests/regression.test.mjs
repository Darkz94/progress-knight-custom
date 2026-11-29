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
