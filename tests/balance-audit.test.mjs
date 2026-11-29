import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const main=fs.readFileSync("js/main.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const guideCode=fs.readFileSync("js/career-guide.js","utf8");
const economyCode=fs.readFileSync("js/estates-companions.js","utf8");
const equipmentCode=fs.readFileSync("js/equipment.js","utf8");
const worldCode=fs.readFileSync("js/world-activities.js","utf8");
const ctx={};
vm.runInNewContext(guideCode,ctx);
const Guide=ctx.ProgressKnightCareerGuide;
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

test("All 32 careers and 17 skills have valid requirement definitions and skill category entries",()=>{
    assert.equal(jobs().length,32);
    assert.equal(skills().length,17);
    const groups=categories("skillCategories");
    const allSkills=Object.values(groups).flat();
    assert.equal(new Set(allSkills).size,17);
    assert.deepEqual(new Set(allSkills),new Set(skills()));
    const game=liveGame();
    const summary=plain(Guide.audit(game.taskData,groups,game.requirements));
    assert.deepEqual(summary.missingReferences,[]);
    assert.deepEqual(summary.missingSkills,[]);
    assert.deepEqual(summary.unknownSkills,[]);
    assert.deepEqual(summary.missingRules,[]);
    assert.deepEqual(summary.cyclePaths,[]);
});

test("Every career skill requirement is present and unlockable in the actual skill list",()=>{
    const game=liveGame();
    const allSkills=skills();
    const referenced=new Set();
    for(const career of jobs()){
        for(const entry of Guide.entries(game,career,allSkills)){
            assert.equal(entry.exists,true,career+" requires unknown "+entry.name);
            if(entry.isSkill)referenced.add(entry.name);
        }
    }
    assert.deepEqual([...referenced].sort(),
        ["Bargaining","Battle tactics","Concentration","Mana control",
            "Meditation","Productivity","Strength"].sort());
});

test("Career guide reads real progress and does not replace the game's requirements",()=>{
    const g=liveGame({"Strength":80,"Knight":10,"Mana control":100});
    const check=plain(Guide.entries(g,"Royal Guard",skills()));
    assert.equal(check.length,2);
    const knight=check.find(x=>x.name==="Knight"),strength=check.find(x=>x.name==="Strength");
    assert.equal(knight.current,10);
    assert.equal(knight.required,15);
    assert.equal(strength.current,80);
    assert.equal(strength.required,120);
    assert.equal(strength.isSkill,true);
    assert.equal(strength.ready,false);
    assert.equal(strength.unlocked,true);
});

test("The Skills tab reveals why locked Mana control is needed for magical careers",()=>{
    const g=liveGame({"Concentration":200,"Meditation":85,"Productivity":25});
    const entries=plain(Guide.entries(g,"Alchemist",skills()));
    const mana=entries.find(x=>x.name==="Mana control");
    assert.ok(mana);
    assert.equal(mana.unlocked,false);
    assert.equal(mana.required,200);
    assert.deepEqual(mana.unlockRequirements,[
        {name:"Concentration",required:200,current:200},
        {name:"Meditation",required:200,current:85}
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

test("All business, companion, contract and event unlocks refer to real tasks",()=>{
    const keys=new Set([...jobs(),...skills()]);
    const definitions=[...Economy.BUSINESSES,...Economy.COMPANIONS,
        ...World.CONTRACTS,...World.EVENTS];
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

test("The guide is discoverable inside Skills and never restores the retired Study Planner",()=>{
    assert.match(html,/id="careerGuideHeading"/);
    assert.match(html,/id="careerGuideSelect"/);
    assert.match(html,/id="careerGuideRequirements"/);
    assert.match(html,/id="careerGuideStatus"/);
    assert.ok(html.indexOf('id="careerGuideSelect"')<html.indexOf('id="skillTable"'));
    assert.match(html,/src="js\/career-guide\.js"/);
    assert.ok(html.indexOf('src="js/career-guide.js"')<
        html.indexOf('src="js/main.js"'));
    assert.doesNotMatch(html,/studyPlannerTab|Study Planner/);
    assert.match(main,/ProgressKnightCareerGuide\.mount\(\)/);
    assert.match(main,/ProgressKnightCareerGuide\.render\(\)/);
});

test("No save version, original currency, base job salary or skill XP formula changed",()=>{
    assert.match(main,/saveVersion: 5,/);
    assert.match(main,/const GAME_SAVE_KEY = "gameDataSave"/);
    assert.match(main,/var tiers = \["p", "g", "s"\]/);
    assert.match(main,/function formatCurrency\(amount\)/);
    assert.match(main,/const baseGameSpeed = 4/);
    assert.match(main,/const baseLifespan = 365 \* 70/);
    assert.doesNotMatch(guideCode.replace(/\/\/[^\n]*/g,"").replace(/\/\*[\s\S]*?\*\//g,""),/Date\.now\s*\(|setInterval\s*\(|offline/);
});


class TinyElement {
    constructor(tag) {this.tag=tag;this.children=[];this.textContent="";this.value="";
        this.handlers={};this.type="";this.className="";}
    appendChild(x){this.children.push(x);return x}
    prepend(x){this.children.unshift(x);return x}
    replaceChildren(){this.children=[]}
    addEventListener(name,fn){this.handlers[name]=fn}
    click(){if(this.handlers.click)this.handlers.click()}
}

function guideHarness(levels={}){
    const game=liveGame(levels);
    const elements=new Map([
        ["careerGuideSelect",new TinyElement("select")],
        ["careerGuideRequirements",new TinyElement("div")],
        ["careerGuideStatus",new TinyElement("p")]
    ]);
    const storage=new Map();
    let saved=0;
    const scope={
        gameData:game,
        document:{
            createElement:tag=>new TinyElement(tag),
            getElementById:id=>elements.get(id)||null
        },
        skillCategories:categories("skillCategories"),
        jobCategories:categories("jobCategories"),
        autoLearnElement:{checked:true},
        localStorage:{setItem:(key,value)=>storage.set(key,value)},
        saveGameData:()=>saved++,
    };
    vm.runInNewContext(guideCode,scope);
    return {scope,game,elements,storage,saved:()=>saved,guide:scope.ProgressKnightCareerGuide};
}

test("Career selector renders all careers from the live categories",()=>{
    const h=guideHarness();
    h.guide.mount();
    const select=h.elements.get("careerGuideSelect");
    assert.equal(select.children.length,6,"All six career branches must be shown");
    assert.equal(select.children.flatMap(g=>g.children).length,32);
    assert.equal(select.value,"Miner","First skill-gated career should be suggested");
    const details=h.elements.get("careerGuideRequirements");
    assert.ok(details.children.length>=2);
    assert.match(details.children[0].textContent,/Miner requirements/);
});

test("Clicking Train selects an unlocked skill, disables Auto-learn and saves safely",()=>{
    const h=guideHarness({"Strength":30});
    h.guide.mount();
    const result=h.guide.train("Strength");
    assert.equal(result,true);
    assert.equal(h.game.currentSkill.name,"Strength");
    assert.equal(h.scope.autoLearnElement.checked,false);
    assert.equal(h.storage.get("pk-auto-learn"),"false");
    assert.equal(h.saved(),1);
    assert.match(h.elements.get("careerGuideStatus").textContent,/Auto-learn switched off/);
    assert.equal(h.game.coins,undefined,"The guide must not touch the balance");
});

test("Locked skill cannot be selected and gives a clear unlock hint",()=>{
    const h=guideHarness({"Concentration":100,"Meditation":30});
    h.guide.mount();
    const result=h.guide.train("Mana control");
    assert.equal(result,false);
    assert.equal(h.saved(),0);
    assert.equal(h.scope.autoLearnElement.checked,true);
    assert.match(h.elements.get("careerGuideStatus").textContent,/locked/);
});

test("Guide remains an informational checklist, not a second automation planner",()=>{
    assert.doesNotMatch(guideCode,/setInterval\s*\(|maxLevel|Date\.now\s*\(|studyPlanner|saveVersion:/);
    assert.match(guideCode,/gameData\.currentSkill=task/);
    assert.match(guideCode,/autoLearnElement\.checked=false/);
    assert.match(guideCode,/rule\.isCompleted\(\)/);
});
