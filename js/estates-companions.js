/* Progress Knight Custom — Enterprises & Companions.
 * Purchase prices and daily rates are in ORIGINAL base copper units:
 * 100c = 1s, 10,000c = 1g, 1,000,000c = 1p.
 * Pure state functions, no clocks, DOM, storage, timers or offline calculations.
 */
(function(root) {
    "use strict";

    const MAX_BUSINESS_LEVEL = 4;
    const MAX_COMPANION_LEVEL = 5;
    const MAX_SAFE = Number.MAX_SAFE_INTEGER;
    const BUSINESSES = Object.freeze([
        {id:"farm",name:"Farm Estate",icon:"🌾",description:"Invest in crops, livestock and seasonal workers.",
            cost:25000,revenue:55,upkeep:25,unlock:{job:"Farmer",level:10}},
        {id:"mine",name:"Mining Operation",icon:"⛏️",description:"Employ miners to extract and sell valuable ore.",
            cost:175000,revenue:300,upkeep:140,unlock:{job:"Miner",level:20}},
        {id:"workshop",name:"Artisan Workshop",icon:"🔨",description:"Run a workshop producing crafted goods.",
            cost:900000,revenue:1600,upkeep:780,unlock:{job:"Blacksmith",level:20}},
        {id:"tavern",name:"Trading Tavern",icon:"🏠",description:"Host travellers and supply a thriving trade route.",
            cost:7500000,revenue:15000,upkeep:7500,unlock:{job:"Merchant",level:30}},
        {id:"trading-company",name:"Trading Company",icon:"🏰",description:"Manage an expensive network of merchant caravans.",
            cost:60000000,revenue:100000,upkeep:52000,unlock:{job:"Guild Merchant",level:25}}
    ]);

    const COMPANIONS = Object.freeze([
        {id:"squire",name:"Squire",icon:"🛡️",description:"Assists with practical work and military training.",
            cost:35000,wage:15,effect:"jobXp",bonus:.04,unlock:{job:"Footman",level:5}},
        {id:"scholar",name:"Scholar",icon:"📚",description:"Studies alongside you and supports every skill.",
            cost:90000,wage:15,effect:"skillXp",bonus:.05,unlock:{skill:"Concentration",level:50}},
        {id:"mercenary",name:"Mercenary",icon:"⚔️",description:"Improves experience gained in military careers.",
            cost:250000,wage:150,effect:"militaryXp",bonus:.07,unlock:{job:"Knight",level:10}},
        {id:"apprentice-mage",name:"Apprentice Mage",icon:"🔮",description:"Helps research spellcraft and magical disciplines.",
            cost:1000000,wage:800,effect:"magicXp",bonus:.08,unlock:{job:"Apprentice mage",level:20}},
        {id:"master-artisan",name:"Master Artisan",icon:"⚒️",description:"Guides your work across the common and guild professions.",
            cost:8000000,wage:700,effect:"commonXp",bonus:.12,unlock:{job:"Master Craftsman",level:25}},
        {id:"royal-advisor",name:"Royal Advisor",icon:"👑",description:"Provides long-term career mentorship and training.",
            cost:65000000,wage:8000,effect:"jobXp",bonus:.16,unlock:{job:"Commander",level:30}}
    ]);

    const B_BY_ID = Object.freeze(Object.fromEntries(BUSINESSES.map(x=>[x.id,x])));
    const C_BY_ID = Object.freeze(Object.fromEntries(COMPANIONS.map(x=>[x.id,x])));
    function record(x) {return !!x && typeof x==="object" && !Array.isArray(x);}
    function safeMoney(x) {return Number.isFinite(x) && x>=0 && x<=MAX_SAFE;}
    function validLevel(x,max) {return Number.isInteger(x) && x>=1 && x<=max;}
    function own(map,id) {return Object.prototype.hasOwnProperty.call(map,id);}
    function blankBusinesses() {return {owned:{},lifetimeRevenue:0};}
    function blankCompanions() {return {roster:{},lifetimeHired:0};}
    function blankState() {return {businesses:blankBusinesses(),companions:blankCompanions()};}

    function normalizeBusinesses(raw) {
        const src=record(raw)?raw:{};
        const state=blankBusinesses();
        const owned=record(src.owned)?src.owned:{};
        for(const id of Object.keys(owned)){
            const entry=owned[id];
            if(!B_BY_ID[id] || !record(entry) || !validLevel(entry.level,MAX_BUSINESS_LEVEL)) continue;
            state.owned[id]={level:entry.level,active:entry.active===true};
        }
        state.lifetimeRevenue=safeMoney(src.lifetimeRevenue)?src.lifetimeRevenue:0;
        return state;
    }
    function normalizeCompanions(raw) {
        const src=record(raw)?raw:{};
        const state=blankCompanions();
        const roster=record(src.roster)?src.roster:{};
        for(const id of Object.keys(roster)){
            const entry=roster[id];
            if(!C_BY_ID[id] || !record(entry) || !validLevel(entry.level,MAX_COMPANION_LEVEL)) continue;
            state.roster[id]={
                level:entry.level,active:entry.active===true,
                experience:safeMoney(entry.experience)?entry.experience:0,
            };
        }
        state.lifetimeHired=Number.isInteger(src.lifetimeHired) && src.lifetimeHired>=0 &&
            src.lifetimeHired<=1000000000 ? src.lifetimeHired : 0;
        return state;
    }
    function prepare(game) {
        game.businesses=normalizeBusinesses(game.businesses);
        game.companions=normalizeCompanions(game.companions);
    }
    function unlocked(definition,tasks) {
        if(!definition || !definition.unlock) return false;
        const task=tasks && tasks[definition.unlock.job||definition.unlock.skill];
        return !!(task && Number.isFinite(task.level) && task.level>=definition.unlock.level);
    }
    function unlockText(definition) {
        if(!definition)return "Unavailable";
        return (definition.unlock.job||definition.unlock.skill)+" level "+definition.unlock.level;
    }
    function businessUpgradePrice(definition,level) {
        if(!definition || !validLevel(level,MAX_BUSINESS_LEVEL-1))return null;
        // The previous 3.5×/2.3× curve made final upgrades take 45–62 in-game
        // years to break even. Keep upgrades as meaningful investments while
        // bringing the payback of additional net income into ~4–12 years.
        return Math.round(definition.cost*1.5*Math.pow(1.5,level-1));
    }
    function companionTrainingPrice(definition,level) {
        if(!definition || !validLevel(level,MAX_COMPANION_LEVEL-1))return null;
        return Math.round(definition.cost*1.4*Math.pow(2.2,level-1));
    }
    function businessDaily(definition,level) {
        if(!definition || !validLevel(level,MAX_BUSINESS_LEVEL))return {income:0,expense:0,net:0};
        const count=level-1;
        const income=Math.round(definition.revenue*(1+0.75*count));
        const expense=Math.round(definition.upkeep*(1+0.5*count));
        return {income,expense,net:income-expense};
    }
    function dailyRevenue(game) {
        if(!game || !game.businesses || !record(game.businesses.owned))return 0;
        let total=0;
        for(const id of Object.keys(game.businesses.owned)){
            const entry=game.businesses.owned[id];
            if(entry && entry.active===true && B_BY_ID[id])total+=businessDaily(B_BY_ID[id],entry.level).income;
        }
        return total;
    }
    function dailyExpenses(game) {
        if(!game)return 0;
        let total=0;
        const owned=game.businesses&&game.businesses.owned||{};
        for(const id of Object.keys(owned)){
            const entry=owned[id];
            if(entry && entry.active===true && B_BY_ID[id])
                total+=Math.round(businessDaily(B_BY_ID[id],entry.level).expense *
                    (typeof ProgressKnightLegacyShop !== "undefined" ?
                        ProgressKnightLegacyShop.businessMaintenanceMultiplier(game) : 1));
        }
        const roster=game.companions&&game.companions.roster||{};
        for(const id of Object.keys(roster)){
            const entry=roster[id];
            if(entry && entry.active===true && C_BY_ID[id])total+=C_BY_ID[id].wage;
        }
        return total;
    }
    function canSpend(game,cost) {
        return !!(game && safeMoney(game.coins) && safeMoney(cost) && game.coins>=cost);
    }
    function buyBusiness(game,id) {
        const def=B_BY_ID[id];
        if(!def)return {ok:false,message:"Unknown business."};
        if(!game.businesses || !record(game.businesses.owned))return {ok:false,message:"Businesses not initialized."};
        if(own(game.businesses.owned,id))return {ok:false,message:"Business already owned."};
        if(!unlocked(def,game.taskData))return {ok:false,message:"Requires "+unlockText(def)+"."};
        if(!canSpend(game,def.cost))return {ok:false,message:"Insufficient funds."};
        game.coins-=def.cost;
        game.businesses.owned[id]={level:1,active:true};
        return {ok:true,message:def.name+" purchased."};
    }
    function upgradeBusiness(game,id) {
        const def=B_BY_ID[id],entry=game.businesses&&game.businesses.owned&&game.businesses.owned[id];
        if(!def || !entry)return {ok:false,message:"Business is not owned."};
        const cost=businessUpgradePrice(def,entry.level);
        if(cost===null)return {ok:false,message:"Business already at maximum level."};
        if(!canSpend(game,cost))return {ok:false,message:"Insufficient funds to upgrade."};
        game.coins-=cost;
        entry.level++;
        return {ok:true,message:def.name+" upgraded to level "+entry.level+"."};
    }
    function toggleBusiness(game,id) {
        const entry=game.businesses&&game.businesses.owned&&game.businesses.owned[id];
        if(!B_BY_ID[id] || !entry)return {ok:false,message:"Business is not owned."};
        entry.active=!entry.active;
        return {ok:true,message:B_BY_ID[id].name+(entry.active?" reopened.":" paused.")};
    }
    function hire(game,id) {
        const def=C_BY_ID[id];
        if(!def)return {ok:false,message:"Unknown companion."};
        if(!game.companions || !record(game.companions.roster))return {ok:false,message:"Companions not initialized."};
        if(own(game.companions.roster,id))return {ok:false,message:"Already recruited."};
        if(!unlocked(def,game.taskData))return {ok:false,message:"Requires "+unlockText(def)+"."};
        if(!canSpend(game,def.cost))return {ok:false,message:"Insufficient funds."};
        game.coins-=def.cost;
        game.companions.roster[id]={level:1,active:true,experience:0};
        game.companions.lifetimeHired=Math.min(1000000000,game.companions.lifetimeHired+1);
        return {ok:true,message:def.name+" recruited."};
    }
    function train(game,id) {
        const def=C_BY_ID[id],entry=game.companions&&game.companions.roster&&game.companions.roster[id];
        if(!def || !entry)return {ok:false,message:"Companion is not hired."};
        const cost=companionTrainingPrice(def,entry.level);
        if(cost===null)return {ok:false,message:"Companion has completed all paid training."};
        if(!canSpend(game,cost))return {ok:false,message:"Insufficient funds for training."};
        game.coins-=cost;
        entry.level++;
        return {ok:true,message:def.name+" trained to rank "+entry.level+"."};
    }
    function toggleCompanion(game,id) {
        const entry=game.companions&&game.companions.roster&&game.companions.roster[id];
        if(!C_BY_ID[id] || !entry)return {ok:false,message:"Companion is not hired."};
        entry.active=!entry.active;
        return {ok:true,message:C_BY_ID[id].name+(entry.active?" returned to duty.":" placed on leave.")};
    }
    function multiplier(game,effect) {
        const roster=game&&game.companions&&game.companions.roster;
        if(!record(roster))return 1;
        let bonus=0;
        for(const id of Object.keys(roster)){
            const def=C_BY_ID[id],entry=roster[id];
            if(!def || def.effect!==effect || !entry || entry.active!==true ||
                !validLevel(entry.level,MAX_COMPANION_LEVEL))continue;
            const experience=safeMoney(entry.experience)?entry.experience:0;
            // Wage/experience are meaningful without allowing uncapped boost growth.
            const experienceBonus=Math.min(.02,Math.floor(experience/200)*.005);
            bonus+=def.bonus+(entry.level-1)*.015+experienceBonus;
        }
        return 1+Math.min(.6,bonus);
    }
    function advance(game,days) {
        // The caller invokes this only when the existing real-time game loop
        // advances in-game days. Nothing is computed on reopening.
        if(!Number.isFinite(days)||days<=0||game.paused)return 0;
        const daily=dailyRevenue(game);
        const gain=days*daily;
        if(!safeMoney(game.coins) || !safeMoney(gain) ||
            game.coins>MAX_SAFE-gain) return 0;
        game.coins+=gain;
        game.businesses.lifetimeRevenue=Math.min(MAX_SAFE,
            game.businesses.lifetimeRevenue+gain);
        const roster=game.companions&&game.companions.roster||{};
        for(const id of Object.keys(roster)){
            const entry=roster[id];
            if(entry && entry.active===true && C_BY_ID[id] && validLevel(entry.level,MAX_COMPANION_LEVEL))
                entry.experience=Math.min(MAX_SAFE,(safeMoney(entry.experience)?entry.experience:0)+days);
        }
        return gain;
    }
    function suspendOnBankruptcy(game) {
        // Keep purchased assets and training, but suspend wages and upkeep.
        for(const entry of Object.values(game.businesses&&game.businesses.owned||{}))
            if(entry)entry.active=false;
        for(const entry of Object.values(game.companions&&game.companions.roster||{}))
            if(entry)entry.active=false;
    }
    function resetLife(game) {
        // The old game's rebirth empties wealth and property for the next life.
        // Permanent lifetime statistics may carry over; individual assets do not.
        const revenue=game.businesses&&safeMoney(game.businesses.lifetimeRevenue)?
            game.businesses.lifetimeRevenue:0;
        const hired=game.companions&&Number.isInteger(game.companions.lifetimeHired)?
            Math.max(0,game.companions.lifetimeHired):0;
        game.businesses=blankBusinesses();
        game.companions=blankCompanions();
        game.businesses.lifetimeRevenue=revenue;
        game.companions.lifetimeHired=Math.min(1000000000,hired);
    }

    root.ProgressKnightEconomy=Object.freeze({
        BUSINESSES,COMPANIONS,MAX_BUSINESS_LEVEL,MAX_COMPANION_LEVEL,
        blankState,blankBusinesses,blankCompanions,prepare,
        normalizeBusinesses,normalizeCompanions,unlocked,unlockText,
        businessUpgradePrice,companionTrainingPrice,businessDaily,
        dailyRevenue,dailyExpenses,buyBusiness,upgradeBusiness,toggleBusiness,
        hire,train,toggleCompanion,multiplier,advance,suspendOnBankruptcy,resetLife,
    });
})(typeof window!=="undefined"?window:globalThis);
