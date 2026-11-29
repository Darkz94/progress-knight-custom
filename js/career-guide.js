/* Career requirement guide — reflects the actual live job/skill rules.
 * No separate requirements list, saved planner, new skills or offline logic.
 */
(function(root) {
    "use strict";

    function entries(game,career,skillNames) {
        const rule=game&&game.requirements&&game.requirements[career];
        if(!rule || !Array.isArray(rule.requirements))return [];
        return rule.requirements.filter(item=>item && typeof item.task==="string").map(item=>{
            const task=game.taskData&&game.taskData[item.task];
            const skill=skillNames.includes(item.task);
            const ownRule=game.requirements[item.task];
            const current=task && Number.isFinite(task.level) ? task.level : 0;
            const unlocked=!!(ownRule && ownRule.isCompleted());
            return {
                name:item.task,required:item.requirement,current,
                isSkill:skill,ready:current>=item.requirement,
                unlocked,exists:!!task,
                unlockRequirements:skill && !unlocked && ownRule && Array.isArray(ownRule.requirements) ?
                    ownRule.requirements.filter(r=>r && typeof r.task==="string").map(r=>({
                        name:r.task,required:r.requirement,
                        current:game.taskData[r.task] && Number.isFinite(game.taskData[r.task].level) ?
                            game.taskData[r.task].level:0
                    })) : [],
            };
        });
    }

    function audit(tasks,categories,requirements) {
        const names=new Set(Object.keys(tasks||{}));
        const skills=new Set(Object.values(categories||{}).flat());
        const missingReferences=[];
        const missingSkills=[];
        const unknownSkills=[...skills].filter(x=>!names.has(x));
        const missingRules=[];
        for(const name of names) {
            const rule=requirements&&requirements[name];
            if(!rule){missingRules.push(name);continue;}
            for(const dep of rule.requirements||[]){
                if(dep && dep.task && !names.has(dep.task))
                    missingReferences.push({requiredBy:name,missing:dep.task});
            }
        }
        for(const skill of skills) {
            if(!requirements || !requirements[skill])missingSkills.push(skill);
        }
        const cyclePaths=[];
        const finished=new Set();
        function scan(name,chain) {
            if(chain.includes(name)){
                cyclePaths.push([...chain.slice(chain.indexOf(name)),name]);
                return;
            }
            if(finished.has(name))return;
            for(const dep of requirements&&requirements[name]&&requirements[name].requirements||[]){
                if(dep.task && names.has(dep.task))scan(dep.task,[...chain,name]);
            }
            finished.add(name);
        }
        for(const name of names)scan(name,[]);
        return {missingReferences,missingSkills,unknownSkills,missingRules,cyclePaths};
    }

    function node(tag,cls,label) {
        const el=document.createElement(tag);
        if(cls)el.className=cls;
        if(label!==undefined)el.textContent=String(label);
        return el;
    }
    function skillNames() { return Object.values(skillCategories).flat(); }

    function mount() {
        const select=document.getElementById("careerGuideSelect");
        if(!select)return;
        select.replaceChildren();
        const known=skillNames();
        // Choose a useful initial career rather than an already-unlocked Beggar.
        let next=null;
        for(const [group,names] of Object.entries(jobCategories)){
            const optgroup=node("optgroup");
            optgroup.label=group;
            for(const name of names){
                const opt=node("option",null,name);
                opt.value=name;
                optgroup.appendChild(opt);
                if(!next && entries(gameData,name,known).some(r=>r.isSkill && !r.ready))
                    next=name;
            }
            select.appendChild(optgroup);
        }
        select.value=next||gameData.currentJob.name;
        select.addEventListener("change",render);
        render();
    }

    function train(skillName) {
        const task=gameData.taskData&&gameData.taskData[skillName];
        const rule=gameData.requirements&&gameData.requirements[skillName];
        const status=document.getElementById("careerGuideStatus");
        if(!skillNames().includes(skillName)||!task||!rule||!rule.isCompleted()){
            if(status)status.textContent=skillName+" is locked. Complete the listed unlock requirements first.";
            return false;
        }
        // Manual choice must stick even when Auto-learn was previously on.
        const wasAutomatic=autoLearnElement.checked;
        if(wasAutomatic) {
            autoLearnElement.checked=false;
            try {localStorage.setItem("pk-auto-learn","false")}catch(error){}
        }
        gameData.currentSkill=task;
        saveGameData();
        if(status)status.textContent="Training "+skillName+
            (wasAutomatic?" · Auto-learn switched off for manual training.":".");
        render();
        return true;
    }

    function render() {
        const select=document.getElementById("careerGuideSelect");
        const holder=document.getElementById("careerGuideRequirements");
        if(!select||!holder)return;
        const chosen=select.value;
        const requirements=entries(gameData,chosen,skillNames());
        holder.replaceChildren();
        if(!requirements.length) {
            holder.appendChild(node("p","career-guide-empty",
                chosen+" has no additional level requirements. You can select it when unlocked."));
            return;
        }
        let satisfied=0;
        for(const requirement of requirements){
            const card=node("div","career-requirement"+(requirement.ready?" requirement-ready":""));
            const head=node("div","career-requirement-heading");
            head.appendChild(node("strong",null,
                (requirement.isSkill?"📘 ":"💼 ")+requirement.name));
            head.appendChild(node("span","career-level",
                requirement.current.toLocaleString()+"/"+requirement.required.toLocaleString()));
            card.appendChild(head);
            if(requirement.ready)satisfied++;
            card.appendChild(node("p","career-requirement-state",
                requirement.ready?"✓ Requirement met":
                requirement.unlocked?"Available to train":
                "🔒 Locked — complete the following first"));
            if(!requirement.ready && !requirement.unlocked && requirement.unlockRequirements.length){
                const ul=node("ul","career-unlock-list");
                for(const prereq of requirement.unlockRequirements){
                    const li=node("li",null,prereq.name+" level "+
                        prereq.current.toLocaleString()+"/"+prereq.required.toLocaleString());
                    ul.appendChild(li);
                }
                card.appendChild(ul);
            }
            if(requirement.isSkill && !requirement.ready && requirement.unlocked) {
                const button=node("button","w3-button button career-train","Train "+requirement.name);
                button.type="button";
                button.addEventListener("click",function(){train(requirement.name)});
                card.appendChild(button);
            }
            holder.appendChild(card);
        }
        const summary=node("p","career-guide-progress",
            chosen+" requirements: "+satisfied+"/"+requirements.length+" met.");
        holder.prepend(summary);
    }

    root.ProgressKnightCareerGuide=Object.freeze({entries,audit,mount,render,train});
})(typeof window!=="undefined"?window:globalThis);
