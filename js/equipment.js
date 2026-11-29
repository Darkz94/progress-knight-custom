/* Progress Knight Custom — one-life equipment catalog and purchase logic.
 * Pure state functions: no DOM, timers, or elapsed-time advancement.
 * Original housing and daily-expense shop is intentionally untouched.
 */
(function(root) {
    "use strict";

    const MAX_UPGRADE = 5;
    const SLOTS = Object.freeze(["weapon", "armour", "tool", "accessory"]);
    const CATALOG = Object.freeze([
        { id:"forged-blade", name:"Forged Blade", slot:"weapon", tier:1, cost:2500, icon:"⚔️", effect:"militaryXp", bonus:0.05, step:0.02, description:"Military job XP", unlock:{ skill:"Strength", level:10 } },
        { id:"royal-greatsword", name:"Royal Greatsword", slot:"weapon", tier:2, cost:150000, icon:"🗡️", effect:"militaryXp", bonus:0.11, step:0.025, description:"Military job XP", unlock:{ job:"Knight", level:10 } },
        { id:"runebound-edge", name:"Runebound Edge", slot:"weapon", tier:3, cost:9000000, icon:"✨", effect:"militaryXp", bonus:0.18, step:0.03, description:"Military job XP", unlock:{ job:"Holy knight", level:10 } },
        { id:"leather-vest", name:"Leather Vest", slot:"armour", tier:1, cost:3000, icon:"🛡️", effect:"jobXp", bonus:0.04, step:0.018, description:"All job XP", unlock:{ skill:"Strength", level:10 } },
        { id:"knight-chainmail", name:"Knight's Chainmail", slot:"armour", tier:2, cost:175000, icon:"🛡️", effect:"jobXp", bonus:0.09, step:0.022, description:"All job XP", unlock:{ job:"Footman", level:20 } },
        { id:"enchanted-plate", name:"Enchanted Plate", slot:"armour", tier:3, cost:10000000, icon:"🛡️", effect:"jobXp", bonus:0.16, step:0.027, description:"All job XP", unlock:{ skill:"Mana control", level:500 } },
        { id:"craftsmans-hammer", name:"Craftsman's Hammer", slot:"tool", tier:1, cost:2500, icon:"🔨", effect:"commonXp", bonus:0.05, step:0.02, description:"Common and guild work XP", unlock:{ job:"Miner", level:10 } },
        { id:"merchant-kit", name:"Merchant Toolkit", slot:"tool", tier:2, cost:160000, icon:"🧰", effect:"commonXp", bonus:0.11, step:0.025, description:"Common and guild work XP", unlock:{ job:"Merchant", level:10 } },
        { id:"master-craft-kit", name:"Master Craft Kit", slot:"tool", tier:3, cost:11000000, icon:"⚒️", effect:"commonXp", bonus:0.18, step:0.03, description:"Common and guild work XP", unlock:{ job:"Master Craftsman", level:25 } },
        { id:"copper-charm", name:"Copper Charm", slot:"accessory", tier:1, cost:3500, icon:"💠", effect:"skillXp", bonus:0.04, step:0.018, description:"All skill XP", unlock:{ skill:"Concentration", level:20 } },
        { id:"sages-ring", name:"Sage's Ring", slot:"accessory", tier:2, cost:200000, icon:"💍", effect:"skillXp", bonus:0.10, step:0.023, description:"All skill XP", unlock:{ skill:"Meditation", level:100 } },
        { id:"astral-pendant", name:"Astral Pendant", slot:"accessory", tier:3, cost:12000000, icon:"🔮", effect:"skillXp", bonus:0.17, step:0.03, description:"All skill XP", unlock:{ skill:"Mana control", level:700 } },
    ]);
    const LOOKUP = Object.freeze(Object.fromEntries(CATALOG.map(function(item){ return [item.id, item]; })));

    function isObject(value) { return value && typeof value === "object" && !Array.isArray(value); }
    function blankState() {
        return { owned:{}, equipped:{ weapon:null, armour:null, tool:null, accessory:null } };
    }
    function normalize(raw) {
        const source = isObject(raw) ? raw : {};
        const result = blankState();
        const owned = isObject(source.owned) ? source.owned : {};
        const slots = isObject(source.equipped) ? source.equipped : {};
        for (const id of Object.keys(owned)) {
            if (LOOKUP[id] && Number.isInteger(owned[id]) && owned[id] >= 0 && owned[id] <= MAX_UPGRADE)
                result.owned[id] = owned[id];
        }
        for (const slot of SLOTS) {
            const id = slots[slot];
            if (typeof id === "string" && LOOKUP[id] && LOOKUP[id].slot === slot &&
                Object.prototype.hasOwnProperty.call(result.owned, id)) result.equipped[slot] = id;
        }
        return result;
    }

    function unlockText(item) {
        if (!item || !item.unlock) return "Available";
        const category = item.unlock.job ? "Job" : "Skill";
        return category + ": " + (item.unlock.job || item.unlock.skill) + " level " + item.unlock.level;
    }

    function unlocked(item, tasks) {
        if (!item) return false;
        if (!item.unlock) return true;
        const name = item.unlock.job || item.unlock.skill;
        const task = tasks && tasks[name];
        return !!(task && Number.isFinite(task.level) && task.level >= item.unlock.level);
    }

    function upgradeCost(item, currentLevel) {
        if (!item || !Number.isInteger(currentLevel) || currentLevel < 0 || currentLevel >= MAX_UPGRADE) return null;
        return Math.round(item.cost * 1.6 * Math.pow(2, currentLevel));
    }

    function buy(game, id) {
        const item = LOOKUP[id];
        if (!item) return {ok:false, reason:"Unknown equipment."};
        if (!game || !game.equipment) return {ok:false, reason:"Equipment is not initialized."};
        if (Object.prototype.hasOwnProperty.call(game.equipment.owned, id)) return {ok:false, reason:"Already owned."};
        if (!unlocked(item, game.taskData)) return {ok:false, reason:"Unlock required: " + unlockText(item)};
        if (!Number.isFinite(game.coins) || game.coins < item.cost) return {ok:false, reason:"Insufficient funds."};
        game.coins -= item.cost;
        game.equipment.owned[id] = 0;
        if (!game.equipment.equipped[item.slot]) game.equipment.equipped[item.slot] = id;
        return {ok:true, reason:item.name + " purchased."};
    }

    function upgrade(game, id) {
        const item = LOOKUP[id];
        if (!item || !game || !game.equipment || !Object.prototype.hasOwnProperty.call(game.equipment.owned, id))
            return {ok:false, reason:"Purchase equipment before upgrading."};
        const level = game.equipment.owned[id];
        const cost = upgradeCost(item, level);
        if (cost === null) return {ok:false, reason:"Maximum upgrade level reached."};
        if (!Number.isFinite(game.coins) || game.coins < cost) return {ok:false, reason:"Insufficient funds to upgrade."};
        game.coins -= cost;
        game.equipment.owned[id] = level + 1;
        return {ok:true, reason:item.name + " upgraded to +" + (level + 1) + "."};
    }

    function equip(game, id) {
        const item = LOOKUP[id];
        if (!item || !game || !game.equipment ||
            !Object.prototype.hasOwnProperty.call(game.equipment.owned, id))
            return {ok:false, reason:"You do not own that equipment."};
        game.equipment.equipped[item.slot] = id;
        return {ok:true, reason:item.name + " equipped."};
    }

    function unequip(game, slot) {
        if (!SLOTS.includes(slot) || !game || !game.equipment) return {ok:false, reason:"Unknown slot."};
        if (!game.equipment.equipped[slot]) return {ok:false, reason:"Slot is already empty."};
        game.equipment.equipped[slot] = null;
        return {ok:true, reason:"Equipment unequipped."};
    }

    function multiplier(game, effect) {
        const equipment = game && game.equipment;
        if (!equipment || !isObject(equipment.equipped) || !isObject(equipment.owned)) return 1;
        let bonus = 0;
        for (const slot of SLOTS) {
            const item = LOOKUP[equipment.equipped[slot]];
            if (!item || item.slot !== slot || item.effect !== effect) continue;
            const level = equipment.owned[item.id];
            if (!Number.isInteger(level) || level < 0 || level > MAX_UPGRADE) continue;
            bonus += item.bonus + item.step * level;
        }
        return 1 + bonus;
    }

    root.ProgressKnightEquipment = Object.freeze({
        CATALOG:CATALOG, SLOTS:SLOTS, MAX_UPGRADE:MAX_UPGRADE,
        blankState:blankState, normalize:normalize, unlocked:unlocked, unlockText:unlockText,
        upgradeCost:upgradeCost, buy:buy, upgrade:upgrade, equip:equip,
        unequip:unequip, multiplier:multiplier,
    });
})(typeof window !== "undefined" ? window : globalThis);
