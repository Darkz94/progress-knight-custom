import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const main = fs.readFileSync("js/main.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const world = fs.readFileSync("js/world-activities.js", "utf8");
const equipment = fs.readFileSync("js/equipment.js", "utf8");

function extract(name) {
    const start = main.indexOf("function " + name + "(");
    assert.ok(start >= 0, "Missing " + name);
    const opening = main.indexOf("{", start);
    let depth = 0;
    for (let i = opening; i < main.length; i++) {
        if (main[i] === "{") depth++;
        if (main[i] === "}") depth--;
        if (depth === 0) return main.slice(start, i + 1);
    }
    throw Error("Unterminated " + name);
}

const currencyScope = { units: ["", "k", "M", "B", "T", "Qa", "Qi", "Sx"] };
for (const name of ["format", "formatCoins", "formatCurrency", "formatCurrencyText"]) {
    vm.runInNewContext(extract(name), currencyScope);
}
const money = currencyScope.formatCurrency;
const moneyInText = currencyScope.formatCurrencyText;

function originalDisplay(amount) {
    const children = Array.from({length:4}, () => ({textContent: "", style: {}}));
    currencyScope.formatCoins(amount, {children});
    return children.map(x => x.textContent.trim()).filter(Boolean).join(" ");
}

test("Original sidebar retains platinum, gold, silver and copper denomination spans", () => {
    assert.match(main, /var tiers = \["p", "g", "s"\]/);
    assert.match(main, /"c": "#a15c2f"/);
    assert.match(main, /formatCoins\(gameData.coins, document.getElementById\("coinDisplay"\)\)/);
    assert.match(html, /id="coinDisplay"/);
    assert.match(html, /Balance \(in coins\)/);
});

test("New labels match the original value-to-denominations conversion", () => {
    const examples = [
        [0,"0c"],
        [15,"15c"],
        [100,"1s"],
        [115,"1s 15c"],
        [220,"2s 20c"],
        [450,"4s 50c"],
        [1200,"12s"],
        [2500,"25s"],
        [4000,"40s"],
        [7500,"75s"],
        [90715,"9g 7s 15c"],
        [25000,"2g 50s"],
        [75000,"7g 50s"],
        [175000,"17g 50s"],
        [1000000,"1p"],
        [1234567,"1p 23g 45s 67c"],
    ];
    for (const [amount, expected] of examples) {
        assert.equal(money(amount), expected, "Failed conversion for " + amount);
        assert.equal(money(amount), originalDisplay(amount), "Not equivalent to sidebar for " + amount);
    }
});

test("Formatter is display-only and handles signed, invalid and fractional amounts safely", () => {
    assert.equal(money(-2500), "-25s");
    assert.equal(money(NaN), "—");
    assert.equal(money(Infinity), "—");
    assert.equal(money(.75), "0c");
    assert.match(extract("formatCurrency"), /formatCoins\(Math.abs\(amount\), \{children: parts\}\)/);
    assert.doesNotMatch(extract("formatCurrency"), /gameData|localStorage|Date\.now/);
});

test("Currency amounts embedded in quest descriptions convert without changing their meaning", () => {
    assert.equal(moneyInText("Earn 2,500 coins from jobs after accepting."),
        "Earn 25s from jobs after accepting.");
    assert.equal(moneyInText("Earn 60,000 coins from jobs after accepting."),
        "Earn 6g from jobs after accepting.");
    assert.equal(moneyInText("Earn 2,000,000 coins from jobs after accepting."),
        "Earn 2p from jobs after accepting.");
    assert.equal(moneyInText("Help unload his cart (+220 coins)"),
        "Help unload his cart (+2s 20c)");
    assert.equal(moneyInText("Buy his training notes (450 coins, +6% skill XP for 80 days)"),
        "Buy his training notes (4s 50c, +6% skill XP for 80 days)");
    assert.equal(moneyInText("Hold 100 coins"), "Hold 1s");
    assert.equal(moneyInText("A purse full of coins"), "A purse full of coins");
});

test("Every event choice that contains a numeric amount displays denominations", () => {
    const ctx = {};
    vm.runInNewContext(world, ctx);
    const allChoices = ctx.ProgressKnightWorld.EVENTS.flatMap(e => e.options);
    const withMoney = allChoices.filter(c => /\d[\d,]* coins/.test(c.label));
    assert.ok(withMoney.length >= 10);
    for (const choice of withMoney) {
        assert.doesNotMatch(moneyInText(choice.label), /\d[\d,]* coins/);
        assert.match(moneyInText(choice.label), /[pgsc]/i);
    }
});

test("Automation helper prices show denominations and are calculated from actual costs", () => {
    assert.match(html, /id="automationPriceShop">2g 50s/);
    assert.match(html, /id="automationPriceCareer">7g 50s/);
    assert.match(main, /var priceLabel = document.getElementById\("automationPrice" \+ suffix\)/);
    assert.match(main, /priceLabel.textContent = formatCurrency\(AUTOMATION_COSTS\[kind\]\)/);

    const ids = ["Shop","Career"];
    const elements = Object.fromEntries(ids.flatMap(name => [
        ["buyAuto"+name, {hidden:false,disabled:false}],
        ["toggleAuto"+name, {hidden:true,textContent:"",setAttribute(){}}],
        ["automationPrice"+name, {textContent:""}]
    ]));
    const ctx = {
        AUTOMATION_COSTS: {shop:25000,career:75000},
        gameData: {coins:50000,automation: {
            shop:{purchased:false,enabled:false},career:{purchased:false,enabled:false}}},
        ensureAutomationState:()=>{},
        document:{getElementById:id=>elements[id]},
        formatCurrency:money,
    };
    vm.runInNewContext(extract("renderAutomation"), ctx);
    ctx.renderAutomation();
    assert.equal(elements.automationPriceShop.textContent, "2g 50s");
    assert.equal(elements.automationPriceCareer.textContent, "7g 50s");
});

test("Equipment labels and contract rewards use the same denomination helper", () => {
    assert.match(main, /"Buy · " \+ formatCurrency\(item.cost\)/);
    assert.match(main, /"Upgrade · " \+ formatCurrency\(upgradeCost\)/);
    assert.match(main, /"world-reward","\+"\+formatCurrency\(terms.reward\)/);
    assert.match(main, /formatCurrency\(value\)\+" \/ "\+formatCurrency\(terms.goal\)/);
    assert.match(main, /formatCurrencyText\(option.label\)/);
    assert.match(main, /formatCurrencyText\(result.message\)/);
    assert.match(main, /formatCurrencyText\(definition.description\)/);
    assert.match(main, /definition.kind === "coins"/);
});

test("This release does not alter saved currency, prices or offline rules", () => {
    assert.match(main, /saveVersion: 5,/);
    assert.match(main, /const GAME_SAVE_KEY = "gameDataSave"/);
    assert.doesNotMatch(main, /offlineEarnings|offlineProgress|lastPlayedAt/);
    assert.doesNotMatch(equipment, /cost\s*\*\s*100|priceExchangeRate/);
    assert.match(main, /gameData.coins \+= coins/);
    assert.match(main, /gameData.coins -= coins/);
    assert.match(world, /game.coins\+=terms.reward/);
});
