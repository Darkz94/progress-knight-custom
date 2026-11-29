/* Progress Knight Custom — save migration support.
 * Keep this file independent of DOM, game ticks, and elapsed real-world time.
 * Saves remain stored under the original `gameDataSave` key.
 */
(function(root) {
    "use strict";

    const CURRENT_VERSION = 6;

    function isRecord(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function getSaveVersion(raw) {
        if (!isRecord(raw)) throw new Error("Save data must be an object.");
        if (!Object.prototype.hasOwnProperty.call(raw, "saveVersion")) return 0;
        if (!Number.isInteger(raw.saveVersion) || raw.saveVersion < 0) {
            throw new Error("Unrecognized save version.");
        }
        if (raw.saveVersion > CURRENT_VERSION) {
            throw new Error("This save was created by a newer version of Progress Knight.");
        }
        return raw.saveVersion;
    }

    function validLevel(value, fallback) {
        return Number.isFinite(value) && value >= 0 ? value : fallback;
    }

    function mergeTasks(saved, defaults) {
        const result = {};
        for (const name of Object.keys(defaults)) {
            const original = defaults[name];
            const old = saved[name];
            // Ignore obsolete or malformed records; never remove another valid task.
            if (old !== undefined && (!isRecord(old) || old.name !== name)) {
                throw new Error("Damaged saved task record: " + name);
            }
            const oldTask = old === undefined ? {} : old;
            for (const field of ["level", "maxLevel", "xp"]) {
                if (Object.prototype.hasOwnProperty.call(oldTask, field) &&
                    (!Number.isFinite(oldTask[field]) || oldTask[field] < 0)) {
                    throw new Error("Damaged saved task " + field + ": " + name);
                }
            }
            result[name] = Object.assign({}, original, oldTask, {
                name: name,
                baseData: original.baseData,
                id: original.id,
                level: validLevel(oldTask.level, original.level),
                maxLevel: validLevel(oldTask.maxLevel, original.maxLevel),
                xp: validLevel(oldTask.xp, original.xp),
                xpMultipliers: [],
            });
            if (original.incomeMultipliers) result[name].incomeMultipliers = [];
        }
        return result;
    }

    function mergeItems(saved, defaults) {
        const result = {};
        for (const name of Object.keys(defaults)) {
            const original = defaults[name];
            const old = saved[name];
            if (old !== undefined && (!isRecord(old) || old.name !== name)) {
                throw new Error("Damaged saved item record: " + name);
            }
            const oldItem = old === undefined ? {} : old;
            result[name] = Object.assign({}, original, oldItem, {
                name: name,
                baseData: original.baseData,
                id: original.id,
                expenseMultipliers: [],
            });
        }
        return result;
    }

    function mergeRequirements(saved, defaults) {
        const result = {};
        for (const name of Object.keys(defaults)) {
            const original = defaults[name];
            const old = saved[name];
            result[name] = {
                type: original.type,
                completed: isRecord(old) && old.type === original.type && old.completed === true,
                // Requirements are always sourced from current game rules.
                requirements: original.requirements,
                elements: original.elements,
            };
        }
        return result;
    }


    function mergeStudyPlanner(saved, defaults) {
        const old = isRecord(saved) ? saved : {};
        const entries = isRecord(old.entries) ? old.entries : {};
        const result = { enabled: old.enabled === true, entries: {} };
        for (const name of Object.keys(defaults.taskData)) {
            const task = defaults.taskData[name];
            if (Object.prototype.hasOwnProperty.call(task, "incomeMultipliers")) continue;
            const value = isRecord(entries[name]) ? entries[name] : {};
            result.entries[name] = {
                priority: Number.isInteger(value.priority) && value.priority >= 0 && value.priority <= 2 ? value.priority : 1,
                target: Number.isInteger(value.target) && value.target >= 0 && value.target <= 100000 ? value.target : 0,
                skipped: value.skipped === true,
            };
        }
        return result;
    }

    function mergeAchievements(saved) {
        const completed = {};
        const old = isRecord(saved) && isRecord(saved.completed) ? saved.completed : {};
        // Preserve valid achievement IDs. Unknown IDs have no associated reward or score.
        for (const name of Object.keys(old)) {
            if (/^[a-z0-9-]{1,64}$/.test(name) && old[name] === true) completed[name] = true;
        }
        return { completed: completed };
    }

    function mergeEquipment(saved) {
        // Equipment IDs and upgrade levels are plain data, not serialized objects.
        // Detailed catalog validation happens in ProgressKnightEquipment.normalize.
        const source = isRecord(saved) ? saved : {};
        const owned = isRecord(source.owned) ? source.owned : {};
        const equipped = isRecord(source.equipped) ? source.equipped : {};
        const result = { owned:{}, equipped:{ weapon:null, armour:null, tool:null, accessory:null } };
        for (const id of Object.keys(owned)) {
            if (/^[a-z0-9-]{1,80}$/.test(id) &&
                Number.isInteger(owned[id]) && owned[id] >= 0 && owned[id] <= 5) result.owned[id] = owned[id];
        }
        for (const slot of Object.keys(result.equipped)) {
            const id = equipped[slot];
            if (typeof id === "string" && Object.prototype.hasOwnProperty.call(result.owned,id))
                result.equipped[slot] = id;
        }
        return result;
    }

    function mergeContracts(saved) {
        const source = isRecord(saved) ? saved : {};
        return {
            // Catalog IDs and all goal counters are strictly normalized by
            // ProgressKnightWorld.prepare() after migration / load.
            active: Array.isArray(source.active) ? source.active.slice(0, 3) : [],
            completed: Array.isArray(source.completed) ? source.completed.slice(0, 256) : [],
            lifetimeCompleted: Number.isInteger(source.lifetimeCompleted) &&
                source.lifetimeCompleted >= 0 && source.lifetimeCompleted <= 1000000000 ?
                source.lifetimeCompleted : 0,
        };
    }

    function mergeLifeEvents(saved, day) {
        const source = isRecord(saved) ? saved : {};
        return {
            pending: isRecord(source.pending) ? {
                id: source.pending.id,
                ...(Number.isFinite(source.pending.incomePerDay) &&
                    source.pending.incomePerDay>=0 &&
                    source.pending.incomePerDay<=1000000000000 ?
                    {incomePerDay:source.pending.incomePerDay} : {})
            } : null,
            nextAtDay: Number.isFinite(source.nextAtDay) && source.nextAtDay > 0 ?
                source.nextAtDay : day + 270,
            lastEventId: typeof source.lastEventId === "string" ? source.lastEventId : null,
            boost: isRecord(source.boost) ? {
                type: source.boost.type,
                bonus: source.boost.bonus,
                untilDay: source.boost.untilDay,
            } : null,
            lifetimeResolved: Number.isInteger(source.lifetimeResolved) &&
                source.lifetimeResolved >= 0 && source.lifetimeResolved <= 1000000000 ?
                source.lifetimeResolved : 0,
        };
    }

    function mergeBusinesses(saved) {
        const src=isRecord(saved)?saved:{};
        const owned=isRecord(src.owned)?src.owned:{};
        const result={owned:{},lifetimeRevenue:0};
        const validIds=["farm","mine","workshop","tavern","trading-company"];
        for(const id of validIds) {
            const entry=owned[id];
            if(isRecord(entry) && Number.isInteger(entry.level) &&
                entry.level>=1 && entry.level<=4) {
                result.owned[id]={level:entry.level,active:entry.active===true};
            }
        }
        if(Number.isFinite(src.lifetimeRevenue) && src.lifetimeRevenue>=0 &&
            src.lifetimeRevenue<=Number.MAX_SAFE_INTEGER)
            result.lifetimeRevenue=src.lifetimeRevenue;
        return result;
    }

    function mergeCompanions(saved) {
        const src=isRecord(saved)?saved:{};
        const roster=isRecord(src.roster)?src.roster:{};
        const result={roster:{},lifetimeHired:0};
        const validIds=["squire","scholar","mercenary","apprentice-mage","master-artisan","royal-advisor"];
        for(const id of validIds) {
            const entry=roster[id];
            if(isRecord(entry) && Number.isInteger(entry.level) &&
                entry.level>=1 && entry.level<=5) {
                result.roster[id]={
                    level:entry.level,active:entry.active===true,
                    experience:Number.isFinite(entry.experience) && entry.experience>=0 &&
                        entry.experience<=Number.MAX_SAFE_INTEGER ? entry.experience : 0
                };
            }
        }
        if(Number.isInteger(src.lifetimeHired) && src.lifetimeHired>=0 &&
            src.lifetimeHired<=1000000000)result.lifetimeHired=src.lifetimeHired;
        return result;
    }

    function migrateSave(raw, defaults) {
        const fromVersion = getSaveVersion(raw);
        if (!isRecord(defaults) ||
            !isRecord(raw.taskData) ||
            !isRecord(raw.itemData) ||
            !isRecord(raw.requirements) ||
            !Number.isFinite(raw.coins) ||
            !Number.isFinite(raw.days) ||
            !isRecord(raw.currentJob) ||
            !isRecord(raw.currentSkill) ||
            !isRecord(raw.currentProperty) ||
            !Array.isArray(raw.currentMisc)) {
            throw new Error("Save data is incomplete or damaged.");
        }

        // Retain known and future extension fields at the root, not just original fields.
        const data = Object.assign({}, raw);
        for (const name of Object.keys(defaults)) {
            if (!Object.prototype.hasOwnProperty.call(data, name)) data[name] = defaults[name];
        }

        data.taskData = mergeTasks(raw.taskData, defaults.taskData);
        data.itemData = mergeItems(raw.itemData, defaults.itemData);
        data.requirements = mergeRequirements(raw.requirements, defaults.requirements);
        data.studyPlanner = mergeStudyPlanner(raw.studyPlanner, defaults);
        data.achievements = mergeAchievements(raw.achievements);
        data.equipment = mergeEquipment(raw.equipment);
        data.contracts = mergeContracts(raw.contracts);
        data.lifeEvents = mergeLifeEvents(raw.lifeEvents, raw.days);
        data.businesses = mergeBusinesses(raw.businesses);
        data.companions = mergeCompanions(raw.companions);
        // The new shop and talent states are validated against the real catalog
        // by ProgressKnightLegacyShop.prepare() after this migration. Old v5
        // players receive retroactive Talent points for Normal Rebirths.
        data.shopExpansion = isRecord(raw.shopExpansion) ? raw.shopExpansion : defaults.shopExpansion;
        data.rebirthTalents = isRecord(raw.rebirthTalents) ? raw.rebirthTalents : null;
        data.saveVersion = CURRENT_VERSION;

        return {
            data: data,
            fromVersion: fromVersion,
            upgraded: fromVersion < CURRENT_VERSION,
        };
    }

    root.ProgressKnightSaveMigrations = Object.freeze({
        CURRENT_VERSION: CURRENT_VERSION,
        getSaveVersion: getSaveVersion,
        migrateSave: migrateSave,
    });
})(typeof window !== "undefined" ? window : globalThis);
