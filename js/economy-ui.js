/* Progress Knight Custom — responsive Businesses/Companions controls.
 * All amounts are DISPLAYED through formatCurrency (p / g / s / c).
 * Game balance, time and save format are handled by the core game.
 */
function economyNode(tag,css,text) {
    var node=document.createElement(tag)
    if(css)node.className=css
    if(text!==undefined)node.textContent=String(text)
    return node
}
function economyButton(id,label,action) {
    var button=economyNode("button","w3-button button",label)
    button.type="button"
    button.id=id
    button.addEventListener("click",action)
    return button
}
const BUSINESS_STAGES = Object.freeze({
    farm:["Farmstead","Working Farm","Growing Estate","Prosperous Estate"],
    mine:["Prospecting Shaft","Working Mine","Deep Mine","Mountain Works"],
    workshop:["Village Forge","Artisan Workshop","Master Forge","Guild Workshop"],
    tavern:["Roadside Inn","Trading Tavern","Busy Trade House","Regional Hub"],
    "trading-company":["Merchant Charter","Caravan House","Trade Network","Royal Exchange"]
});
function buildBusinessArtwork(def) {
    var art=economyNode("div","business-art")
    art.id="business-art-"+def.id
    art.setAttribute("data-level","0")
    var image=economyNode("img","business-art-image")
    image.src="assets/businesses/"+def.id+".webp"
    image.alt=def.name+" building and grounds"
    image.loading="lazy"
    image.decoding="async"
    var veil=economyNode("div","business-art-veil")
    var badge=economyNode("span","business-level-badge","AVAILABLE")
    badge.id="business-level-"+def.id
    var caption=economyNode("div","business-stage-name","Ready for investment")
    caption.id="business-stage-name-"+def.id
    var track=economyNode("div","business-stage-track")
    for(var i=0;i<4;i++) {
        var step=economyNode("span","business-stage-step")
        step.id="business-stage-"+def.id+"-"+(i+1)
        track.appendChild(step)
    }
    veil.appendChild(badge)
    veil.appendChild(caption)
    veil.appendChild(track)
    art.append(image,veil)
    return art
}
function handleBusinessAction(action,id) {
    var result
    if(action==="buy")result=ProgressKnightEconomy.buyBusiness(gameData,id)
    else if(action==="upgrade")result=ProgressKnightEconomy.upgradeBusiness(gameData,id)
    else if(action==="toggle")result=ProgressKnightEconomy.toggleBusiness(gameData,id)
    else return
    if(result.ok)saveGameData()
    document.getElementById("businessStatus").textContent=result.message
    renderEconomyPanels()
}
function handleCompanionAction(action,id) {
    var result
    if(action==="hire")result=ProgressKnightEconomy.hire(gameData,id)
    else if(action==="train")result=ProgressKnightEconomy.train(gameData,id)
    else if(action==="toggle")result=ProgressKnightEconomy.toggleCompanion(gameData,id)
    else return
    if(result.ok)saveGameData()
    document.getElementById("companionStatus").textContent=result.message
    renderEconomyPanels()
}
function mountEconomyPanels() {
    var businessHolder=document.getElementById("businessCatalog")
    var companionHolder=document.getElementById("companionCatalog")
    if(!businessHolder || !companionHolder)return
    businessHolder.replaceChildren()
    companionHolder.replaceChildren()
    for(const def of ProgressKnightEconomy.BUSINESSES){
        var card=economyNode("article","investment-card")
        card.id="business-"+def.id
        card.appendChild(economyNode("h3","investment-heading",def.icon+" "+def.name))
        card.appendChild(buildBusinessArtwork(def))
        card.appendChild(economyNode("p","investment-description",def.description))
        var stats=economyNode("p","investment-stats")
        stats.id="business-stats-"+def.id
        card.appendChild(stats)
        var condition=economyNode("p","investment-requirement","Unlock: "+ProgressKnightEconomy.unlockText(def))
        card.appendChild(condition)
        var actions=economyNode("div","investment-actions")
        for(const action of ["buy","upgrade","toggle"]){
            actions.appendChild(economyButton("business-"+action+"-"+def.id,action,
                function(){handleBusinessAction(action,def.id)}))
        }
        card.appendChild(actions)
        businessHolder.appendChild(card)
    }
    for(const def of ProgressKnightEconomy.COMPANIONS){
        var card=economyNode("article","investment-card")
        card.id="companion-"+def.id
        card.appendChild(economyNode("h3","investment-heading",def.icon+" "+def.name))
        card.appendChild(economyNode("p","investment-description",def.description))
        var stats=economyNode("p","investment-stats")
        stats.id="companion-stats-"+def.id
        card.appendChild(stats)
        card.appendChild(economyNode("p","investment-requirement",
            "Unlock: "+ProgressKnightEconomy.unlockText(def)))
        var actions=economyNode("div","investment-actions")
        for(const action of ["hire","train","toggle"]){
            actions.appendChild(economyButton("companion-"+action+"-"+def.id,action,
                function(){handleCompanionAction(action,def.id)}))
        }
        card.appendChild(actions)
        companionHolder.appendChild(card)
    }
    renderEconomyPanels()
}
function renderEconomyPanels() {
    if(!gameData || !gameData.businesses || !gameData.companions)return
    var businessSummary=document.getElementById("businessSummary")
    if(businessSummary) {
        var revenue=ProgressKnightEconomy.dailyRevenue(gameData)
        var operating=0
        for(const def of ProgressKnightEconomy.BUSINESSES){
            var entry=gameData.businesses.owned[def.id]
            if(entry && entry.active)operating+=ProgressKnightEconomy.businessDaily(def,entry.level).expense
        }
        businessSummary.textContent="Business income/day: "+formatCurrency(revenue)+
            " · Maintenance/day: "+formatCurrency(operating)+
            " · Business net/day: "+formatCurrency(revenue-operating)+
            " · Lifetime business revenue: "+formatCurrency(gameData.businesses.lifetimeRevenue)
    }
    for(const def of ProgressKnightEconomy.BUSINESSES){
        var entry=gameData.businesses.owned[def.id]
        var art=document.getElementById("business-art-"+def.id)
        if(art) {
            var artLevel=entry?entry.level:0
            art.setAttribute("data-level",String(artLevel))
            art.className="business-art"+(entry&&!entry.active?" business-art-paused":"")
            var labels=BUSINESS_STAGES[def.id]||BUSINESS_STAGES.farm
            document.getElementById("business-level-"+def.id).textContent=entry?
                "LEVEL "+entry.level+" / 4":ProgressKnightEconomy.unlocked(def,gameData.taskData)?"AVAILABLE":"LOCKED"
            document.getElementById("business-stage-name-"+def.id).textContent=entry?
                labels[entry.level-1]+(entry.active?" · Operating":" · Paused"):
                ProgressKnightEconomy.unlocked(def,gameData.taskData)?"Ready for investment":"Awaiting qualification"
            for(var stage=1;stage<=4;stage++) {
                var step=document.getElementById("business-stage-"+def.id+"-"+stage)
                step.className="business-stage-step"+(entry&&stage<entry.level?" is-reached":"")+
                    (entry&&stage===entry.level?" is-reached is-current":"")
            }
        }
        var stat=document.getElementById("business-stats-"+def.id)
        if(!stat)continue
        var level=entry?entry.level:1
        var income=ProgressKnightEconomy.businessDaily(def,level)
        stat.textContent=(entry?"Owned · Level "+level+(entry.active?" · Operating":" · Paused"):"Not owned")+
            " · Income/day "+formatCurrency(income.income)+
            " · Upkeep/day "+formatCurrency(income.expense)+
            " · Net/day "+formatCurrency(income.net)
        var buy=document.getElementById("business-buy-"+def.id)
        var upgrade=document.getElementById("business-upgrade-"+def.id)
        var toggle=document.getElementById("business-toggle-"+def.id)
        var cost=entry?ProgressKnightEconomy.businessUpgradePrice(def,entry.level):null
        buy.hidden=!!entry
        buy.textContent=ProgressKnightEconomy.unlocked(def,gameData.taskData)?
            "Buy · "+formatCurrency(def.cost):"Locked"
        buy.disabled=!!entry || !ProgressKnightEconomy.unlocked(def,gameData.taskData) ||
            gameData.coins<def.cost
        upgrade.hidden=!entry || cost===null
        upgrade.disabled=!entry || cost===null || gameData.coins<cost
        upgrade.textContent=cost===null?"Maximum level":"Upgrade · "+formatCurrency(cost)
        toggle.hidden=!entry
        toggle.textContent=entry?(entry.active?"Pause business":"Resume business"):""
        toggle.setAttribute("aria-pressed",String(!!(entry&&entry.active)))
    }
    var companionSummary=document.getElementById("companionSummary")
    if(companionSummary) {
        var payroll=ProgressKnightEconomy.COMPANIONS.reduce(function(total,def){
            var entry=gameData.companions.roster[def.id]
            return total+(entry&&entry.active?def.wage:0)
        },0)
        companionSummary.textContent="Active wages/day: "+formatCurrency(payroll)+
            " · Lifetime recruits: "+gameData.companions.lifetimeHired
    }
    for(const def of ProgressKnightEconomy.COMPANIONS){
        var entry=gameData.companions.roster[def.id]
        var stats=document.getElementById("companion-stats-"+def.id)
        if(!stats)continue
        var rank=entry?entry.level:1
        var cost=entry?ProgressKnightEconomy.companionTrainingPrice(def,rank):null
        var xp=entry?entry.experience:0
        // Display this companion's own bonus, not an aggregate of all hires.
        var bonus=Math.round((def.bonus+(rank-1)*.015+
            Math.min(.02,Math.floor(xp/200)*.005))*1000)/10
        stats.textContent=(entry?"Recruited · Rank "+rank+(entry.active?" · Working":" · On leave"):"Not hired")+
            " · "+def.effect.replace("Xp"," XP")+" bonus "+bonus+"%"+
            " · Wage/day "+formatCurrency(def.wage)+
            (entry?" · Experience "+Math.floor(xp).toLocaleString()+" active days":"")
        var hire=document.getElementById("companion-hire-"+def.id)
        var train=document.getElementById("companion-train-"+def.id)
        var toggle=document.getElementById("companion-toggle-"+def.id)
        hire.hidden=!!entry
        hire.textContent=ProgressKnightEconomy.unlocked(def,gameData.taskData)?
            "Recruit · "+formatCurrency(def.cost):"Locked"
        hire.disabled=!!entry || !ProgressKnightEconomy.unlocked(def,gameData.taskData) ||
            gameData.coins<def.cost
        train.hidden=!entry || cost===null
        train.disabled=!entry || cost===null || gameData.coins<cost
        train.textContent=cost===null?"Fully trained":"Train · "+formatCurrency(cost)
        toggle.hidden=!entry
        toggle.textContent=entry?(entry.active?"Send on leave":"Return to duty"):""
        toggle.setAttribute("aria-pressed",String(!!(entry&&entry.active)))
    }
}
