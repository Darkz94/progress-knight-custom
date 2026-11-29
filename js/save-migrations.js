/* Progress Knight Custom — save migration support.
 * Keep this file independent of DOM, game ticks, and elapsed real-world time.
 * Saves remain stored under the original `gameDataSave` key.
 */
(function(root) {
    "use strict";

    const CURRENT_VERSION = 1;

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
