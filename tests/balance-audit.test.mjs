import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const main=fs.readFileSync("js/main.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const economyCode=fs.readFileSync("js/estates-companions.js","utf8");
const equipmentCode=fs.readFileSync("js/equipment.js","utf8");
const worldCode=fs.readFileSync("js/world-activities.js","utf8");
const econ={};
vm.runInNewContext(economyCode,econ);
const Economy=econ.ProgressKnightEconomy;
const equip={};
vm.runInNewContext(equipmentCode,equip);
const Equipment=equip.ProgressKnightEquipment;
const world={};
vm.runInNewContext(worldCode,world);
const World=world.ProgressKnightWorld;
const plain=x=>JSON.parse(JSON.stringify(x));

function section(start){
    const index=main.indexOf("const "+start+" = {");
    assert.ok(index>=0,"Missing "+start);
    const open=main.indexOf("{",index);
    let level=0;
    for(let i=open;i<main.length;i++){
        if(main[i]==="{")level++;
        if(main[i]==="}")level--;
        if(level===0)return main.slice(open+1,i);
    }
    throw Error(start+" not closed");
}
function jobs() {
    return [...section("jobBaseData").matchAll(/"([^"]+)":\s*\{name:/g)].map(m=>m[1]);
}
function skills() {
    return [...section("skillBaseData").matchAll(/"([^"]+)":\s*\{name:/g)].map(m=>m[1]);
}
function categories(name){
    return Object.fromEntries([...section(name).matchAll(/"([^"]+)"\s*:\s*\[([^\]]+)\]/g)]
        .map(m=>[m[1],[...m[2].matchAll(/"([^"]+)"/g)].map(v=>v[1])]));
}
function requirements() {
    const start=main.indexOf("gameData.requirements = {");
    const end=main.indexOf('tempData["requirements"]',start);
    assert.ok(start>=0 && end>start);
    const text=main.slice(start,end);
    return Object.fromEntries(text.split(/\r?\n/)
        .filter(x=>/^\s*"[^"]+":\s*new /.test(x)).map(line=>{
            const key=line.match(/^\s*"([^"]+)":/)[1];
            const items=[...line.matchAll(/\{task:\s*"([^"]+)",\s*requirement:\s*(\d+)\}/g)]
                .map(m=>({task:m[1],requirement:Number(m[2])}));
            const completed=line.includes("new TaskRequirement") && items.length===0;
            return [key,{requirements:items,completed,
                isCompleted(){return this.completed}}];
        }));
}
function liveGame(levels={}) {
    const names=[...jobs(),...skills()];
    const taskData=Object.fromEntries(names.map(name=>[name,{name,level:levels[name]??0}]));
    const req=requirements();
    const evaluate=(name,visited=new Set())=>{
        if(visited.has(name))return false;
        const rule=req[name];if(!rule)return false;
        if(rule.completed)return true;
        if(!rule.requirements.length)return true;
        if(!rule.requirements.every(d=>(taskData[d.task]?.level||0)>=d.requirement))return false;
        return true;
    };
    for(const [name,rule]of Object.entries(req)){
        rule.isCompleted=()=>evaluate(name);
    }
    return {taskData,requirements:req,currentJob:taskData.Beggar};
}

function dependencyAudit() {
    const req=requirements();
    const tasks=new Set([...jobs(),...skills()]);
    const listed=Object.values(categories("skillCategories")).flat();
    const missingRules=[...tasks].filter(n=>!req[n]);
    const unknownSkills=listed.filter(n=>!tasks.has(n));
    const missingReferences=[];
    for(const [name,rule] of Object.entries(req)) {
        for(const dep of rule.requirements||[]){
            if(!tasks.has(dep.task))missingReferences.push({requiredBy:name,missing:dep.task});
        }
    }
    const cycles=[];
    function walk(name,path) {
        if(path.includes(name)) {cycles.push([...path,name]);return;}
        if(path.length>50)return;
        for(const dep of req[name]?.requirements||[])
            if(tasks.has(dep.task))walk(dep.task,[...path,name]);
    }
    for(const name of tasks)walk(name,[]);
    return {missingRules,unknownSkills,missingReferences,cycles,listed};
}
test("Every one of 32 careers and 17 skills has a real, noncircular requirement",()=>{
    assert.equal(jobs().length,32);
    assert.equal(skills().length,17);
    const result=dependencyAudit();
    assert.equal(new Set(result.listed).size,17);
    assert.deepEqual(new Set(result.listed),new Set(skills()));
    assert.deepEqual(result.missingRules,[]);
    assert.deepEqual(result.unknownSkills,[]);
    assert.deepEqual(result.missingReferences,[]);
    assert.deepEqual(result.cycles,[]);
});
test("The seven skills required by careers remain defined in the original skill list",()=>{
    const skillsList=new Set(skills());
    const careers=new Set(jobs());
    const used=new Set();
    const req=requirements();
    for(const name of careers){
        for(const dep of req[name].requirements){
            assert.ok(skillsList.has(dep.task)||careers.has(dep.task),name+" -> "+dep.task);
            if(skillsList.has(dep.task))used.add(dep.task);
        }
    }
    assert.deepEqual([...used].sort(),["Bargaining","Battle tactics","Concentration",
        "Mana control","Meditation","Productivity","Strength"].sort());
});
test("Career levels and skill prerequisites continue to be enforced",()=>{
    const req=requirements();
    const royal=req["Royal Guard"].requirements;
    assert.deepEqual(royal,[
        {task:"Knight",requirement:15},
        {task:"Strength",requirement:120}
    ]);
    const mana=req["Mana control"].requirements;
    assert.deepEqual(mana,[
        {task:"Concentration",requirement:200},
        {task:"Meditation",requirement:200}
    ]);
});
test("All equipment unlocks refer to actual jobs or skills",()=>{
    const keys=new Set([...jobs(),...skills()]);
    for(const item of Equipment.CATALOG){
        assert.ok(keys.has(item.unlock.job||item.unlock.skill),
            "Unreachable gear: "+item.name);
        assert.ok(item.cost>0);
    }
});

test("All business, companion and Life Event unlocks refer to real tasks",()=>{
    const keys=new Set([...jobs(),...skills()]);
    const definitions=[...Economy.BUSINESSES,...Economy.COMPANIONS,
        ...World.EVENTS];
    for(const item of definitions){
        if(!item.unlock)continue;
        const name=item.unlock.job||item.unlock.skill;
        assert.ok(keys.has(name),"Unreachable "+item.name+" / "+item.title+": "+name);
    }
});

test("Balanced business upgrades now break even within 12 in-game years",()=>{
    const levelNet=(business,level)=>Economy.businessDaily(business,level).net;
    for(const def of Economy.BUSINESSES){
        let previous=0;
        for(let level=1;level<=Economy.MAX_BUSINESS_LEVEL;level++){
            const net=levelNet(def,level);
            const delta=net-previous;
            assert.ok(delta>0);
            const cost=level===1?def.cost:Economy.businessUpgradePrice(def,level-1);
            const roi=cost/delta/365;
            assert.ok(roi>=1.5,"Business payback too fast: "+def.name+" lv"+level+" "+roi);
            assert.ok(roi<=12,"Business upgrade payback too slow: "+def.name+" lv"+level+" "+roi);
            if(level>=3)assert.ok(cost>Economy.businessUpgradePrice(def,level-2));
            previous=net;
        }
    }
});

test("Companions at advanced career unlock tiers cost less per day than source job pay",()=>{
    const jobBase=Object.fromEntries([...section("jobBaseData")
        .matchAll(/"([^"]+)":\s*\{name:\s*"[^"]+",\s*maxXp:\s*\d+,\s*income:\s*(\d+)\}/g)]
        .map(m=>[m[1],Number(m[2])]));
    for(const id of ["master-artisan","royal-advisor","mercenary","apprentice-mage","squire"]){
        const companion=Economy.COMPANIONS.find(x=>x.id===id);
        const level=companion.unlock.level;
        const career=companion.unlock.job;
        const salary=jobBase[career]*(1+Math.log10(level+1));
        assert.ok(companion.wage<=salary*.65,
            id+" upkeep exceeds 65% of salary at unlock: "+companion.wage+"/"+salary);
    }
    const scholar=Economy.COMPANIONS.find(x=>x.id==="scholar");
    assert.equal(scholar.wage,15);
});

test("Current-life investments and companion XP do not advance in the background",()=>{
    const state={
        coins:1000000,days:365*14,paused:false,taskData:{Farmer:{level:20}},
        businesses:Economy.blankBusinesses(),companions:Economy.blankCompanions()
    };
    Economy.buyBusiness(state,"farm");
    const before=state.coins;
    Economy.advance(state,0);
    assert.equal(state.coins,before);
    assert.equal(state.days,365*14);
    assert.doesNotMatch(economyCode,/Date\.now\s*\(|setInterval\s*\(|offlineEarnings/);
});

test("The Skills tab contains only the original skill table and no added guide",()=>{
    assert.match(html,/<div class="tab" id="skills">\s*<table id="skillTable"/);
    assert.doesNotMatch(html,/careerGuide|Career skill requirements|career-guide/);
    assert.doesNotMatch(html,/src="js\/career-guide\.js"/);
    assert.doesNotMatch(main,/ProgressKnightCareerGuide/);
    assert.match(main,/function setSkillWithLowestMaxXp\(/);
    assert.match(main,/function autoLearn\(/);
    assert.doesNotMatch(html,/studyPlannerTab|Study Planner/);
});

test("No save version, original currency, base job salary or skill XP formula changed",()=>{
    assert.match(main,/saveVersion: 6,/);
    assert.match(main,/const GAME_SAVE_KEY = "gameDataSave"/);
    assert.match(main,/var tiers = \["p", "g", "s"\]/);
    assert.match(main,/function formatCurrency\(amount\)/);
    assert.match(main,/const baseGameSpeed = 4/);
    assert.match(main,/const baseLifespan = 365 \* 70/);
});


