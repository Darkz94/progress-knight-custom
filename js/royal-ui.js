/* Royal Command presentation. Career, skill, requirement and currency values
 * always come from the existing game state; no second progression model. */
(function () {
    "use strict";
    const $ = id => document.getElementById(id);
    const categories = Object.keys(jobCategories);
    let selectedCategory = categories.find(category => jobCategories[category].includes(gameData.currentJob.name)) || categories[0];
    let visibleKey = "";
    let skillKey = "";

    function node(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function percent(task) {
        const maximum = task.getMaxXp();
        return maximum > 0 ? Math.max(0, Math.min(100, task.xp / maximum * 100)) : 0;
    }

    function requirementItems(name) {
        const rule = gameData.requirements[name];
        return rule && Array.isArray(rule.requirements) ? rule.requirements.map(item => {
            const task = gameData.taskData[item.task];
            const evil = rule instanceof EvilRequirement;
            const current = task ? task.level : evil ? gameData.evil : 0;
            return {
                label: task ? item.task + " level " + item.requirement : evil ? "Evil " + item.requirement : "Requirement " + item.requirement,
                current: current,
                target: item.requirement,
                met: current >= item.requirement,
                skill: !!task && task instanceof Skill,
                name: item.task,
            };
        }) : [];
    }

    function available(name) {
        const rule = gameData.requirements[name];
        return !!(rule && rule.isCompleted());
    }

    function nextLocked(category) {
        return jobCategories[category].find(name => !available(name));
    }

    function buildCategoryButtons() {
        const holder = $("royalCareerCategories");
        holder.replaceChildren();
        for (const category of categories) {
            const button = node("button", "", category);
            button.type = "button";
            button.setAttribute("aria-pressed", String(category === selectedCategory));
            button.addEventListener("click", () => {
                selectedCategory = category;
                for (const tab of holder.children) tab.setAttribute("aria-pressed", String(tab === button));
                visibleKey = "";
                skillKey = "";
                render();
            });
            holder.appendChild(button);
        }
    }

    function createCareerCard(name) {
        const card = node("article", "royal-career-card");
        card.dataset.job = name;
        const identity = node("div", "royal-card-name");
        identity.append(node("span", "royal-card-icon", selectedCategory === "Military" || selectedCategory === "Royal Vanguard" ? "♞" : selectedCategory.includes("Arcana") || selectedCategory.includes("Association") ? "✦" : "⚜"));
        const copy = node("div");
        copy.append(node("strong", "", name), node("small", "", available(name) ? "Career rank" : "Complete the requirements below"));
        identity.append(copy);
        const progress = node("div", "royal-card-level");
        progress.append(node("span", "royal-level-text"));
        const meter = node("div", "royal-card-meter");
        meter.append(node("span"));
        progress.append(meter);
        const income = node("div", "royal-card-income");
        const button = node("button", "royal-select");
        button.type = "button";
        button.addEventListener("click", () => { setTask(name); render(); });
        card.append(identity, progress, income, button);
        return card;
    }

    function renderCareers() {
        const firstLocked = nextLocked(selectedCategory);
        const names = jobCategories[selectedCategory].filter(name => available(name) || name === firstLocked);
        const key = selectedCategory + ":" + names.join("|");
        const holder = $("royalCareerList");
        if (key !== visibleKey) {
            holder.replaceChildren(...names.map(createCareerCard));
            visibleKey = key;
        }
        for (const card of holder.children) {
            const name = card.dataset.job;
            const task = gameData.taskData[name];
            const unlocked = available(name);
            const active = gameData.currentJob === task;
            card.classList.toggle("is-selected", active);
            card.classList.toggle("is-locked", !unlocked);
            card.querySelector(".royal-level-text").textContent = unlocked
                ? "Lv. " + task.level + " · " + format(Math.round(task.xp)) + " / " + format(task.getMaxXp()) + " XP"
                : "Locked";
            card.querySelector(".royal-card-meter span").style.width = unlocked ? percent(task) + "%" : "0%";
            card.querySelector(".royal-card-income").textContent = formatCurrency(task.getIncome());
            const button = card.querySelector(".royal-select");
            button.disabled = active || !unlocked;
            button.textContent = active ? "✓ Selected" : unlocked ? "Select Job" : "🔒 Locked";
        }
    }

    function renderGoals() {
        const name = nextLocked(selectedCategory);
        const unlock = $("royalNextUnlock");
        const goals = $("royalGoalsList");
        if (!name) {
            unlock.replaceChildren(node("h3", "", "✦ Career path complete"), node("p", "", "Every job in this path is unlocked."));
            goals.replaceChildren(node("div", "royal-goal is-met", "✓ All ranks unlocked in this path"));
            return [];
        }
        const items = requirementItems(name);
        unlock.replaceChildren(node("h3", "", "🔒 Next Unlock · " + name));
        const intro = node("p", "", "Complete these requirements to select " + name + ":");
        unlock.append(intro);
        goals.replaceChildren();
        for (const item of items) {
            const detail = item.label + " (" + item.current + "/" + item.target + ")";
            unlock.append(node("p", item.met ? "met" : "unmet", (item.met ? "✓ " : "□ ") + detail));
            const goal = node("div", "royal-goal" + (item.met ? " is-met" : ""));
            goal.append(node("span", "", item.met ? "☑" : "□"), node("div", "", detail));
            goals.append(goal);
        }
        if (!items.length) goals.append(node("div", "royal-goal", "Continue progressing to unlock this job."));
        return items;
    }

    function buildSkillCard(name) {
        const task = gameData.taskData[name];
        const card = node("article", "royal-skill-card");
        card.dataset.skill = name;
        const details = node("div");
        details.append(node("strong", "royal-skill-title"), node("small", "royal-skill-effect"));
        const meter = node("div", "royal-card-meter");
        meter.append(node("span"));
        details.append(meter);
        const button = node("button", "royal-skill-button");
        button.type = "button";
        button.addEventListener("click", () => { setTask(name); render(); });
        card.append(details, button);
        return card;
    }

    function renderSkills(items) {
        const relevant = items.filter(item => item.skill && available(item.name)).map(item => item.name);
        const candidates = [gameData.currentSkill.name, ...relevant,
            ...(selectedCategory === "Military" || selectedCategory === "Royal Vanguard" ? ["Strength", "Battle tactics"] : ["Concentration", "Productivity"]),
            ...Object.keys(skillBaseData)];
        const names = [...new Set(candidates)].filter(name => gameData.taskData[name] && available(name)).slice(0, 3);
        const key = names.join("|");
        const holder = $("royalSkillsList");
        if (key !== skillKey) {
            holder.replaceChildren(...names.map(buildSkillCard));
            skillKey = key;
        }
        for (const card of holder.children) {
            const task = gameData.taskData[card.dataset.skill];
            const active = gameData.currentSkill === task;
            card.classList.toggle("is-training", active);
            card.querySelector(".royal-skill-title").textContent = task.name + " · Lv. " + task.level;
            card.querySelector(".royal-skill-effect").textContent = task.getEffectDescription();
            card.querySelector(".royal-card-meter span").style.width = percent(task) + "%";
            const button = card.querySelector(".royal-skill-button");
            button.disabled = active;
            button.textContent = active ? "Training" : "Train";
        }
    }

    function buildFullSkillsPage() {
        const page = $("royalSkillsPage");
        for (const [category, names] of Object.entries(skillCategories)) {
            const group = node("section", "royal-skill-group");
            group.append(node("h3", "", "✦ " + category));
            const grid = node("div", "royal-skill-grid");
            for (const name of names) {
                const card = node("article", "royal-full-skill");
                card.dataset.skill = name;
                card.append(node("h4", "", name), node("p", "royal-full-effect"), node("p", "royal-full-level"));
                const meter = node("div", "royal-card-meter");
                meter.append(node("span"));
                card.append(meter, node("p", "royal-full-requirement"));
                const actions = node("div", "royal-skill-actions");
                const train = node("button", "royal-skill-button", "Train");
                train.type = "button";
                train.addEventListener("click", () => { if (available(name)) { setTask(name); render(); } });
                const skip = node("label", "royal-skip");
                const checkbox = node("input");
                checkbox.type = "checkbox";
                checkbox.addEventListener("change", () => {
                    const original = $("row " + name).querySelector(".skipSkill .checkbox");
                    original.checked = checkbox.checked;
                });
                skip.append(checkbox, node("span", "", "Skip auto-learn"));
                actions.append(train, skip);
                card.append(actions);
                grid.append(card);
            }
            group.append(grid);
            page.append(group);
        }
    }

    function renderFullSkillsPage() {
        for (const card of $("royalSkillsPage").querySelectorAll(".royal-full-skill")) {
            const name = card.dataset.skill;
            const task = gameData.taskData[name];
            const unlocked = available(name);
            const active = gameData.currentSkill === task;
            card.classList.toggle("is-locked", !unlocked);
            card.classList.toggle("is-training", active);
            card.querySelector(".royal-full-effect").textContent = task.getEffectDescription();
            card.querySelector(".royal-full-level").textContent = "Level " + task.level + " · " +
                format(Math.round(task.xp)) + " / " + format(task.getMaxXp()) + " XP";
            card.querySelector(".royal-card-meter span").style.width = percent(task) + "%";
            const req = requirementItems(name).filter(item => !item.met);
            card.querySelector(".royal-full-requirement").textContent = unlocked ? "" :
                "Requires " + req.map(item => item.label + " (" + item.current + "/" + item.target + ")").join(", ");
            const button = card.querySelector("button");
            button.disabled = !unlocked || active;
            button.textContent = unlocked ? active ? "Training" : "Train Skill" : "🔒 Locked";
            const skip = card.querySelector(".royal-skip");
            skip.hidden = !unlocked || !autoLearnElement.checked;
            skip.querySelector("input").checked = $("row " + name).querySelector(".skipSkill .checkbox").checked;
        }
    }

    function render() {
        if (!gameData.currentJob || !gameData.currentSkill) return;
        $("royalAge").textContent = "Age " + daysToYears(gameData.days) + " · Day " + getDay();
        $("royalCoins").textContent = formatCurrency(gameData.coins);
        $("royalPause").textContent = gameData.paused ? "▶ Play" : "Ⅱ Pause";
        $("royalCurrentJob").textContent = gameData.currentJob.name + " (Lv. " + gameData.currentJob.level + ")";
        $("royalCurrentSkill").textContent = gameData.currentSkill.name + " (Lv. " + gameData.currentSkill.level + ")";
        $("royalIncome").textContent = formatCurrency(getIncome());
        $("royalJobProgressLabel").textContent = percent(gameData.currentJob).toFixed(1) + "%";
        $("royalJobProgress").style.width = percent(gameData.currentJob) + "%";
        renderCareers();
        renderSkills(renderGoals());
        renderFullSkillsPage();
    }

    buildCategoryButtons();
    buildFullSkillsPage();
    render();
    setInterval(render, 700);
})();
