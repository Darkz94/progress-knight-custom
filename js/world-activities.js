/* Progress Knight Custom — Random Life Events only.
 * Life Events advance exclusively during the existing ACTIVE game tick.
 * Historical contract data stays in old saves but has no gameplay handlers.
 * No wall-clock API, offline catch-up, passive XP, or catch-up payments.
 */
(function(root) {
    "use strict";
    const EVENT_GAP_DAYS=270;
    const MAX_SAFE_COINS=Number.MAX_SAFE_INTEGER;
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
         ],unlock:{job:"Merchant",level:5}},
        {id:"travelling-healer",title:"The Travelling Healer",icon:"🌿",
         text:"A travelling healer seeks help gathering herbs and offers to teach her craft.",
         options:[
            {id:"gather",label:"Gather medicinal herbs (+480 coins)",coins:480},
            {id:"lesson",label:"Learn herbal remedies (900 coins, +9% skill XP for 100 days)",
             coins:-900,boost:{type:"skillXp",bonus:0.09,duration:100}},
            {id:"decline",label:"Wish her safe travels",coins:0}
         ],unlock:{skill:"Concentration",level:10}},
        {id:"harvest-fair",title:"The Harvest Fair",icon:"🌾",
         text:"The farmers' guild holds a seasonal fair with generous prizes and training.",
         options:[
            {id:"trade",label:"Sell produce at the fair (+1,700 coins)",coins:1700},
            {id:"workshop",label:"Attend advanced farming workshops (2,600 coins, +9% job XP for 100 days)",
             coins:-2600,boost:{type:"jobXp",bonus:0.09,duration:100}},
            {id:"decline",label:"Return to your fields",coins:0}
         ],unlock:{job:"Farmer",level:10}},
        {id:"artisan-exhibition",title:"Artisan Exhibition",icon:"🏺",
         text:"Master artisans display their work and invite you to a rare technical seminar.",
         options:[
            {id:"exhibit",label:"Display your craftsmanship (+5,500 coins)",coins:5500},
            {id:"seminar",label:"Fund specialist instruction (8,000 coins, +12% skill XP for 110 days)",
             coins:-8000,boost:{type:"skillXp",bonus:0.12,duration:110}},
            {id:"leave",label:"Admire the exhibits",coins:0}
         ],unlock:{job:"Master Craftsman",level:5}},
        {id:"royal-tournament",title:"Royal Tournament",icon:"🏆",
         text:"Royal champions gather to compete and share advanced combat techniques.",
         options:[
            {id:"compete",label:"Enter the tournament (+22,000 coins)",coins:22000},
            {id:"train",label:"Train with the champions (28,000 coins, +15% job XP for 130 days)",
             coins:-28000,boost:{type:"jobXp",bonus:0.15,duration:130}},
            {id:"watch",label:"Watch from the stands",coins:0}
         ],unlock:{job:"Royal Guard",level:10}}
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
        return option.label.replace(/[\d,]+ coins\b/i,
            Math.abs(terms.coins).toLocaleString("en-US")+" coins");
    }
    function isRecord(x) {return x !== null && typeof x === "object" && !Array.isArray(x);}
    function positive(x) {return Number.isFinite(x) && x >= 0;}
    function safeInt(x) {return Number.isInteger(x) && x >= 0 && x <= 1000000000;}
    function blankEvents(day) {
        return {pending:null,nextAtDay:(positive(day)?day:365*14)+EVENT_GAP_DAYS,
            lastEventId:null,boost:null,lifetimeResolved:0};
    }
    function taskUnlocked(tasks,unlock) {
        if (!unlock) return true;
        const task = tasks && tasks[unlock.job || unlock.skill];
        return !!(task && positive(task.level) && task.level >= unlock.level);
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
        game.lifeEvents=normalizeEvents(game.lifeEvents,game.days);
    }
    function recordTick(game,daysAdvanced,rng,currentDailyIncome) {
        // Called only after positive in-game days advance during active play.
        if(!positive(daysAdvanced)||daysAdvanced===0||game.paused)return null;
        const state=game.lifeEvents;
        if(state.pending||!positive(game.days)||game.days<state.nextAtDay)return null;
        const eligible=EVENTS.filter(function(e){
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
            // Event choices are priced against income/day at encounter time.
            incomePerDay:Number.isFinite(currentDailyIncome)&&currentDailyIncome>=0?
                Math.min(MAX_EVENT_AMOUNT,currentDailyIncome):0
        };
        state.nextAtDay=game.days+EVENT_GAP_DAYS;
        return chosen;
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
        const lifetime=game.lifeEvents&&game.lifeEvents.lifetimeResolved||0;
        game.lifeEvents=blankEvents(game.days);
        game.lifeEvents.lifetimeResolved=lifetime;
        // Retired contract data is untouched for historical save compatibility.
    }
    root.ProgressKnightWorld=Object.freeze({
        EVENT_GAP_DAYS,EVENTS,blankEvents,normalizeEvents,prepare,
        recordTick,eventDefinition,eventOptionTerms,eventChoiceLabel,
        chooseEvent,multiplier,resetLife
    });
})(typeof window!=="undefined"?window:globalThis);
