import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const uiText=fs.readFileSync("js/economy-ui.js","utf8");
const estateText=fs.readFileSync("js/estates-companions.js","utf8");
const mainText=fs.readFileSync("js/main.js","utf8");
const economyGlobal={};
vm.runInNewContext(estateText,economyGlobal);
const E=economyGlobal.ProgressKnightEconomy;

class FakeElement {
    constructor(document,tag) {
        this.document=document;
        this.tag=tag;
        this.children=[];
        this.textContent="";
        this.hidden=false;
        this.disabled=false;
        this.attrs={};
        this.handlers={};
    }
    set id(value) {this._id=value;this.document.register(value,this);}
    get id(){return this._id;}
    appendChild(child) {this.children.push(child);return child;}
    replaceChildren(...items){this.children=[...items];}
    addEventListener(event,cb){this.handlers[event]=cb;}
    setAttribute(key,value){this.attrs[key]=value;}
    click() {if(!this.disabled && this.handlers.click)this.handlers.click();}
}
class FakeDocument {
    constructor(){this.nodes=new Map();}
    register(id,element){this.nodes.set(id,element);}
    createElement(tag){return new FakeElement(this,tag);}
    getElementById(id){return this.nodes.get(id)||null;}
    named(tag,id){
        const el=this.createElement(tag);
        el.id=id;return el;
    }
}
function currencyFormatter() {
    const start=["format","formatCoins","formatCurrency"];
    const scope={units:["","k","M","B","T","Qa","Qi"]};
    for(const name of start) {
        const ix=mainText.indexOf("function "+name+"(");
        assert.ok(ix>=0);
        const first=mainText.indexOf("{",ix);
        let depth=0,end=-1;
        for(let i=first;i<mainText.length;i++){
            if(mainText[i]==="{")depth++;
            if(mainText[i]==="}")depth--;
            if(depth===0){end=i+1;break;}
        }
        vm.runInNewContext(mainText.slice(ix,end),scope);
    }
    return scope.formatCurrency;
}
function setup() {
    const doc=new FakeDocument();
    for(const id of ["businessCatalog","companionCatalog","businessSummary",
        "companionSummary","businessStatus","companionStatus"])
        doc.named("div",id);
    const tasks={};
    for(const def of [...E.BUSINESSES,...E.COMPANIONS])
        tasks[def.unlock.job||def.unlock.skill]={level:100};
    const state={coins:500000,days:5110,paused:false,taskData:tasks,
        businesses:E.blankBusinesses(),companions:E.blankCompanions()};
    let saves=0;
    const scope={
        document:doc,gameData:state,ProgressKnightEconomy:E,
        formatCurrency:currencyFormatter(),
        saveGameData(){saves++},
    };
    vm.runInNewContext(uiText,scope);
    scope.mountEconomyPanels();
    return {doc,state,scope,saves:()=>saves};
}

test("Business and companion cards mount without network calls or missing references",()=>{
    const {doc}=setup();
    assert.equal(doc.getElementById("businessCatalog").children.length,5);
    assert.equal(doc.getElementById("companionCatalog").children.length,6);
    for(const id of ["business-buy-farm","business-upgrade-farm",
        "companion-hire-squire","companion-train-squire"])
        assert.ok(doc.getElementById(id),"Missing clickable control "+id);
});

test("Business purchase and upgrade buttons use original p/g/s/c denominations",()=>{
    const {doc,state,saves}=setup();
    const buy=doc.getElementById("business-buy-farm");
    assert.equal(buy.textContent,"Buy · 2g 50s");
    buy.click();
    assert.equal(state.businesses.owned.farm.level,1);
    assert.equal(state.coins,475000);
    assert.equal(saves(),1);
    assert.equal(buy.hidden,true);
    const upgrade=doc.getElementById("business-upgrade-farm");
    assert.equal(upgrade.textContent,"Upgrade · 3g 75s");
    assert.equal(doc.getElementById("businessSummary").textContent.includes("income/day: 55c"),true);
    upgrade.click();
    assert.equal(state.businesses.owned.farm.level,2);
    assert.equal(saves(),2);
});

test("Business pause and resume buttons stop upkeep and income without deleting investments",()=>{
    const {doc,state}=setup();
    doc.getElementById("business-buy-farm").click();
    const btn=doc.getElementById("business-toggle-farm");
    assert.equal(btn.textContent,"Pause business");
    btn.click();
    assert.equal(state.businesses.owned.farm.active,false);
    assert.equal(E.dailyRevenue(state),0);
    assert.equal(E.dailyExpenses(state),0);
    assert.equal(btn.textContent,"Resume business");
    btn.click();
    assert.equal(state.businesses.owned.farm.active,true);
    assert.equal(E.dailyRevenue(state),55);
});

test("Recruit, train and leave actions enforce purchase and wage expectations",()=>{
    const {doc,state,saves}=setup();
    const hire=doc.getElementById("companion-hire-squire");
    assert.equal(hire.textContent,"Recruit · 3g 50s");
    hire.click();
    assert.equal(state.coins,465000);
    assert.equal(E.dailyExpenses(state),15);
    const train=doc.getElementById("companion-train-squire");
    assert.equal(train.textContent,"Train · 4g 90s");
    assert.equal(train.disabled,false);
    train.click();
    assert.equal(state.companions.roster.squire.level,2);
    assert.equal(saves(),2);
    const toggle=doc.getElementById("companion-toggle-squire");
    toggle.click();
    assert.equal(state.companions.roster.squire.active,false);
    assert.equal(E.dailyExpenses(state),0);
    assert.equal(E.multiplier(state,"jobXp"),1);
    toggle.click();
    assert.equal(E.dailyExpenses(state),15);
    assert.equal(saves(),4);
});
