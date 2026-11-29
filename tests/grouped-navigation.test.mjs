import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html=fs.readFileSync("index.html","utf8");
const css=fs.readFileSync("css/custom.css","utf8");
const gameText=fs.readFileSync("js/main.js","utf8");

function extract(name) {
    const pos=gameText.indexOf("function "+name+"(");
    assert.ok(pos>=0,name+" missing");
    const open=gameText.indexOf("{",pos);
    let depth=0;
    for(let i=open;i<gameText.length;i++){
        if(gameText[i]==="{")depth++;
        if(gameText[i]==="}")depth--;
        if(depth===0)return gameText.slice(pos,i+1);
    }
    throw Error("Function not closed: "+name);
}
const groups=["life","assets","adventure","progress"];
const sections={
    life:["jobs","skills","shop"],
    assets:["equipmentTab","businessesTab","companionsTab"],
    adventure:["contractsTab","lifeEventsTab"],
    progress:["automationTab","rebirth","achievementsTab","settings"],
};

function fakeClasses(){
    const set=new Set();
    return {add:x=>set.add(x),remove:x=>set.delete(x),
        contains:x=>set.has(x),toggle:(x,on)=>{
            if(on)set.add(x);else set.delete(x);
        }};
}
function harness(){
    const menus=groups.map(group=>({
        group,hidden:group!=="life",
        getAttribute:attr=>attr==="data-group"?group:null
    }));
    const mainButtons=groups.map(group=>({
        group,classList:fakeClasses(),attributes:{},
        getAttribute:attr=>attr==="data-group"?group:null,
        setAttribute(name,value){this.attributes[name]=value}
    }));
    const tabs=Object.values(sections).flat().map(id=>({id,style:{display:"none"}}));
    const tabButtons=Object.entries(sections).flatMap(([group,ids])=>ids.map(id=>({
        id,classList:fakeClasses(),attributes:{},
        closest(selector){
            assert.equal(selector,".game-subtabs");
            return menus.find(menu=>menu.group===group);
        },
        setAttribute(name,value){this.attributes[name]=value}
    })));
    const doc={
        getElementById:id=>tabs.find(t=>t.id===id),
        getElementsByClassName:className=>className==="tab"?tabs:
            className==="tabButton"?tabButtons:[],
        querySelectorAll:query=>query===".game-subtabs"?menus:
            query===".sectionButton"?mainButtons:[]
    };
    const ctx={document:doc};
    vm.runInNewContext(extract("setTab"),ctx);
    return {ctx,menus,mainButtons,tabs,tabButtons};
}

test("The navigation has four main groups instead of twelve crowded primary tabs",()=>{
    assert.equal((html.match(/class="w3-button sectionButton"/g)||[]).length,4);
    assert.equal((html.match(/class="game-subtabs"/g)||[]).length,4);
    assert.equal((html.match(/class="w3-button tabButton"/g)||[]).length,12);
    for(const group of groups){
        assert.ok(html.includes('class="game-subtabs" data-group="'+group+'"'),
            "Missing group "+group);
    }
    assert.match(css,/\.game-subtabs\[hidden\] \{ display: none !important; \}/);
    assert.match(css,/grid-template-columns: repeat\(2,minmax\(0,1fr\)\)/);
    assert.doesNotMatch(html,/studyPlannerTab|Study Planner/);
});

test("Opening a section hides other panels and reveals only its secondary menu",()=>{
    const h=harness();
    const contracts=h.tabButtons.find(x=>x.id==="contractsTab");
    h.ctx.setTab(contracts,"contractsTab");
    assert.equal(h.tabs.find(x=>x.id==="contractsTab").style.display,"block");
    assert.ok(h.tabs.filter(x=>x.id!=="contractsTab").every(x=>x.style.display==="none"));
    assert.deepEqual(h.menus.map(x=>x.hidden),[true,true,false,true]);
    assert.ok(contracts.classList.contains("w3-blue-gray"));
    assert.ok(h.mainButtons.find(x=>x.group==="adventure").classList.contains("section-active"));
    assert.equal(contracts.attributes["aria-current"],"page");
});

test("Rebirth automatically brings back the Character group and Jobs view",()=>{
    const h=harness();
    h.ctx.setTab(h.tabButtons.find(x=>x.id==="rebirth"),"rebirth");
    h.ctx.setTab(h.tabButtons.find(x=>x.id==="jobs"),"jobs");
    assert.deepEqual(h.menus.map(x=>x.hidden),[false,true,true,true]);
    assert.equal(h.tabs.find(x=>x.id==="jobs").style.display,"block");
    assert.equal(h.mainButtons.find(x=>x.group==="life").attributes["aria-pressed"],"true");
});

test("Sidebar event shortcut reveals Life Events even from a different group",()=>{
    const h=harness();
    h.ctx.setTab(h.tabButtons.find(x=>x.id==="businessesTab"),"businessesTab");
    h.ctx.setTab(h.tabButtons.find(x=>x.id==="lifeEventsTab"),"lifeEventsTab");
    assert.deepEqual(h.menus.map(x=>x.hidden),[true,true,false,true]);
    assert.equal(h.tabs.find(x=>x.id==="lifeEventsTab").style.display,"block");
    assert.match(gameText,/setTab\(tab, "lifeEventsTab"\)/);
});

test("Every original feature panel is still reachable through a grouped menu",()=>{
    const h=harness();
    for(const [group,ids] of Object.entries(sections)){
        for(const id of ids){
            const button=h.tabButtons.find(x=>x.id===id);
            h.ctx.setTab(button,id);
            assert.equal(h.tabs.find(x=>x.id===id).style.display,"block",id+" did not open");
            assert.ok(h.mainButtons.find(x=>x.group===group).classList.contains("section-active"));
        }
    }
    assert.equal(h.tabs.length,12);
});

test("Only interface elements change: no offline progression, currency or saves",()=>{
    assert.match(gameText,/const GAME_SAVE_KEY = "gameDataSave"/);
    assert.match(gameText,/function formatCurrency\(amount\)/);
    assert.doesNotMatch(extract("setTab"),/localStorage|Date\.now|gameData\.coins|gameData\.days/);
    assert.match(gameText,/saveVersion: 5/);
});
