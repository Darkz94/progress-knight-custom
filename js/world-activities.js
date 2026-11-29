/* Progress Knight Custom: Quests & Contracts and Random Life Events.
 * Pure state operations. The caller passes actual ACTIVE game-day increments.
 * No wall-clock API, localStorage, DOM, background timer or offline catch-up.
 */
(function(root) {
    "use strict";

    const MAX_ACTIVE = 3;
    const EVENT_GAP_DAYS = 270;
    const MAX_SAFE_COINS = Number.MAX_SAFE_INTEGER;
    const CONTRACTS = Object.freeze([
        {id:"beggars-round",title:"A Beggar's Round",type:"work",job:"Beggar",goal:90,reward:120,description:"Work as a Beggar for 90 in-game days."},
        {id:"harvest-work",title:"Harvest Season",type:"work",job:"Farmer",goal:120,reward:350,description:"Work as a Farmer for 120 in-game days.",unlock:{job:"Farmer",level:1}},
        {id:"miners-shift",title:"The Deep Shaft",type:"work",job:"Miner",goal:160,reward:1600,description:"Work as a Miner for 160 in-game days.",unlock:{job:"Miner",level:1}},
        {id:"forged-orders",title:"Forge Commission",type:"work",job:"Blacksmith",goal:180,reward:4200,description:"Work as a Blacksmith for 180 in-game days.",unlock:{job:"Blacksmith",level:1}},
        {id:"royal-escort",title:"Royal Escort",type:"work",job:"Knight",goal:240,reward:21000,description:"Work as a Knight for 240 in-game days.",unlock:{job:"Knight",level:1}},
        {id:"arcane-service",title:"Arcane Service",type:"work",job:"Mage",goal:240,reward:100000,description:"Work as a Mage for 240 in-game days.",unlock:{job:"Mage",level:1}},
        {id:"carpenters-commission",title:"Carpenter's Commission",type:"work",job:"Carpenter",goal:180,reward:5200,description:"Work as a Carpenter for 180 in-game days.",unlock:{job:"Carpenter",level:1}},
        {id:"concentration-training",title:"Focused Studies",type:"skill",skill:"Concentration",goal:10,reward:400,description:"Gain 10 Concentration levels after accepting."},
        {id:"strength-training",title:"Soldier's Conditioning",type:"skill",skill:"Strength",goal:15,reward:800,description:"Gain 15 Strength levels after accepting."},
        {id:"battle-planning",title:"Battle Preparation",type:"skill",skill:"Battle tactics",goal:20,reward:2200,description:"Gain 20 Battle tactics levels after accepting.",unlock:{skill:"Battle tactics",level:1}},
        {id:"first-savings",title:"Working for Gold",type:"earn",goal:2500,reward:300,description:"Earn 2,500 coins from jobs after accepting."},
        {id:"traders-profit",title:"Merchant Enterprise",type:"earn",goal:60000,reward:7500,description:"Earn 60,000 coins from jobs after accepting.",unlock:{job:"Merchant",level:1}},
        {id:"royal-fortune",title:"Royal Treasury",type:"earn",goal:2000000,reward:175000,description:"Earn 2,000,000 coins from jobs after accepting.",unlock:{job:"Knight",level:10}},
    ]);
    const CONTRACT_BY_ID = Object.freeze(Object.fromEntries(CONTRACTS.map(function(x) {return [x.id,x]})));

    // Each contract is tied to the actual current level of a relevant skill,
    // not historical maxLevel from a previous rebirth.
    const CONTRACT_SKILLS = Object.freeze({
        "beggars-round":"Concentration",
        "harvest-work":"Productivity",
        "miners-shift":"Strength",
        "forged-orders":"Strength",
        "royal-escort":"Battle tactics",
        "arcane-service":"Mana control",
        "carpenters-commission":"Productivity",
        "first-savings":"Bargaining",
        "traders-profit":"Bargaining",
        "royal-fortune":"Productivity",
    });
    const MAX_CONTRACT_GOAL = 1000000000000;
    const MAX_CONTRACT_REWARD = 1000000000000;
    function relevantSkill(definition) {
        return definition && (definition.skill || CONTRACT_SKILLS[definition.id]) || null;
    }
    function contractTerms(game, definition, entry) {
        if (!definition) return null;
        const basisSkill=relevantSkill(definition);
        const task=basisSkill && game && game.taskData && game.taskData[basisSkill];
        const currentLevel=task && Number.isFinite(task.level) && task.level>=0 ? task.level : 0;
        // Snapshots freeze accepted goals and rewards so training or save reload
        // cannot move the goalposts. Old in-progress contracts keep legacy terms.
        if (entry) {
            const hasSnapshot=Number.isSafeInteger(entry.goal) && entry.goal>0 &&
                entry.goal<=MAX_CONTRACT_GOAL && Number.isSafeInteger(entry.reward) &&
                entry.reward>0 && entry.reward<=MAX_CONTRACT_REWARD;
            return {
                goal:hasSnapshot?entry.goal:definition.goal,
                reward:hasSnapshot?entry.reward:definition.reward,
                basisSkill,
                basisLevel:hasSnapshot && Number.isFinite(entry.basisLevel) &&
                    entry.basisLevel>=0 ? entry.basisLevel : null,
                legacy:!hasSnapshot,
            };
        }
        const ratio=1+Math.min(1000000,currentLevel)/25;
        const factor=Math.min(1000000,Math.pow(ratio,1.18));
        const reward=Math.min(MAX_CONTRACT_REWARD,
            Math.max(definition.reward,Math.round(definition.reward*factor)));
        let goal=definition.goal;
        if (definition.type==="skill") {
            // At advanced levels a small number of levels can take a lifetime.
            goal=Math.max(1,Math.ceil(definition.goal/Math.sqrt(1+currentLevel/35)));
        } else if (definition.type==="work") {
            goal=Math.ceil(definition.goal*(1+Math.min(1,Math.log2(ratio)*.14)));
        } else if (definition.type==="earn") {
            goal=Math.ceil(definition.goal*Math.min(20,Math.sqrt(ratio)));
        }
        return {goal:Math.min(MAX_CONTRACT_GOAL,goal),reward,basisSkill,
            basisLevel:currentLevel,legacy:false};
    }

    const EVENTS = Object.freeze([
        {id:"wandering-trader",title:"The Wandering Trader",icon:"🧳",
         text:"A trader arrives with valuable rumours, maps and a purse full of coins.",
         options:[
            {id:"work",label:"Help unload his cart (+220 coins)",coins:220},
            {id:"lesson",label:"Buy his training notes (450 coins, +6% skill XP for 80 days)",
             coins:-450,boost:{type:"skillXp",bonus:0.06,duration:80}},
            {id:"leave",label:"Carry on with your journey",coins:0}
         ]},
        {id:"village-festival",title:"Village Festival",icon:"🎪",
         text:"The village holds a festival where merchants and scholars gather.",
         options:[
            {id:"stall",label:"Help at a stall (+350 coins)",coins:350},
            {id:"study",label:"Sponsor a tutor (700 coins, +8% skill XP for 100 days)",
             coins:-700,boost:{type:"skillXp",bonus:0.08,duration:100}},
            {id:"decline",label:"Enjoy a quiet evening",coins:0}
         ]},
        {id:"guild-request",title:"A Guild Request",icon:"📜",
         text:"A craft guild offers a short assignment and an optional advanced workshop.",
         options:[
            {id:"assignment",label:"Take the assignment (+900 coins)",coins:900},
            {id:"workshop",label:"Attend the guild workshop (1,500 coins, +10% job XP for 90 days)",
             coins:-1500,boost:{type:"jobXp",bonus:0.10,duration:90}},
            {id:"ignore",label:"Decline the invitation",coins:0}
         ],unlock:{job:"Miner",level:5}},
        {id:"travelling-scholar",title:"Travelling Scholar",icon:"📚",
         text:"A scholar offers to exchange knowledge for coin or advice.",
         options:[
            {id:"notes",label:"Sell him your old notes (+550 coins)",coins:550},
            {id:"tutoring",label:"Pay for private tutoring (1,200 coins, +11% skill XP for 120 days)",
             coins:-1200,boost:{type:"skillXp",bonus:0.11,duration:120}},
            {id:"leave",label:"Politely decline",coins:0}
         ],unlock:{skill:"Concentration",level:20}},
        {id:"royal-courier",title:"Royal Courier",icon:"👑",
         text:"A courier from the capital needs help fulfilling a military commission.",
         options:[
            {id:"escort",label:"Guard the convoy (+4,000 coins)",coins:4000},
            {id:"training",label:"Join elite training (5,000 coins, +12% job XP for 120 days)",
             coins:-5000,boost:{type:"jobXp",bonus:0.12,duration:120}},
            {id:"decline",label:"Stay at your post",coins:0}
         ],unlock:{job:"Knight",level:5}},
        {id:"arcane-curiosity",title:"Arcane Curiosity",icon:"🔮",
         text:"An enchanted artifact attracts a powerful travelling mage.",
         options:[
            {id:"sell",label:"Sell your research (+8,000 coins)",coins:8000},
            {id:"research",label:"Fund magical research (10,000 coins, +15% skill XP for 130 days)",
             coins:-10000,boost:{type:"skillXp",bonus:0.15,duration:130}},
            {id:"leave",label:"Leave the artifact alone",coins:0}
         ],unlock:{skill:"Mana control",level:300}},
        {id:"trading-caravan",title:"Trading Caravan",icon:"🐴",
         text:"A merchant caravan offers payment or an intensive commercial apprenticeship.",
         options:[
            {id:"transport",label:"Transport supplies (+2,500 coins)",coins:2500},
            {id:"training",label:"Pay for trade instruction (3,500 coins, +13% job XP for 110 days)",
             coins:-3500,boost:{type:"jobXp",bonus:0.13,duration:110}},
            {id:"decline",label:"Continue your routine",coins:0}
         ],unlock:{job:"Merchant",level:5}}
    ]);
    const EVENT_BY_ID = Object.freeze(Object.fromEntries(EVENTS.map(function(x){return [x.id,x]})));
    const MAX_EVENT_AMOUNT = 1000000000000;
    function eventOptionTerms(game, definition, option) {
        if (!definition || !option) return null;
        const pending = game && game.lifeEvents && game.lifeEvents.pending;
        // Events that were already waiting before this update keep their
        // original prices and rewards. New encounters snapshot daily income.
        const scaled = pending && pending.id===definition.id &&
            Number.isFinite(pending.incomePerDay) && pending.incomePerDay>=0;
        const income = scaled ? Math.min(MAX_EVENT_AMOUNT,pending.incomePerDay) : 0;
        const baseline = option.coins;
        let amount = baseline;
        if (income > 0 && baseline !== 0) {
            const magnitude=Math.abs(baseline);
            // 20–30 days of displayed gross income for paying a favour;
            // more for temporary XP tuition, keeping later events worthwhile.
            const days = baseline > 0 ?
                12+Math.min(18,Math.log10(1+magnitude)*5) :
                18+Math.min(28,Math.log10(1+magnitude)*7);
            const scaledAmount=Math.min(MAX_EVENT_AMOUNT,Math.round(income*days));
            amount=Math.sign(baseline)*Math.max(magnitude,scaledAmount);
        }
        return {coins:amount,boost:option.boost||null,scaled:!!scaled};
    }
    function eventChoiceLabel(game, definition, option) {
        const terms=eventOptionTerms(game,definition,option);
        if (!terms || terms.coins===0) return option.label;
        // The original author-written sentence still contains the original
        // numeric amount. Replace only that one amount, never the XP bonus.
        return option.label.replace(/[\\d,]+ coins\\b/i,
            Math.abs(terms.coins).toLocaleString("en-US")+" coins");
    }
    function isRecord(x) {return x !== null && typeof x === "object" && !Array.isArray(x);}
    function positive(x) {return Number.isFinite(x) && x >= 0;}
    function safeInt(x) {return Number.isInteger(x) && x >= 0 && x <= 1000000000;}
    function blankContracts() {return {active:[],completed:[],lifetimeCompleted:0};}
    function blankEvents(day) {
        return {pending:null,nextAtDay:(positive(day)?day:365*14)+EVENT_GAP_DAYS,
            lastEventId:null,boost:null,lifetimeResolved:0};
    }
    function taskUnlocked(tasks,unlock) {
        if (!unlock) return true;
        const task = tasks && tasks[unlock.job || unlock.skill];
        return !!(task && positive(task.level) && task.level >= unlock.level);
    }
    function contractUnlocked(game,definition) {
        return !!(definition && taskUnlocked(game.taskData,definition.unlock));
    }
    function normalizeContracts(raw) {
        const src = isRecord(raw)?raw:{};
        const state = blankContracts();
        const completed = Array.isArray(src.completed)?src.completed:[];
        state.completed = [...new Set(completed.filter(function(id) {return typeof id==="string" && !!CONTRACT_BY_ID[id]}))];
        state.lifetimeCompleted=safeInt(src.lifetimeCompleted)?src.lifetimeCompleted:0;
        const active = Array.isArray(src.active)?src.active:[];
        for(const entry of active){
            if(state.active.length >= MAX_ACTIVE) break;
            if(!isRecord(entry) || !CONTRACT_BY_ID[entry.id] ||
                state.completed.includes(entry.id) || state.active.some(function(x){return x.id===entry.id;})) continue;
            const c=CONTRACT_BY_ID[entry.id];
            if(c.type==="skill" && !positive(entry.startLevel)) continue;
            const snapshot=contractTerms(null,c,entry);
            const restored={
                id:entry.id,
                startLevel:c.type==="skill"?entry.startLevel:0,
                earned:positive(entry.earned)?Math.min(entry.earned,snapshot.goal):0,
                worked:positive(entry.worked)?Math.min(entry.worked,snapshot.goal):0,
            };
            if (!snapshot.legacy) {
                restored.goal=snapshot.goal;
                restored.reward=snapshot.reward;
                restored.basisLevel=snapshot.basisLevel;
            }
            state.active.push(restored);
        }
        return state;
    }
    function normalizeEvents(raw,day) {
        const src=isRecord(raw)?raw:{}, state=blankEvents(day);
        if(isRecord(src.pending) && EVENT_BY_ID[src.pending.id]) {
            state.pending={id:src.pending.id};
            if(Number.isFinite(src.pending.incomePerDay) && src.pending.incomePerDay>=0 &&
                src.pending.incomePerDay<=MAX_EVENT_AMOUNT)
                state.pending.incomePerDay=src.pending.incomePerDay;
        }
        if(positive(src.nextAtDay)) state.nextAtDay=src.nextAtDay;
        if(typeof src.lastEventId==="string" && EVENT_BY_ID[src.lastEventId]) state.lastEventId=src.lastEventId;
        state.lifetimeResolved=safeInt(src.lifetimeResolved)?src.lifetimeResolved:0;
        if(isRecord(src.boost) && ["skillXp","jobXp"].includes(src.boost.type) &&
            positive(src.boost.untilDay) && positive(src.boost.bonus) && src.boost.bonus<=.20 &&
            src.boost.untilDay > (positive(day)?day:0)) {
            state.boost={type:src.boost.type,bonus:src.boost.bonus,untilDay:src.boost.untilDay};
        }
        return state;
    }
    function prepare(game) {
        game.contracts=normalizeContracts(game.contracts);
        game.lifeEvents=normalizeEvents(game.lifeEvents,game.days);
    }
    function accept(game,id) {
        const c=CONTRACT_BY_ID[id];
        if(!c) return {ok:false,message:"Unknown contract."};
        const state=game.contracts;
        if(state.completed.includes(id)) return {ok:false,message:"Already completed this life."};
        if(state.active.some(function(x){return x.id===id;}))return {ok:false,message:"Already accepted."};
        if(state.active.length>=MAX_ACTIVE)return {ok:false,message:"You may accept only three contracts at once."};
        if(!contractUnlocked(game,c))return {ok:false,message:"Career or skill unlock not yet reached."};
        const task=c.type==="skill" && game.taskData[c.skill];
        const terms=contractTerms(game,c);
        state.active.push({
            id:id,startLevel:task?task.level:0,earned:0,worked:0,
            goal:terms.goal,reward:terms.reward,basisLevel:terms.basisLevel
        });
        return {ok:true,message:c.title+" accepted."};
    }
    function progress(game,entry) {
        if(!entry)return 0;
        const c=CONTRACT_BY_ID[entry.id];if(!c)return 0;
        const goal=contractTerms(game,c,entry).goal;
        if(c.type==="earn")return Math.min(goal,Math.max(0,entry.earned));
        if(c.type==="work")return Math.min(goal,Math.max(0,entry.worked));
        const task=game.taskData && game.taskData[c.skill];
        return Math.min(goal,Math.max(0,(task && task.level||0)-entry.startLevel));
    }
    function recordTick(game,daysAdvanced,jobName,jobEarnings,rng,currentDailyIncome) {
        // The caller invokes this only from the existing active game update loop.
        if(!positive(daysAdvanced)||daysAdvanced===0||game.paused)return null;
        for(const entry of game.contracts.active) {
            const c=CONTRACT_BY_ID[entry.id];if(!c)continue;
            const goal=contractTerms(game,c,entry).goal;
            if(c.type==="earn" && positive(jobEarnings))
                entry.earned=Math.min(goal,entry.earned+jobEarnings);
            if(c.type==="work" && c.job===jobName)
                entry.worked=Math.min(goal,entry.worked+daysAdvanced);
        }
        const state=game.lifeEvents;
        if(state.pending || !positive(game.days) || game.days < state.nextAtDay)return null;
        const eligible=EVENTS.filter(function(e) {
            return taskUnlocked(game.taskData,e.unlock);
        });
        const alternatives=eligible.filter(function(e){return e.id!==state.lastEventId;});
        const candidates=alternatives.length?alternatives:eligible;
        if(!candidates.length)return null;
        const sample=typeof rng==="function"?rng():Math.random();
        const value=Number.isFinite(sample)?Math.max(0,Math.min(.9999999,sample)):0;
        const chosen=candidates[Math.floor(candidates.length*value)];
        state.pending={
            id:chosen.id,
            // Snapshot the actual displayed Income/day at event generation;
            // a later promotion cannot unexpectedly reprice a waiting choice.
            incomePerDay:Number.isFinite(currentDailyIncome) && currentDailyIncome>=0 ?
                Math.min(MAX_EVENT_AMOUNT,currentDailyIncome) : 0,
        };
        state.nextAtDay=game.days+EVENT_GAP_DAYS;
        return chosen;
    }
    function claim(game,id) {
        const c=CONTRACT_BY_ID[id];
        const state=game.contracts;
        if(!c || state.completed.includes(id))return {ok:false,message:"Not available to claim."};
        const entry=state.active.find(function(x){return x.id===id;});
        if(!entry)return {ok:false,message:"Contract is not active."};
        const terms=contractTerms(game,c,entry);
        if(progress(game,entry)<terms.goal)return {ok:false,message:"Contract is not complete."};
        // Coin rewards scale to the accepted skill level, not the level at claim.
        if(!positive(game.coins)||game.coins>MAX_SAFE_COINS-terms.reward)
            return {ok:false,message:"Balance cannot be safely updated."};
        game.coins+=terms.reward;
        state.active=state.active.filter(function(x){return x.id!==id;});
        state.completed.push(id);
        state.lifetimeCompleted=Math.min(1000000000,state.lifetimeCompleted+1);
        return {ok:true,message:c.title+" completed! +"+terms.reward.toLocaleString()+" coins."};
    }
    function abandon(game,id) {
        const before=game.contracts.active.length;
        game.contracts.active=game.contracts.active.filter(function(entry){return entry.id!==id;});
        return before!==game.contracts.active.length;
    }
    function eventDefinition(game) {
        const pending=game && game.lifeEvents && game.lifeEvents.pending;
        return pending?EVENT_BY_ID[pending.id]||null:null;
    }
    function chooseEvent(game,optionId) {
        const definition=eventDefinition(game);
        if(!definition)return {ok:false,message:"No active event."};
        const choice=definition.options.find(function(x){return x.id===optionId;});
        if(!choice)return {ok:false,message:"Unknown event choice."};
        const terms=eventOptionTerms(game,definition,choice);
        const displayLabel=eventChoiceLabel(game,definition,choice);
        if(!terms || !positive(game.coins) || game.coins+terms.coins<0 ||
            game.coins+terms.coins>MAX_SAFE_COINS)
            return {ok:false,message:terms && terms.coins<0?"Insufficient funds for that choice.":"Cannot safely change coin balance."};
        game.coins+=terms.coins;
        if(choice.boost) {
            game.lifeEvents.boost={
                type:choice.boost.type,bonus:choice.boost.bonus,
                untilDay:game.days+choice.boost.duration
            };
        }
        game.lifeEvents.pending=null;
        game.lifeEvents.lastEventId=definition.id;
        game.lifeEvents.nextAtDay=game.days+EVENT_GAP_DAYS;
        game.lifeEvents.lifetimeResolved=Math.min(1000000000,game.lifeEvents.lifetimeResolved+1);
        return {ok:true,message:definition.title+": "+displayLabel+"."};
    }
    function multiplier(game,type) {
        const boost=game && game.lifeEvents && game.lifeEvents.boost;
        if(!boost || boost.type!==type || !positive(game.days) ||
            !positive(boost.untilDay) || game.days>=boost.untilDay ||
            !positive(boost.bonus) || boost.bonus>.20)return 1;
        return 1+boost.bonus;
    }
    function resetLife(game) {
        const lifetimeC=game.contracts && game.contracts.lifetimeCompleted||0;
        const lifetimeE=game.lifeEvents && game.lifeEvents.lifetimeResolved||0;
        game.contracts=blankContracts();
        game.contracts.lifetimeCompleted=lifetimeC;
        game.lifeEvents=blankEvents(game.days);
        game.lifeEvents.lifetimeResolved=lifetimeE;
    }
    root.ProgressKnightWorld=Object.freeze({
        MAX_ACTIVE:MAX_ACTIVE,EVENT_GAP_DAYS:EVENT_GAP_DAYS,
        CONTRACTS:CONTRACTS,EVENTS:EVENTS,
        blankContracts:blankContracts,blankEvents:blankEvents,normalizeContracts:normalizeContracts,
        contractTerms:contractTerms,relevantSkill:relevantSkill,
        normalizeEvents:normalizeEvents,prepare:prepare,contractUnlocked:contractUnlocked,
        accept:accept,progress:progress,recordTick:recordTick,claim:claim,abandon:abandon,
        eventDefinition:eventDefinition,eventOptionTerms:eventOptionTerms,
        eventChoiceLabel:eventChoiceLabel,chooseEvent:chooseEvent,multiplier:multiplier,resetLife:resetLife,
    });
})(typeof window!=="undefined"?window:globalThis);
