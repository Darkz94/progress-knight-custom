/* Load the actual page and every production game module as browser scripts.
 * This catches ReferenceErrors/initialization failures that unit tests miss.
 * CI installs jsdom only for smoke tests; the shipped game gets no dependencies.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM, VirtualConsole } = require("jsdom");
const html = fs.readFileSync("index.html", "utf8");
const scriptRefs = [...html.matchAll(/<script\s+[^>]*src="([^"]+)"[^>]*>/g)]
    .map(match=>match[1])
    .filter(src=>src.startsWith("js/"));
assert.ok(scriptRefs.includes("js/main.js?v=pk-20261129-16"));
assert.ok(scriptRefs.length>=9);
assert.ok(!scriptRefs.some(src=>src.includes("career-guide")));
const versions = new Set(scriptRefs.map(src=>src.split("?v=")[1]));
assert.deepEqual([...versions],["pk-20261129-16"],"All scripts must be released atomically");

function launch(saved) {
    const failures = [];
    const consoleBridge = new VirtualConsole();
    consoleBridge.on("jsdomError", err=>failures.push(err));
    const dom = new JSDOM(html,{
        url:"https://darkz94.github.io/progress-knight-custom/",
        pretendToBeVisual:true,
        runScripts:"outside-only",
        virtualConsole:consoleBridge
    });
    const win = dom.window;
    const timers = [];
    let nextTimer = 0;
    win.setInterval = (fn,ms)=>{
        assert.equal(typeof fn,"function");
        timers.push({fn,ms});
        return ++nextTimer;
    };
    win.console.error=(...args)=>failures.push(new Error(args.map(String).join(" ")));
    if(saved)win.localStorage.setItem("gameDataSave",saved);
    for(const src of scriptRefs) {
        const file=src.split("?")[0];
        // HackTimer uses Web Workers not available in jsdom. Its sole game
        // purpose is reliable background timers; use standard timers here.
        if(file==="js/HackTimer.js")continue;
        const source=fs.readFileSync(file,"utf8");
        try {
            vm.runInContext(source,dom.getInternalVMContext(),{filename:file});
        }catch(err){
            throw new Error("Game startup failed while executing "+file+": "+err.stack);
        }
    }
    assert.equal(failures.length,0,"Browser startup warnings/errors");
    assert.equal(timers.length,4,"Game, saves, UI and automation timers must start");
    assert.ok(win.gameData,"Game state must initialize");
    assert.ok(Number.isFinite(win.gameData.days));
    assert.ok(Number.isFinite(win.gameData.coins));
    assert.equal(win.gameData.saveVersion,6);
    assert.equal(typeof win.ProgressKnightShopUI.mount,"function");
    assert.equal(typeof win.ProgressKnightWorld.recordTick,"function");
    assert.equal(win.document.getElementById("careerGuideSelect"),null,
        "Removed guide must not return");
    return {dom,win,timers};
}

const fresh=launch();
const firstDays=fresh.win.gameData.days;
fresh.timers[0].fn();
assert.ok(fresh.win.gameData.days>firstDays,"Game should advance on active tick");
vm.runInContext("saveGameData()",fresh.dom.getInternalVMContext());
const serialized=fresh.win.localStorage.getItem("gameDataSave");
assert.ok(serialized&&serialized.includes('"saveVersion":6'));
const firstCoins=fresh.win.gameData.coins;
fresh.dom.window.close();

const reloaded=launch(serialized);
assert.equal(reloaded.win.gameData.saveVersion,6);
assert.ok(reloaded.win.gameData.days>=firstDays,"A reload must preserve the saved age");
assert.ok(reloaded.win.gameData.coins>=0);
assert.ok(Math.abs(reloaded.win.gameData.coins-firstCoins)<1000,
    "A reload must preserve the player's coin balance");
const nextDays=reloaded.win.gameData.days;
reloaded.timers[0].fn();
assert.ok(reloaded.win.gameData.days>nextDays,"The reloaded game must continue ticking");
reloaded.dom.window.close();
console.log("Browser startup smoke test passed: fresh game, saved reload, active tick, all four timers.");
