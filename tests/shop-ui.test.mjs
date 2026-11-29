import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const core=fs.readFileSync("js/shop-expansion.js","utf8");
const ui=fs.readFileSync("js/shop-expansion-ui.js","utf8");
const html=fs.readFileSync("index.html","utf8");

class Node {
 constructor(tag="div",cls=""){
  this.tagName=tag;this.className=cls;this.children=[];this.attrs={};this.handlers={};
  this.hidden=false;this.disabled=false;this.style={};this.textContent="";this.value="";
  const set=new Set(cls.split(" ").filter(Boolean));
  this.classList={contains:k=>set.has(k),toggle:(k,yes)=>yes?set.add(k):set.delete(k)};
 }
 appendChild(child){this.children.push(child);return child}
 replaceChildren(...items){this.children=[...items]}
 prepend(child){this.children.unshift(child)}
 setAttribute(name,value){this.attrs[name]=value}
 getAttribute(name){return this.attrs[name]||null}
 addEventListener(name,callback){this.handlers[name]=callback}
 click(){if(!this.disabled)this.handlers.click?.()}
}
function setup(){
 const nodes={};
 for(const id of ["itemTable","expandedShopCatalog","shopSectionIntro",
  "extendedShopStatus","rebirthTalentCatalog","rebirthPreview","rebirthTalentPoints"]){
  nodes[id]=new Node();
 }
 const sections=["properties","facilities","supplies","rebirth"].map(id=>{
  const button=new Node("button");
  button.setAttribute("data-shop-section",id);
  return button;
 });
 nodes.itemTable.children=[
  new Node("tr","headerRow Properties"),
  new Node("tr",""),new Node("tr","requiredRow"),
  new Node("tr","headerRow Misc"),
  new Node("tr",""),new Node("tr","requiredRow")
 ];
 nodes.itemTable.children[2].id="Properties";
 nodes.itemTable.children[5].id="Misc";
 const tasks={};
 for(const key of ["Knight","Merchant","Alchemist","Concentration","Productivity","Strength"]){
  tasks[key]={name:key,level:100,baseData:{effect:.01},getIncome:()=>10000};
 }
 const state={
  coins:50000000,days:5200,rebirthOneCount:5,rebirthTwoCount:2,taskData:tasks,
  currentJob:tasks.Merchant
 };
 let saved=0;
 const scope={
  gameData:state,document:{
   createElement:tag=>new Node(tag),
   getElementById:id=>nodes[id]||null,
   querySelectorAll:sel=>sel==="[data-shop-section]"?sections:[]
  },
  skillCategories:{Fundamentals:["Concentration","Productivity"],Combat:["Strength"]},
  formatCurrency:x=>Math.floor(x).toLocaleString("en-US")+"c",
  saveGameData:()=>saved++,
 };
 vm.runInNewContext(core,scope);
 const Shop=scope.ProgressKnightLegacyShop;
 state.shopExpansion=Shop.blankShop();
 state.rebirthTalents=Shop.blankTalents(5);
 vm.runInNewContext(ui,scope);
 return {scope,Shop,nodes,sections,state,saved:()=>saved};
}

test("Mount preserves the original Properties table, with four contextual tabs",()=>{
 const h=setup();
 h.scope.ProgressKnightShopUI.mount();
 assert.equal(h.nodes.itemTable.hidden,false);
 assert.equal(h.nodes.expandedShopCatalog.hidden,true);
 assert.equal(h.nodes.itemTable.children[0].style.display,"");
 assert.equal(h.nodes.itemTable.children[3].style.display,"none");
 assert.equal(h.sections[0].attrs["aria-pressed"],"true");
 assert.ok(h.nodes.rebirthPreview.textContent.includes("Normal Rebirth"));
 assert.equal(h.nodes.rebirthTalentCatalog.children.length,5);
});

test("Facilities show live purchase cost and require a manual click",()=>{
 const h=setup();h.scope.ProgressKnightShopUI.mount();
 h.scope.ProgressKnightShopUI.setSection("facilities");
 assert.equal(h.nodes.itemTable.hidden,true);
 assert.equal(h.nodes.expandedShopCatalog.children.length,4);
 assert.ok(h.nodes.expandedShopCatalog.children[1].children.some(
  x=>x.textContent.includes("50,000c")));
 assert.equal(h.state.shopExpansion.facilities["training-yard"],undefined);
 const training=h.nodes.expandedShopCatalog.children[1];
 const actions=training.children.find(x=>x.className==="shop-extension-actions");
 assert.ok(actions);
 actions.children[0].click();
 assert.equal(h.state.shopExpansion.facilities["training-yard"].active,true);
 assert.equal(h.saved(),1);
 assert.equal(h.state.coins,49950000);
});

test("Supplies preserve original Misc table while adding temporary consumables",()=>{
 const h=setup();h.scope.ProgressKnightShopUI.mount();
 h.scope.ProgressKnightShopUI.setSection("supplies");
 assert.equal(h.nodes.itemTable.hidden,false);
 assert.equal(h.nodes.itemTable.children[0].style.display,"none");
 assert.equal(h.nodes.itemTable.children[3].style.display,"");
 assert.equal(h.nodes.expandedShopCatalog.children.length,3);
 assert.ok(h.nodes.expandedShopCatalog.children[1].children.some(
  x=>x.textContent.includes("250,000c")));
});

test("Rebirth section renders five locked or earned purchases and original currency",()=>{
 const h=setup();h.scope.ProgressKnightShopUI.mount();
 h.scope.ProgressKnightShopUI.setSection("rebirth");
 assert.equal(h.nodes.expandedShopCatalog.children.length,6);
 assert.ok(h.nodes.expandedShopCatalog.children[0].textContent.includes("Normal Rebirths: 5"));
 assert.ok(h.nodes.expandedShopCatalog.children[1].children.some(
  x=>x.textContent.includes("8,000,000c")));
});

test("Talent purchases immediately update permanent ranks and point totals",()=>{
 const h=setup();h.scope.ProgressKnightShopUI.mount();
 const points=h.nodes.rebirthTalentPoints;
 assert.match(points.textContent,/7 unspent/);
 const card=h.nodes.rebirthTalentCatalog.children[1];
 card.children[2].click();
 assert.equal(h.Shop.talentRank(h.state,"study"),1);
 assert.equal(h.state.rebirthTalents.points,6);
 assert.equal(h.saved(),1);
 assert.match(h.nodes.rebirthTalentPoints.textContent,/6 unspent/);
});

test("The Shop never updates age or creates a wall-clock timer",()=>{
 const h=setup();h.scope.ProgressKnightShopUI.mount();
 const age=h.state.days;
 h.scope.ProgressKnightShopUI.setSection("facilities");
 assert.equal(h.state.days,age);
 assert.doesNotMatch(ui,/Date\.now\(|setInterval\(|offlineEarnings/);
 assert.doesNotMatch(core,/Date\.now\(|setInterval\(|offlineEarnings/);
 assert.match(html,/id="itemTable"/);
});
