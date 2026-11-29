/* Progress Knight Custom — pure progression systems.
 * No DOM access, timers, wall-clock time, or offline catch-up.
 */
(function(root) {
    "use strict";

    const PRIORITY = Object.freeze({ LOW: 0, NORMAL: 1, HIGH: 2 });
    const MAX_TARGET = 100000;

    function safeEntry(candidate) {
        const entry = candidate && typeof candidate === "object" && !Array.isArray(candidate) ? candidate : {};
        const priority = Number.isInteger(entry.priority) && entry.priority >= 0 && entry.priority <= 2 ?
            entry.priority : PRIORITY.NORMAL;
        const target = Number.isInteger(entry.target) && entry.target >= 0 && entry.target <= MAX_TARGET ?
            entry.target : 0;
        return { priority: priority, target: target, skipped: entry.skipped === true };
    }

    function normalizePlanner(raw, skillNames) {
        const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
        const entries = source.entries && typeof source.entries === "object" && !Array.isArray(source.entries) ? source.entries : {};
        const normalized = { enabled: source.enabled === true, entries: {} };
        for (const name of skillNames) normalized.entries[name] = safeEntry(entries[name]);
        return normalized;
    }

    function pickSkill(planner, candidates) {
        if (!planner || planner.enabled !== true || !Array.isArray(candidates)) return null;
        const eligible = candidates.filter(function(skill) {
            if (!skill || !skill.unlocked || skill.skipped) return false;
            const entry = safeEntry(planner.entries && planner.entries[skill.name]);
            return !entry.skipped && (entry.target === 0 || skill.level < entry.target);
        });
        eligible.sort(function(a, b) {
            const aa = safeEntry(planner.entries && planner.entries[a.name]);
            const bb = safeEntry(planner.entries && planner.entries[b.name]);
            // Highest priority first, then help the lowest-level skill.
            return bb.priority - aa.priority || a.level - b.level || a.name.localeCompare(b.name);
        });
        return eligible.length ? eligible[0].name : null;
    }

    const ACHIEVEMENTS = Object.freeze([
        { id: "beggar-10", title: "First Steps", description: "Reach Beggar level 10", tier: "Bronze", kind: "job", name: "Beggar", goal: 10 },
        { id: "farmer-10", title: "Working the Land", description: "Reach Farmer level 10", tier: "Bronze", kind: "job", name: "Farmer", goal: 10 },
        { id: "coins-100", title: "Pocket Change", description: "Hold 100 coins", tier: "Bronze", kind: "coins", goal: 100 },
        { id: "concentration-50", title: "Clear Mind", description: "Reach Concentration level 50", tier: "Silver", kind: "skill", name: "Concentration", goal: 50 },
        { id: "strength-50", title: "Well Trained", description: "Reach Strength level 50", tier: "Silver", kind: "skill", name: "Strength", goal: 50 },
        { id: "coins-10000", title: "Comfortable Living", description: "Hold 10,000 coins", tier: "Silver", kind: "coins", goal: 10000 },
        { id: "blacksmith-25", title: "Master of the Forge", description: "Reach Blacksmith level 25", tier: "Gold", kind: "job", name: "Blacksmith", goal: 25 },
        { id: "knight-1", title: "Knighted", description: "Work as a Knight", tier: "Gold", kind: "job", name: "Knight", goal: 1 },
        { id: "mage-1", title: "Master of Mana", description: "Work as a Mage", tier: "Gold", kind: "job", name: "Mage", goal: 1 },
        { id: "coins-1000000", title: "A Fortune", description: "Hold 1,000,000 coins", tier: "Gold", kind: "coins", goal: 1000000 },
        { id: "age-100", title: "Centenarian", description: "Live to age 100", tier: "Gold", kind: "age", goal: 100 },
        { id: "rebirth-1", title: "Another Beginning", description: "Rebirth for the first time", tier: "Silver", kind: "rebirth", goal: 1 },
        { id: "rebirth-10", title: "Old Soul", description: "Complete 10 rebirths", tier: "Legendary", kind: "rebirth", goal: 10 },
        { id: "evil-1", title: "Dark Awakening", description: "Earn 1 evil", tier: "Silver", kind: "evil", goal: 1 },
        { id: "evil-100", title: "Demonic Power", description: "Earn 100 evil", tier: "Legendary", kind: "evil", goal: 100 },
        { id: "age-200", title: "Beyond Time", description: "Live to age 200", tier: "Legendary", kind: "age", goal: 200 },
    ]);

    const TIER_POINTS = Object.freeze({ Bronze: 10, Silver: 25, Gold: 50, Legendary: 100 });

    function getProgress(game, definition) {
        let value = 0;
        switch (definition.kind) {
            case "coins": value = game.coins; break;
            case "age": value = Math.floor(game.days / 365); break;
            case "rebirth": value = (game.rebirthOneCount || 0) + (game.rebirthTwoCount || 0); break;
            case "evil": value = game.evil; break;
            case "job":
            case "skill": {
                const task = game.taskData && game.taskData[definition.name];
                if (task) value = Math.max(task.level || 0, task.maxLevel || 0);
                break;
            }
        }
        return { value: Number.isFinite(value) ? Math.max(0, value) : 0, goal: definition.goal };
    }

    function check(game) {
        if (!game.achievements || typeof game.achievements !== "object") game.achievements = { completed: {} };
        if (!game.achievements.completed || typeof game.achievements.completed !== "object" ||
            Array.isArray(game.achievements.completed)) game.achievements.completed = {};
        const unlocked = [];
        for (const achievement of ACHIEVEMENTS) {
            if (game.achievements.completed[achievement.id] === true) continue;
            if (getProgress(game, achievement).value >= achievement.goal) {
                game.achievements.completed[achievement.id] = true;
                unlocked.push(achievement);
            }
        }
        return unlocked;
    }

    function summary(game) {
        const completed = game.achievements && game.achievements.completed || {};
        const unlocked = ACHIEVEMENTS.filter(function(a) { return completed[a.id] === true; });
        const points = unlocked.reduce(function(total, a) { return total + TIER_POINTS[a.tier]; }, 0);
        const title = points >= 500 ? "Legendary Hero" : points >= 250 ? "Veteran" :
            points >= 100 ? "Adventurer" : points >= 25 ? "Apprentice" : "Newcomer";
        return { count: unlocked.length, total: ACHIEVEMENTS.length, points: points, title: title };
    }

    root.ProgressKnightFeatures = Object.freeze({
        StudyPlanner: Object.freeze({ PRIORITY: PRIORITY, MAX_TARGET: MAX_TARGET,
            normalize: normalizePlanner, safeEntry: safeEntry, pickSkill: pickSkill }),
        Achievements: Object.freeze({ DEFINITIONS: ACHIEVEMENTS, TIER_POINTS: TIER_POINTS,
            getProgress: getProgress, check: check, summary: summary }),
    });
})(typeof window !== "undefined" ? window : globalThis);
