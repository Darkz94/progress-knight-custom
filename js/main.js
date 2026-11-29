var gameData = {
    saveVersion: 5,
    taskData: {},
    itemData: {},

    coins: 0,
    days: 365 * 14,
    evil: 0,
    paused: false,
    timeWarpingEnabled: true,

    rebirthOneCount: 0,
    rebirthTwoCount: 0,

    currentJob: null,
    currentSkill: null,
    currentProperty: null,
    currentMisc: null,
    automation: {
        shop: { purchased: false, enabled: false },
        career: { purchased: false, enabled: false },
    },
    studyPlanner: { enabled: false, entries: {} },
    achievements: { completed: {} },
    equipment: { owned: {}, equipped: { weapon: null, armour: null, tool: null, accessory: null } },
    contracts: { active: [], completed: [], lifetimeCompleted: 0 },
    lifeEvents: { pending: null, nextAtDay: 365 * 14 + 270, lastEventId: null,
        boost: null, lifetimeResolved: 0 },
    businesses: { owned: {}, lifetimeRevenue: 0 },
    companions: { roster: {}, lifetimeHired: 0 },
}

var tempData = {}

var skillWithLowestMaxXp = null

const autoPromoteElement = document.getElementById("autoPromote")
const autoLearnElement = document.getElementById("autoLearn")

const updateSpeed = 20
const AUTOMATION_COSTS = Object.freeze({ shop: 25000, career: 75000 })

const baseLifespan = 365 * 70

const baseGameSpeed = 4

const permanentUnlocks = ["Scheduling", "Shop", "Automation", "Quick task display"]

const jobBaseData = {
    "Beggar": {name: "Beggar", maxXp: 50, income: 5},
    "Farmer": {name: "Farmer", maxXp: 100, income: 9},
    "Fisherman": {name: "Fisherman", maxXp: 200, income: 15},
    "Miner": {name: "Miner", maxXp: 400, income: 40},
    "Blacksmith": {name: "Blacksmith", maxXp: 800, income: 80},
    "Merchant": {name: "Merchant", maxXp: 1600, income: 150},

    "Squire": {name: "Squire", maxXp: 100, income: 5},
    "Footman": {name: "Footman", maxXp: 1000, income: 50},
    "Veteran footman": {name: "Veteran footman", maxXp: 10000, income: 120},
    "Knight": {name: "Knight", maxXp: 100000, income: 300},
    "Veteran knight": {name: "Veteran knight", maxXp: 1000000, income: 1000},
    "Elite knight": {name: "Elite knight", maxXp: 7500000, income: 3000},
    "Holy knight": {name: "Holy knight", maxXp: 40000000, income: 15000},
    "Legendary knight": {name: "Legendary knight", maxXp: 150000000, income: 50000},

    "Student": {name: "Student", maxXp: 100000, income: 100},
    "Apprentice mage": {name: "Apprentice mage", maxXp: 1000000, income: 1000},
    "Mage": {name: "Mage", maxXp: 10000000, income: 7500},
    "Wizard": {name: "Wizard", maxXp: 100000000, income: 50000},
    "Master wizard": {name: "Master wizard", maxXp: 10000000000, income: 250000},
    "Chairman": {name: "Chairman", maxXp: 1000000000000, income: 1000000},

    // Alternative progression branches. Original jobs and career paths are unchanged.
    "Carpenter": {name: "Carpenter", maxXp: 2200, income: 125},
    "Master Craftsman": {name: "Master Craftsman", maxXp: 19000, income: 750},
    "Alchemist": {name: "Alchemist", maxXp: 250000, income: 12000},
    "Guild Merchant": {name: "Guild Merchant", maxXp: 4500000, income: 150000},

    "Royal Guard": {name: "Royal Guard", maxXp: 800000, income: 1200},
    "Commander": {name: "Commander", maxXp: 8000000, income: 9000},
    "Champion": {name: "Champion", maxXp: 70000000, income: 70000},
    "Dragon Hunter": {name: "Dragon Hunter", maxXp: 600000000, income: 450000},

    "Enchanter": {name: "Enchanter", maxXp: 2000000, income: 4500},
    "Sorcerer": {name: "Sorcerer", maxXp: 22000000, income: 55000},
    "Archmage": {name: "Archmage", maxXp: 180000000, income: 275000},
    "Grand Magister": {name: "Grand Magister", maxXp: 1200000000, income: 1500000},
}

const skillBaseData = {
    "Concentration": {name: "Concentration", maxXp: 100, effect: 0.01, description: "Skill xp"},
    "Productivity": {name: "Productivity", maxXp: 100, effect: 0.01, description: "Job xp"},
    "Bargaining": {name: "Bargaining", maxXp: 100, effect: -0.01, description: "Expenses"},
    "Meditation": {name: "Meditation", maxXp: 100, effect: 0.01, description: "Happiness"},

    "Strength": {name: "Strength", maxXp: 100, effect: 0.01, description: "Military pay"},
    "Battle tactics": {name: "Battle tactics", maxXp: 100, effect: 0.01, description: "Military xp"},
    "Muscle memory": {name: "Muscle memory", maxXp: 100, effect: 0.01, description: "Strength xp"},

    "Mana control": {name: "Mana control", maxXp: 100, effect: 0.01, description: "T.A.A. xp"},
    "Immortality": {name: "Immortality", maxXp: 100, effect: 0.01, description: "Longer lifespan"},
    "Time warping": {name: "Time warping", maxXp: 100, effect: 0.01, description: "Gamespeed"},
    "Super immortality": {name: "Super immortality", maxXp: 100, effect: 0.01, description: "Longer lifespan"},

    "Dark influence": {name: "Dark influence", maxXp: 100, effect: 0.01, description: "All xp"},
    "Evil control": {name: "Evil control", maxXp: 100, effect: 0.01, description: "Evil gain"},
    "Intimidation": {name: "Intimidation", maxXp: 100, effect: -0.01, description: "Expenses"},
    "Demon training": {name: "Demon training", maxXp: 100, effect: 0.01, description: "All xp"},
    "Blood meditation": {name: "Blood meditation", maxXp: 100, effect: 0.01, description: "Evil gain"},
    "Demon's wealth": {name: "Demon's wealth", maxXp: 100, effect: 0.002, description: "Job pay"},
    
}

const itemBaseData = {
    "Homeless": {name: "Homeless", expense: 0, effect: 1},
    "Tent": {name: "Tent", expense: 15, effect: 1.4},
    "Wooden hut": {name: "Wooden hut", expense: 100, effect: 2},
    "Cottage": {name: "Cottage", expense: 750, effect: 3.5},
    "House": {name: "House", expense: 3000, effect: 6},
    "Large house": {name: "Large house", expense: 25000, effect: 12},
    "Small palace": {name: "Small palace", expense: 300000, effect: 25},
    "Grand palace": {name: "Grand palace", expense: 5000000, effect: 60},

    "Book": {name: "Book", expense: 10, effect: 1.5, description: "Skill xp"},
    "Dumbbells": {name: "Dumbbells", expense: 50, effect: 1.5, description: "Strength xp"},
    "Personal squire": {name: "Personal squire", expense: 200, effect: 2, description: "Job xp"},
    "Steel longsword": {name: "Steel longsword", expense: 1000, effect: 2, description: "Military xp"},
    "Butler": {name: "Butler", expense: 7500, effect: 1.5, description: "Happiness"},
    "Sapphire charm": {name: "Sapphire charm", expense: 50000, effect: 3, description: "Magic xp"},
    "Study desk": {name: "Study desk", expense: 1000000, effect: 2, description: "Skill xp"},
    "Library": {name: "Library", expense: 10000000, effect: 1.5, description: "Skill xp"},
}

const jobCategories = {
    "Common work": ["Beggar", "Farmer", "Fisherman", "Miner", "Blacksmith", "Merchant"],
    "Military" : ["Squire", "Footman", "Veteran footman", "Knight", "Veteran knight", "Elite knight", "Holy knight", "Legendary knight"],
    "The Arcane Association" : ["Student", "Apprentice mage", "Mage", "Wizard", "Master wizard", "Chairman"],
    "Guild Professions": ["Carpenter", "Master Craftsman", "Alchemist", "Guild Merchant"],
    "Royal Vanguard": ["Royal Guard", "Commander", "Champion", "Dragon Hunter"],
    "High Arcana": ["Enchanter", "Sorcerer", "Archmage", "Grand Magister"],
}

const skillCategories = {
    "Fundamentals": ["Concentration", "Productivity", "Bargaining", "Meditation"],
    "Combat": ["Strength", "Battle tactics", "Muscle memory"],
    "Magic": ["Mana control", "Immortality", "Time warping", "Super immortality"],
    "Dark magic": ["Dark influence", "Evil control", "Intimidation", "Demon training", "Blood meditation", "Demon's wealth"]
}

const itemCategories = {
    "Properties": ["Homeless", "Tent", "Wooden hut", "Cottage", "House", "Large house", "Small palace", "Grand palace"],
    "Misc": ["Book", "Dumbbells", "Personal squire", "Steel longsword", "Butler", "Sapphire charm", "Study desk", "Library"]
}

const headerRowColors = {
    "Common work": "#55a630",
    "Military": "#e63946",
    "The Arcane Association": "#C71585",
    "Fundamentals": "#4a4e69",
    "Combat": "#ff704d",
    "Magic": "#875F9A",
    "Dark magic": "#73000f",
    "Properties": "#219ebc",
    "Misc": "#b56576",
    "Guild Professions": "#996735",
    "Royal Vanguard": "#466c9d",
    "High Arcana": "#5e45a5",
}

const tooltips = {
    "Beggar": "Struggle day and night for a couple of copper coins. It feels like you are at the brink of death each day.",
    "Farmer": "Plow the fields and grow the crops. It's not much but it's honest work.",
    "Fisherman": "Reel in various fish and sell them for a handful of coins. A relaxing but still a poor paying job.",
    "Miner": "Delve into dangerous caverns and mine valuable ores. The pay is quite meager compared to the risk involved.",
    "Blacksmith": "Smelt ores and carefully forge weapons for the military. A respectable and OK paying commoner job.",
    "Merchant": "Travel from town to town, bartering fine goods. The job pays decently well and is a lot less manually-intensive.",

    "Squire": "Carry around your knight's shield and sword along the battlefield. Very meager pay but the work experience is quite valuable.",
    "Footman": "Put down your life to battle with enemy soldiers. A courageous, respectable job but you are still worthless in the grand scheme of things.",
    "Veteran footman": "More experienced and useful than the average footman, take out the enemy forces in battle with your might. The pay is not that bad.",
    "Knight": "Slash and pierce through enemy soldiers with ease, while covered in steel from head to toe. A decently paying and very respectable job.",
    "Veteran knight": "Utilising your unmatched combat ability, slaugher enemies effortlessly. Most footmen in the military would never be able to acquire such a well paying job like this.",
    "Elite knight": "Obliterate squadrons of enemy soldiers in one go with extraordinary proficiency, while equipped with the finest gear. Such a feared unit on the battlefield is paid extremely well.",
    "Holy knight": "Collapse entire armies in mere seconds with your magically imbued blade. The handful of elite knights who attain this level of power are showered with coins.",
    "Legendary knight": "Feared worldwide, obliterate entire nations in a blink of an eye. Roughly every century, only one holy knight is worthy of receiving such an esteemed title.",

    "Student": "Study the theory of mana and practice basic spells. There is minor pay to cover living costs, however, this is a necessary stage in becoming a mage.",
    "Apprentice mage": "Under the supervision of a mage, perform basic spells against enemies in battle. Generous pay will be provided to cover living costs.",
    "Mage": "Turn the tides of battle through casting intermediate spells and mentor other apprentices. The pay for this particular job is extremely high.",
    "Wizard": "Utilise advanced spells to ravage and destroy entire legions of enemy soldiers. Only a small percentage of mages deserve to attain this role and are rewarded with an insanely high pay.",
    "Master wizard": "Blessed with unparalleled talent, perform unbelievable feats with magic at will. It is said that a master wizard has enough destructive power to wipe an empire off the map.",
    "Chairman": "Spend your days administrating The Arcane Association and investigate the concepts of true immortality. The chairman receives ludicrous amounts of pay daily.",

    "Carpenter": "Build fine wooden structures and discover the profits of masterful craftsmanship.",
    "Master Craftsman": "Oversee skilled artisans and construct masterpieces for wealthy patrons.",
    "Alchemist": "Turn rare materials and magical knowledge into profitable creations.",
    "Guild Merchant": "Lead an elite trading guild and manage its most valuable contracts.",
    "Royal Guard": "Serve the crown after proving yourself on the battlefield.",
    "Commander": "Direct soldiers and organize campaigns against formidable enemies.",
    "Champion": "Represent the kingdom as an elite warrior renowned for tactical prowess.",
    "Dragon Hunter": "Take on legendary monsters and receive royal rewards.",
    "Enchanter": "Imbue artifacts with magic and earn the patronage of powerful nobles.",
    "Sorcerer": "Master advanced mana techniques and earn substantial arcane income.",
    "Archmage": "Guide lesser mages and command powerful spellcraft.",
    "Grand Magister": "Lead the highest circle of the magical order.",

    "Concentration": "Improve your learning speed through practising intense concentration activities.",
    "Productivity": "Learn to procrastinate less at work and receive more job experience per day.",
    "Bargaining": "Study the tricks of the trade and persuasive skills to lower any type of expense.",
    "Meditation": "Fill your mind with peace and tranquility to tap into greater happiness from within.",

    "Strength": "Condition your body and strength through harsh training. Stronger individuals are paid more in the military.",
    "Battle tactics": "Create and revise battle strategies, improving experience gained in the military.",
    "Muscle memory": "Strengthen your neurons through habit and repetition, improving strength gains throughout the body.",

    "Mana control": "Strengthen your mana channels throughout your body, aiding you in becoming a more powerful magical user.",
    "Immortality": "Lengthen your lifespan through the means of magic. However, is this truly the immortality you have tried seeking for...?",
    "Time warping": "Bend space and time through forbidden techniques, resulting in a faster gamespeed.",
    "Super immortality": "Through harnessing ancient, forbidden techniques, lengthen your lifespan drastically beyond comprehension.",

    "Dark influence": "Encompass yourself with formidable power bestowed upon you by evil, allowing you to pick up and absorb any job or skill with ease.",
    "Evil control": "Tame the raging and growing evil within you, improving evil gain in-between rebirths.",
    "Intimidation": "Learn to emit a devilish aura which strikes extreme fear into other merchants, forcing them to give you heavy discounts.",
    "Demon training": "A mere human body is too feeble and weak to withstand evil. Train with forbidden methods to slowly manifest into a demon, capable of absorbing knowledge rapidly.",
    "Blood meditation": "Grow and culture the evil within you through the sacrifise of other living beings, drastically increasing evil gain.",
    "Demon's wealth": "Through the means of dark magic, multiply the raw matter of the coins you receive from your job.",

    "Homeless": "Sleep on the uncomfortable, filthy streets while almost freezing to death every night. It cannot get any worse than this.",
    "Tent": "A thin sheet of tattered cloth held up by a couple of feeble, wooden sticks. Horrible living conditions but at least you have a roof over your head.",
    "Wooden hut": "Shabby logs and dirty hay glued together with horse manure. Much more sturdy than a tent, however, the stench isn't very pleasant.",
    "Cottage": "Structured with a timber frame and a thatched roof. Provides decent living conditions for a fair price.",
    "House": "A building formed from stone bricks and sturdy timber, which contains a few rooms. Although quite expensive, it is a comfortable abode.",
    "Large house": "Much larger than a regular house, which boasts even more rooms and multiple floors. The building is quite spacious but comes with a hefty price tag.",
    "Small palace": "A very rich and meticulously built structure rimmed with fine metals such as silver. Extremely high expenses to maintain for a lavish lifestyle.",
    "Grand palace": "A grand residence completely composed of gold and silver. Provides the utmost luxurious and comfortable living conditions possible for a ludicrous price.",

    "Book": "A place to write down all your thoughts and discoveries, allowing you to learn a lot more quickly.",
    "Dumbbells": "Heavy tools used in strenuous exercise to toughen up and accumulate strength even faster than before. ",
    "Personal squire": "Assists you in completing day to day activities, giving you more time to be productive at work.",
    "Steel longsword": "A fine blade used to slay enemies even quicker in combat and therefore gain more experience.",
    "Butler": "Keeps your household clean at all times and also prepares three delicious meals per day, leaving you in a happier, stress-free mood.",
    "Sapphire charm": "Embedded with a rare sapphire, this charm activates more mana channels within your body, providing a much easier time learning magic.",
    "Study desk": "A dedicated area which provides many fine stationary and equipment designed for furthering your progress in research.",
    "Library": "Stores a collection of books, each containing vast amounts of information from basic life skills to complex magic spells.",
}

const units = ["", "k", "M", "B", "T", "q", "Q", "Sx", "Sp", "Oc"];

const jobTabButton = document.getElementById("jobTabButton")

function getBaseLog(x, y) {
    return Math.log(y) / Math.log(x);
}
  
function getBindedTaskEffect(taskName) {
    var task = gameData.taskData[taskName]
    return task.getEffect.bind(task)
}

function getBindedItemEffect(itemName) {
    var item = gameData.itemData[itemName]
    return item.getEffect.bind(item)
}

function addMultipliers() {
    for (taskName in gameData.taskData) {
        var task = gameData.taskData[taskName]

        task.xpMultipliers = []
        if (task instanceof Job) task.incomeMultipliers = []

        task.xpMultipliers.push(task.getMaxLevelMultiplier.bind(task))
        task.xpMultipliers.push(getHappiness)
        task.xpMultipliers.push(getBindedTaskEffect("Dark influence"))
        task.xpMultipliers.push(getBindedTaskEffect("Demon training"))
        if (task instanceof Job) {
            // Equipment is additive to the original multiplier chain and only
            // contributes when bought and equipped during the current life.
            task.xpMultipliers.push(function() {
                return ProgressKnightEquipment.multiplier(gameData, "jobXp")
            })
            task.xpMultipliers.push(function() {
                return ProgressKnightWorld.multiplier(gameData, "jobXp")
            })
            task.xpMultipliers.push(function() {
                return ProgressKnightEconomy.multiplier(gameData, "jobXp")
            })
            if (jobCategories["Guild Professions"].includes(task.name) ||
                jobCategories["Common work"].includes(task.name)) {
                task.xpMultipliers.push(function() {
                    return ProgressKnightEquipment.multiplier(gameData, "commonXp")
                })
                task.xpMultipliers.push(function() {
                    return ProgressKnightEconomy.multiplier(gameData, "commonXp")
                })
            }
        } else if (task instanceof Skill) {
            task.xpMultipliers.push(function() {
                return ProgressKnightEquipment.multiplier(gameData, "skillXp")
            })
            task.xpMultipliers.push(function() {
                return ProgressKnightWorld.multiplier(gameData, "skillXp")
            })
            task.xpMultipliers.push(function() {
                return ProgressKnightEconomy.multiplier(gameData, "skillXp")
            })
        }

        if (task instanceof Job) {
            task.incomeMultipliers.push(task.getLevelMultiplier.bind(task))
            task.incomeMultipliers.push(getBindedTaskEffect("Demon's wealth"))
            task.xpMultipliers.push(getBindedTaskEffect("Productivity"))
            task.xpMultipliers.push(getBindedItemEffect("Personal squire"))    
        } else if (task instanceof Skill) {
            task.xpMultipliers.push(getBindedTaskEffect("Concentration"))
            task.xpMultipliers.push(getBindedItemEffect("Book"))
            task.xpMultipliers.push(getBindedItemEffect("Study desk"))
            task.xpMultipliers.push(getBindedItemEffect("Library"))
        }

        if (jobCategories["Military"].includes(task.name) ||
            jobCategories["Royal Vanguard"].includes(task.name)) {
            task.xpMultipliers.push(function() {
                return ProgressKnightEquipment.multiplier(gameData, "militaryXp")
            })
            task.xpMultipliers.push(function() {
                return ProgressKnightEconomy.multiplier(gameData, "militaryXp")
            })
            task.incomeMultipliers.push(getBindedTaskEffect("Strength"))
            task.xpMultipliers.push(getBindedTaskEffect("Battle tactics"))
            task.xpMultipliers.push(getBindedItemEffect("Steel longsword"))
        } else if (task.name == "Strength") {
            task.xpMultipliers.push(getBindedTaskEffect("Muscle memory"))
            task.xpMultipliers.push(getBindedItemEffect("Dumbbells"))
        } else if (skillCategories["Magic"].includes(task.name)) {
            task.xpMultipliers.push(getBindedItemEffect("Sapphire charm"))
            task.xpMultipliers.push(function() {
                return ProgressKnightEconomy.multiplier(gameData, "magicXp")
            })
        } else if (jobCategories["The Arcane Association"].includes(task.name) ||
            jobCategories["High Arcana"].includes(task.name)) {
            task.xpMultipliers.push(getBindedTaskEffect("Mana control"))
            task.xpMultipliers.push(function() {
                return ProgressKnightEconomy.multiplier(gameData, "magicXp")
            })
        } else if (skillCategories["Dark magic"].includes(task.name)) {
            task.xpMultipliers.push(getEvil)
        }
    }

    for (itemName in gameData.itemData) {
        var item = gameData.itemData[itemName]
        item.expenseMultipliers = []
        item.expenseMultipliers.push(getBindedTaskEffect("Bargaining"))
        item.expenseMultipliers.push(getBindedTaskEffect("Intimidation"))
    }
}

function setCustomEffects() {
    var bargaining = gameData.taskData["Bargaining"]
    bargaining.getEffect = function() {
        var multiplier = 1 - getBaseLog(7, bargaining.level + 1) / 10
        if (multiplier < 0.1) {multiplier = 0.1}
        return multiplier
    }

    var intimidation = gameData.taskData["Intimidation"]
    intimidation.getEffect = function() {
        var multiplier = 1 - getBaseLog(7, intimidation.level + 1) / 10
        if (multiplier < 0.1) {multiplier = 0.1}
        return multiplier
    }

    var timeWarping = gameData.taskData["Time warping"]
    timeWarping.getEffect = function() {
        var multiplier = 1 + getBaseLog(13, timeWarping.level + 1) 
        return multiplier
    }

    var immortality = gameData.taskData["Immortality"]
    immortality.getEffect = function() {
        var multiplier = 1 + getBaseLog(33, immortality.level + 1) 
        return multiplier
    }
}

function getHappiness() {
    var meditationEffect = getBindedTaskEffect("Meditation")
    var butlerEffect = getBindedItemEffect("Butler")
    var happiness = meditationEffect() * butlerEffect() * gameData.currentProperty.getEffect()
    return happiness
}

function getEvil() {
    return gameData.evil
}

function applyMultipliers(value, multipliers) {
    var finalMultiplier = 1
    multipliers.forEach(function(multiplierFunction) {
        var multiplier = multiplierFunction()
        finalMultiplier *= multiplier
    })
    var finalValue = Math.round(value * finalMultiplier)
    return finalValue
}

function applySpeed(value) {
    finalValue = value * getGameSpeed() / updateSpeed
    return finalValue
}

function getEvilGain() {
    var evilControl = gameData.taskData["Evil control"]
    var bloodMeditation = gameData.taskData["Blood meditation"]
    var evil = evilControl.getEffect() * bloodMeditation.getEffect()
    return evil
}

function getGameSpeed() {
    var timeWarping = gameData.taskData["Time warping"]
    var timeWarpingSpeed = gameData.timeWarpingEnabled ? timeWarping.getEffect() : 1
    var gameSpeed = baseGameSpeed * +!gameData.paused * +isAlive() * timeWarpingSpeed
    return gameSpeed
}

function applyExpenses() {
    var coins = applySpeed(getExpense())
    gameData.coins -= coins
    if (gameData.coins < 0) {    
        goBankrupt()
    }
}

function getExpense() {
    var expense = 0
    expense += gameData.currentProperty.getExpense()
    for (misc of gameData.currentMisc) {
        expense += misc.getExpense()
    }
    expense += ProgressKnightEconomy.dailyExpenses(gameData)
    return expense
}

function goBankrupt() {
    gameData.coins = 0
    gameData.currentProperty = gameData.itemData["Homeless"]
    gameData.currentMisc = []
    // Retain invested assets and training, but stop all wages and upkeep.
    ProgressKnightEconomy.suspendOnBankruptcy(gameData)
}

function setTab(element, selectedTab) {

    var tabs = Array.prototype.slice.call(document.getElementsByClassName("tab"))
    tabs.forEach(function(tab) {
        tab.style.display = "none"
    })
    document.getElementById(selectedTab).style.display = "block"

    var tabButtons = document.getElementsByClassName("tabButton")
    for (tabButton of tabButtons) {
        tabButton.classList.remove("w3-blue-gray")
    }
    element.classList.add("w3-blue-gray")
}

function setPause() {
    gameData.paused = !gameData.paused
}

function setTimeWarping() {
    gameData.timeWarpingEnabled = !gameData.timeWarpingEnabled
}

function setTask(taskName) {
    var task = gameData.taskData[taskName]
    task instanceof Job ? gameData.currentJob = task : gameData.currentSkill = task
}

function setProperty(propertyName) {
    var property = gameData.itemData[propertyName]
    gameData.currentProperty = property
}

function setMisc(miscName) {
    var misc = gameData.itemData[miscName]
    if (gameData.currentMisc.includes(misc)) {
        for (i = 0; i < gameData.currentMisc.length; i++) {
            if (gameData.currentMisc[i] == misc) {
                gameData.currentMisc.splice(i, 1)
            }
        }
    } else {
        gameData.currentMisc.push(misc)
    }
}

function createData(data, baseData) {
    for (key in baseData) {
        var entity = baseData[key]
        createEntity(data, entity)
    }
}

function createEntity(data, entity) {
    if ("income" in entity) {data[entity.name] = new Job(entity)}
    else if ("maxXp" in entity) {data[entity.name] = new Skill(entity)}
    else {data[entity.name] = new Item(entity)}
    data[entity.name].id = "row " + entity.name
}

function createRequiredRow(categoryName) {
    var requiredRow = document.getElementsByClassName("requiredRowTemplate")[0].content.firstElementChild.cloneNode(true)
    requiredRow.classList.add("requiredRow")
    requiredRow.classList.add(removeSpaces(categoryName))
    requiredRow.id = categoryName
    return requiredRow
}

function createHeaderRow(templates, categoryType, categoryName) {
    var headerRow = templates.headerRow.content.firstElementChild.cloneNode(true)
    headerRow.getElementsByClassName("category")[0].textContent = categoryName
    if (categoryType != itemCategories) {
        headerRow.getElementsByClassName("valueType")[0].textContent = categoryType == jobCategories ? "Income/day" : "Effect"
    }

    headerRow.style.backgroundColor = headerRowColors[categoryName]
    headerRow.style.color = "#ffffff"
    headerRow.classList.add(removeSpaces(categoryName))
    headerRow.classList.add("headerRow")
    
    return headerRow
}

function createRow(templates, name, categoryName, categoryType) {
    var row = templates.row.content.firstElementChild.cloneNode(true)
    row.getElementsByClassName("name")[0].textContent = name
    row.getElementsByClassName("tooltipText")[0].textContent = tooltips[name]
    row.id = "row " + name
    if (categoryType != itemCategories) {
        row.getElementsByClassName("progressBar")[0].onclick = function() {setTask(name)}
    } else {
        row.getElementsByClassName("button")[0].onclick = categoryName == "Properties" ? function() {setProperty(name)} : function() {setMisc(name)}
    }

    return row
}

function createAllRows(categoryType, tableId) {
    var templates = {
        headerRow: document.getElementsByClassName(categoryType == itemCategories ? "headerRowItemTemplate" : "headerRowTaskTemplate")[0],
        row: document.getElementsByClassName(categoryType == itemCategories ? "rowItemTemplate" : "rowTaskTemplate")[0],
    }

    var table = document.getElementById(tableId)

    for (categoryName in categoryType) {
        var headerRow = createHeaderRow(templates, categoryType, categoryName)
        table.appendChild(headerRow)
        
        var category = categoryType[categoryName]
        category.forEach(function(name) {
            var row = createRow(templates, name, categoryName, categoryType)
            table.appendChild(row)       
        })

        var requiredRow = createRequiredRow(categoryName)
        table.append(requiredRow)
    }
}

function updateQuickTaskDisplay(taskType) {
    var currentTask = taskType == "job" ? gameData.currentJob : gameData.currentSkill
    var quickTaskDisplayElement = document.getElementById("quickTaskDisplay")
    var progressBar = quickTaskDisplayElement.getElementsByClassName(taskType)[0]
    progressBar.getElementsByClassName("name")[0].textContent = currentTask.name + " lvl " + currentTask.level
    progressBar.getElementsByClassName("progressFill")[0].style.width = currentTask.xp / currentTask.getMaxXp() * 100 + "%"
}

function updateRequiredRows(data, categoryType) {
    var requiredRows = document.getElementsByClassName("requiredRow")
    for (requiredRow of requiredRows) {
        var nextEntity = null
        var category = categoryType[requiredRow.id] 
        if (category == null) {continue}
        for (i = 0; i < category.length; i++) {
            var entityName = category[i]
            if (i >= category.length - 1) break
            var requirements = gameData.requirements[entityName]
            if (requirements && i == 0) {
                if (!requirements.isCompleted()) {
                    nextEntity = data[entityName]
                    break
                }
            }

            var nextIndex = i + 1
            if (nextIndex >= category.length) {break}
            var nextEntityName = category[nextIndex]
            nextEntityRequirements = gameData.requirements[nextEntityName]

            if (!nextEntityRequirements.isCompleted()) {
                nextEntity = data[nextEntityName]
                break
            }       
        }

        if (nextEntity == null) {
            requiredRow.classList.add("hiddenTask")           
        } else {
            requiredRow.classList.remove("hiddenTask")
            var requirementObject = gameData.requirements[nextEntity.name]
            var requirements = requirementObject.requirements

            var coinElement = requiredRow.getElementsByClassName("coins")[0]
            var levelElement = requiredRow.getElementsByClassName("levels")[0]
            var evilElement = requiredRow.getElementsByClassName("evil")[0]

            coinElement.classList.add("hiddenTask")
            levelElement.classList.add("hiddenTask")
            evilElement.classList.add("hiddenTask")

            var finalText = ""
            if (data == gameData.taskData) {
                if (requirementObject instanceof EvilRequirement) {
                    evilElement.classList.remove("hiddenTask")
                    evilElement.textContent = format(requirements[0].requirement) + " evil"
                } else {
                    levelElement.classList.remove("hiddenTask")
                    for (requirement of requirements) {
                        var task = gameData.taskData[requirement.task]
                        if (task.level >= requirement.requirement) continue
                        var text = " " + requirement.task + " level " + format(task.level) + "/" + format(requirement.requirement) + ","
                        finalText += text
                    }
                    finalText = finalText.substring(0, finalText.length - 1)
                    levelElement.textContent = finalText
                }
            } else if (data == gameData.itemData) {
                coinElement.classList.remove("hiddenTask")
                formatCoins(requirements[0].requirement, coinElement)
            }
        }   
    }
}

function updateTaskRows() {
    for (key in gameData.taskData) {
        var task = gameData.taskData[key]
        var row = document.getElementById("row " + task.name)
        row.getElementsByClassName("level")[0].textContent = task.level
        row.getElementsByClassName("xpGain")[0].textContent = format(task.getXpGain())
        row.getElementsByClassName("xpLeft")[0].textContent = format(task.getXpLeft())

        var maxLevel = row.getElementsByClassName("maxLevel")[0]
        maxLevel.textContent = task.maxLevel
        gameData.rebirthOneCount > 0 ? maxLevel.classList.remove("hidden") : maxLevel.classList.add("hidden")

        var progressFill = row.getElementsByClassName("progressFill")[0]
        progressFill.style.width = task.xp / task.getMaxXp() * 100 + "%"
        task == gameData.currentJob || task == gameData.currentSkill ? progressFill.classList.add("current") : progressFill.classList.remove("current")

        var valueElement = row.getElementsByClassName("value")[0]
        valueElement.getElementsByClassName("income")[0].style.display = task instanceof Job
        valueElement.getElementsByClassName("effect")[0].style.display = task instanceof Skill

        var skipSkillElement = row.getElementsByClassName("skipSkill")[0]
        skipSkillElement.style.display = task instanceof Skill && autoLearnElement.checked ? "block" : "none"

        if (task instanceof Job) {
            formatCoins(task.getIncome(), valueElement.getElementsByClassName("income")[0])
        } else {
            valueElement.getElementsByClassName("effect")[0].textContent = task.getEffectDescription()
        }
    }
}

function updateItemRows() {
    for (key in gameData.itemData) {
        var item = gameData.itemData[key]
        var row = document.getElementById("row " + item.name)
        var button = row.getElementsByClassName("button")[0]
        button.disabled = gameData.coins < item.getExpense()
        var active = row.getElementsByClassName("active")[0]
        var color = itemCategories["Properties"].includes(item.name) ? headerRowColors["Properties"] : headerRowColors["Misc"]
        active.style.backgroundColor = gameData.currentMisc.includes(item) || item == gameData.currentProperty ? color : "white"
        row.getElementsByClassName("effect")[0].textContent = item.getEffectDescription()
        formatCoins(item.getExpense(), row.getElementsByClassName("expense")[0])
    }
}

function updateHeaderRows(categories) {
    for (categoryName in categories) {
        var className = removeSpaces(categoryName)
        var headerRow = document.getElementsByClassName(className)[0]
        var maxLevelElement = headerRow.getElementsByClassName("maxLevel")[0]
        gameData.rebirthOneCount > 0 ? maxLevelElement.classList.remove("hidden") : maxLevelElement.classList.add("hidden")
        var skipSkillElement = headerRow.getElementsByClassName("skipSkill")[0]
        skipSkillElement.style.display = categories == skillCategories && autoLearnElement.checked ? "block" : "none"
    }
}

function updateText() {
    //Sidebar
    document.getElementById("ageDisplay").textContent = daysToYears(gameData.days)
    document.getElementById("dayDisplay").textContent = getDay()
    document.getElementById("lifespanDisplay").textContent = daysToYears(getLifespan())
    document.getElementById("pauseButton").textContent = gameData.paused ? "Play" : "Pause"

    formatCoins(gameData.coins, document.getElementById("coinDisplay"))
    setSignDisplay()
    formatCoins(getNet(), document.getElementById("netDisplay"))
    formatCoins(getIncome(), document.getElementById("incomeDisplay"))
    formatCoins(getExpense(), document.getElementById("expenseDisplay"))

    document.getElementById("happinessDisplay").textContent = getHappiness().toFixed(1)

    document.getElementById("evilDisplay").textContent = gameData.evil.toFixed(1)
    document.getElementById("evilGainDisplay").textContent = getEvilGain().toFixed(1)

    document.getElementById("timeWarpingDisplay").textContent = "x" + gameData.taskData["Time warping"].getEffect().toFixed(2)
    document.getElementById("timeWarpingButton").textContent = gameData.timeWarpingEnabled ? "Disable warp" : "Enable warp"
}

function setSignDisplay() {
    var signDisplay = document.getElementById("signDisplay")
    if (getIncome() > getExpense()) {
        signDisplay.textContent = "+"
        signDisplay.style.color = "green"
    } else if (getExpense() > getIncome()) {
        signDisplay.textContent = "-"
        signDisplay.style.color = "red"
    } else {
        signDisplay.textContent = ""
        signDisplay.style.color = "gray"
    }
}

function getNet() {
    var net = Math.abs(getIncome() - getExpense())
    return net
}

function hideEntities() {
    for (key in gameData.requirements) {
        var requirement = gameData.requirements[key]
        var completed = requirement.isCompleted()
        for (element of requirement.elements) {
            if (completed) {
                element.classList.remove("hidden")
            } else {
                element.classList.add("hidden")
            }
        }
    }
}

function createItemData(baseData) {
    for (var item of baseData) {
        gameData.itemData[item.name] = "happiness" in item ? new Property(task) : new Misc(task)
        gameData.itemData[item.name].id = "item " + item.name
    }
}

function doCurrentTask(task) {
    task.increaseXp()
    if (task instanceof Job) {
        increaseCoins()
    }
}

function getIncome() {
    // Gross income for the existing sidebar and lifestyle automation.
    return gameData.currentJob.getIncome() + ProgressKnightEconomy.dailyRevenue(gameData)
}

function increaseCoins() {
    // Contracts count job earnings only, not income from owned businesses.
    var coins = applySpeed(gameData.currentJob.getIncome())
    gameData.coins += coins
}

function daysToYears(days) {
    var years = Math.floor(days / 365)
    return years
}

function getCategoryFromEntityName(categoryType, entityName) {
    for (categoryName in categoryType) {
        var category = categoryType[categoryName]
        if (category.includes(entityName)) {
            return category
        }
    }
}

function getNextEntity(data, categoryType, entityName) {
    var category = getCategoryFromEntityName(categoryType, entityName)
    var nextIndex = category.indexOf(entityName) + 1
    if (nextIndex > category.length - 1) return null
    var nextEntityName = category[nextIndex]
    var nextEntity = data[nextEntityName]
    return nextEntity
}

function autoPromote() {
    // A purchased Career Advisor takes priority over the existing free auto-promote.
    if (isAutomationRunning("career")) {
        selectBestCareer()
        return
    }
    if (!autoPromoteElement.checked || !gameData.currentJob) return
    var autoUnlock = gameData.requirements["Automation"]
    if (autoUnlock && !autoUnlock.isCompleted()) return
    var nextEntity = getNextEntity(gameData.taskData, jobCategories, gameData.currentJob.name)
    if (nextEntity == null) return
    var requirement = gameData.requirements[nextEntity.name]
    if (requirement && requirement.isCompleted()) gameData.currentJob = nextEntity
}

function checkSkillSkipped(skill) {
    var row = document.getElementById("row " + skill.name)
    var isSkillSkipped = row && row.getElementsByClassName("checkbox")[0].checked
    var plannerEntry = gameData.studyPlanner && gameData.studyPlanner.entries &&
        gameData.studyPlanner.entries[skill.name]
    return !!(isSkillSkipped || (gameData.studyPlanner && gameData.studyPlanner.enabled &&
        plannerEntry && plannerEntry.skipped))
}

function setSkillWithLowestMaxXp() {
    if (gameData.studyPlanner && gameData.studyPlanner.enabled) {
        var candidates = []
        for (const name of Object.keys(skillBaseData)) {
            var skill = gameData.taskData[name]
            var rule = gameData.requirements[name]
            candidates.push({
                name: name, level: skill.level, unlocked: !!(rule && rule.isCompleted()),
                skipped: checkSkillSkipped(skill)
            })
        }
        var nextName = ProgressKnightFeatures.StudyPlanner.pickSkill(gameData.studyPlanner, candidates)
        // A completed plan stops selecting skills instead of training an unwanted fallback.
        skillWithLowestMaxXp = nextName ? gameData.taskData[nextName] : null
        return
    }
    var xpDict = {}

    for (skillName in gameData.taskData) {
        var skill = gameData.taskData[skillName]
        var requirement = gameData.requirements[skillName]
        if (skill instanceof Skill && requirement.isCompleted() && !checkSkillSkipped(skill)) {
            xpDict[skill.name] = skill.level //skill.getMaxXp() / skill.getXpGain()
        }
    }

    // Objects cannot be compared to {} by value. Always choose a safe unlocked fallback.
    if (Object.keys(xpDict).length === 0) {
        skillWithLowestMaxXp = gameData.taskData["Concentration"]
        return
    }

    var skillName = getKeyOfLowestValueFromDict(xpDict)
    skillWithLowestMaxXp = gameData.taskData[skillName]
}

function getKeyOfLowestValueFromDict(dict) {
    var values = []
    for (key in dict) {
        var value = dict[key]
        values.push(value)
    }

    values.sort(function(a, b){return a - b})

    for (key in dict) {
        var value = dict[key]
        if (value == values[0]) {
            return key
        }
    }
}

function autoLearn() {
    if (!autoLearnElement.checked || !skillWithLowestMaxXp) return
    var autoUnlock = gameData.requirements["Automation"]
    if (autoUnlock && !autoUnlock.isCompleted()) return
    var requirement = gameData.requirements[skillWithLowestMaxXp.name]
    if (!requirement || !requirement.isCompleted()) return
    gameData.currentSkill = skillWithLowestMaxXp
}


// Study Planner: saved goals only change skill selection while Auto-learn is enabled.
function ensureStudyPlannerState() {
    gameData.studyPlanner = ProgressKnightFeatures.StudyPlanner.normalize(
        gameData.studyPlanner, Object.keys(skillBaseData))
    if (!gameData.achievements || typeof gameData.achievements !== "object" ||
        !gameData.achievements.completed || typeof gameData.achievements.completed !== "object") {
        gameData.achievements = { completed: {} }
    }
}

function setStudyPlannerEnabled(enabled) {
    gameData.studyPlanner.enabled = enabled === true
    saveGameData()
    setSkillWithLowestMaxXp()
    renderStudyPlannerStatus()
}

function updateStudyPlannerSetting(name, field, value) {
    if (!Object.prototype.hasOwnProperty.call(skillBaseData, name)) return
    var entry = gameData.studyPlanner.entries[name]
    if (!entry || !["priority", "target", "skipped"].includes(field)) return
    if (field === "skipped") {
        entry.skipped = value === true
    } else {
        var parsed = Number(value)
        if (!Number.isInteger(parsed)) return
        if (field === "priority" && parsed >= 0 && parsed <= 2) entry.priority = parsed
        if (field === "target" && parsed >= 0 && parsed <= 100000) entry.target = parsed
    }
    saveGameData()
    setSkillWithLowestMaxXp()
    renderStudyPlannerStatus()
}

function renderStudyPlanner() {
    var holder = document.getElementById("studyPlannerList")
    var enabled = document.getElementById("studyPlannerEnabled")
    if (!holder || !enabled) return
    enabled.checked = gameData.studyPlanner.enabled
    holder.replaceChildren()

    for (const [categoryName, names] of Object.entries(skillCategories)) {
        var header = document.createElement("h3")
        header.className = "planner-category"
        header.textContent = categoryName
        holder.appendChild(header)
        for (const name of names) {
            var entry = gameData.studyPlanner.entries[name]
            var row = document.createElement("div")
            row.className = "planner-row"
            var caption = document.createElement("div")
            caption.className = "planner-skill"
            var title = document.createElement("strong")
            title.textContent = name
            var progress = document.createElement("small")
            progress.id = "planner-progress-" + removeSpaces(name)
            caption.append(title, progress)
            row.appendChild(caption)

            var priorityLabel = document.createElement("label")
            priorityLabel.textContent = "Priority"
            var priority = document.createElement("select")
            priority.setAttribute("aria-label", name + " priority")
            for (const [value, text] of [["0", "Low"], ["1", "Normal"], ["2", "High"]]) {
                var option = document.createElement("option")
                option.value = value
                option.textContent = text
                priority.appendChild(option)
            }
            priority.value = String(entry.priority)
            priority.addEventListener("change", function() {
                updateStudyPlannerSetting(name, "priority", priority.value)
            })
            priorityLabel.appendChild(priority)
            row.appendChild(priorityLabel)

            var targetLabel = document.createElement("label")
            targetLabel.textContent = "Target level"
            var target = document.createElement("input")
            target.type = "number"
            target.min = "0"
            target.max = "100000"
            target.step = "1"
            target.value = String(entry.target)
            target.setAttribute("aria-label", name + " target level; zero means unlimited")
            target.addEventListener("change", function() {
                var parsed = Number(target.value)
                if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
                    target.value = String(entry.target)
                    return
                }
                updateStudyPlannerSetting(name, "target", parsed)
            })
            targetLabel.appendChild(target)
            row.appendChild(targetLabel)

            var skipLabel = document.createElement("label")
            skipLabel.className = "planner-skip"
            var skip = document.createElement("input")
            skip.type = "checkbox"
            skip.checked = entry.skipped
            skip.setAttribute("aria-label", "Exclude " + name + " from planner")
            skip.addEventListener("change", function() {
                updateStudyPlannerSetting(name, "skipped", skip.checked)
            })
            skipLabel.append(skip, document.createTextNode("Exclude"))
            row.appendChild(skipLabel)
            holder.appendChild(row)
        }
    }
    renderStudyPlannerStatus()
}

function renderStudyPlannerStatus() {
    var status = document.getElementById("studyPlannerStatus")
    if (!status) return
    var active = gameData.studyPlanner && gameData.studyPlanner.enabled
    var selection = skillWithLowestMaxXp
    status.textContent = !active ? "Planner disabled — original Auto-learn behaviour is unchanged." :
        !autoLearnElement.checked ? "Planner ready. Enable Auto-learn in the sidebar (unlocks at age 20)." :
        selection ? "Next skill: " + selection.name + ". Auto-learn will follow your priorities." :
        "All eligible targets are reached or excluded. Auto-learn has no next target."
    for (const name of Object.keys(skillBaseData)) {
        var progress = document.getElementById("planner-progress-" + removeSpaces(name))
        if (!progress) continue
        var skill = gameData.taskData[name]
        var entry = gameData.studyPlanner.entries[name]
        progress.textContent = "Level " + skill.level + (entry.target ? " / " + entry.target : " · no target")
    }
}

// Achievements award titles and points only. No XP, income or time effects.
function updateAchievements() {
    var unlocked = ProgressKnightFeatures.Achievements.check(gameData)
    if (unlocked.length) {
        saveGameData()
        var notification = document.getElementById("achievementNotice")
        if (notification) notification.textContent = "Achievement unlocked: " +
            unlocked.map(function(a) { return a.title }).join(", ")
        renderAchievements()
    }
    updateAchievementProgress()
}

function renderAchievements() {
    var list = document.getElementById("achievementList")
    if (!list) return
    list.replaceChildren()
    for (const definition of ProgressKnightFeatures.Achievements.DEFINITIONS) {
        var completed = gameData.achievements.completed[definition.id] === true
        var card = document.createElement("article")
        card.className = "achievement-card" + (completed ? " achievement-earned" : "")
        card.id = "achievement-" + definition.id
        var header = document.createElement("div")
        header.className = "achievement-head"
        var title = document.createElement("strong")
        title.textContent = definition.title
        var tier = document.createElement("span")
        tier.className = "achievement-tier tier-" + definition.tier.toLowerCase()
        tier.textContent = definition.tier
        header.append(title, tier)
        var description = document.createElement("p")
        description.textContent = formatCurrencyText(definition.description)
        var progress = document.createElement("p")
        progress.id = "achievement-progress-" + definition.id
        progress.className = "achievement-progress"
        card.append(header, description, progress)
        list.appendChild(card)
    }
    updateAchievementProgress()
}

function updateAchievementProgress() {
    var info = document.getElementById("achievementSummary")
    if (info) {
        var summary = ProgressKnightFeatures.Achievements.summary(gameData)
        info.textContent = summary.count + "/" + summary.total + " earned · " +
            summary.points + " points · Title: " + summary.title
    }
    for (const definition of ProgressKnightFeatures.Achievements.DEFINITIONS) {
        var row = document.getElementById("achievement-progress-" + definition.id)
        if (!row) continue
        var completed = gameData.achievements && gameData.achievements.completed[definition.id] === true
        var progress = ProgressKnightFeatures.Achievements.getProgress(gameData, definition)
        row.textContent = completed ? "✓ Completed" : definition.kind === "coins" ?
            formatCurrency(Math.min(progress.value, progress.goal)) + " / " + formatCurrency(progress.goal) :
            Math.min(progress.value, progress.goal).toLocaleString() + " / " + progress.goal.toLocaleString()
    }
}

function progressionTick() {
    setSkillWithLowestMaxXp()
    renderStudyPlannerStatus()
    updateAchievements()
    refreshEquipmentUI()
    renderWorldPanels()
    renderEconomyPanels()
}



/* Quests and Life Events: UI only. State and rewards live in world-activities.js. */
function worldNode(tag, cssClass, content) {
    var node = document.createElement(tag)
    if (cssClass) node.className = cssClass
    if (content !== undefined) node.textContent = String(content)
    return node
}
function setWorldStatus(id, message) {
    var node = document.getElementById(id)
    if (node) node.textContent = message
}
function handleContractAction(action, id) {
    var result
    if (action === "accept") result = ProgressKnightWorld.accept(gameData, id)
    else if (action === "claim") result = ProgressKnightWorld.claim(gameData, id)
    else if (action === "abandon") {
        if (!window.confirm("Abandon this contract? Its current progress will be lost.")) return
        var abandoned = ProgressKnightWorld.abandon(gameData, id)
        result = {ok:abandoned, message:abandoned ? "Contract abandoned." : "Contract was not active."}
    } else return
    if (result.ok) saveGameData()
    setWorldStatus("contractStatus", formatCurrencyText(result.message))
    renderWorldPanels()
}
function handleEventChoice(id) {
    var result = ProgressKnightWorld.chooseEvent(gameData, id)
    if (result.ok) saveGameData()
    setWorldStatus("lifeEventStatus", formatCurrencyText(result.message))
    renderWorldPanels()
}
function showLifeEvents() {
    var tab = document.getElementById("lifeEventsTabButton")
    if (tab) setTab(tab, "lifeEventsTab")
}
function renderWorldPanels() {
    var contracts = gameData.contracts
    var events = gameData.lifeEvents
    if (!contracts || !events) return

    var summary = document.getElementById("contractSummary")
    if (summary) summary.textContent = contracts.active.length + "/" + ProgressKnightWorld.MAX_ACTIVE +
        " active contracts · " + contracts.completed.length + " completed this life · " +
        contracts.lifetimeCompleted + " claimed across all lives"

    var holder = document.getElementById("contractCatalog")
    if (holder) {
        holder.replaceChildren()
        var activeTitle = worldNode("h3", "world-section-title", "Active contracts")
        holder.appendChild(activeTitle)
        if (contracts.active.length === 0) {
            holder.appendChild(worldNode("p","world-empty","No active contracts. Choose up to three below."))
        }
        var renderContract = function(c, entry, completed) {
            var card = worldNode("article","world-card"+(completed?" world-completed":""))
            var header = worldNode("div","world-card-head")
            header.appendChild(worldNode("strong","",c.title))
            header.appendChild(worldNode("span","world-reward","+"+formatCurrency(c.reward)))
            card.appendChild(header)
            card.appendChild(worldNode("p","",formatCurrencyText(c.description)))
            if (entry) {
                var value = ProgressKnightWorld.progress(gameData,entry)
                var unit = c.type === "work" ? " days" : " levels"
                var progressLabel = c.type === "earn" ?
                    formatCurrency(value)+" / "+formatCurrency(c.goal) :
                    Math.floor(value).toLocaleString()+" / "+c.goal.toLocaleString()+unit
                card.appendChild(worldNode("p","world-progress",progressLabel))
            } else if (completed) {
                card.appendChild(worldNode("p","world-progress","✓ Claimed this life"))
            } else if (c.unlock) {
                var criterion = c.unlock.job || c.unlock.skill
                card.appendChild(worldNode("p","world-requirement","Unlock: "+criterion+
                    " level "+c.unlock.level))
            }
            var actions = worldNode("div","world-actions")
            if (entry) {
                var claim = worldNode("button","w3-button button","Claim reward")
                claim.disabled = ProgressKnightWorld.progress(gameData,entry) < c.goal
                claim.addEventListener("click",function(){handleContractAction("claim",c.id)})
                actions.appendChild(claim)
                var abandon = worldNode("button","w3-button button world-subtle","Abandon")
                abandon.addEventListener("click",function(){handleContractAction("abandon",c.id)})
                actions.appendChild(abandon)
            } else if (!completed) {
                var accept = worldNode("button","w3-button button","Accept contract")
                accept.disabled = contracts.active.length >= ProgressKnightWorld.MAX_ACTIVE ||
                    !ProgressKnightWorld.contractUnlocked(gameData,c)
                accept.addEventListener("click",function(){handleContractAction("accept",c.id)})
                actions.appendChild(accept)
            }
            if (actions.childNodes.length) card.appendChild(actions)
            return card
        }
        var activeGrid = worldNode("div","world-grid")
        for (const entry of contracts.active) {
            var definition = ProgressKnightWorld.CONTRACTS.find(function(c){return c.id===entry.id})
            if (definition) activeGrid.appendChild(renderContract(definition,entry,false))
        }
        holder.appendChild(activeGrid)
        holder.appendChild(worldNode("h3","world-section-title","Available contracts"))
        var availableGrid = worldNode("div","world-grid")
        for (const c of ProgressKnightWorld.CONTRACTS) {
            if (!contracts.active.some(function(x){return x.id===c.id}) &&
                !contracts.completed.includes(c.id)) availableGrid.appendChild(renderContract(c,null,false))
        }
        if (!availableGrid.childNodes.length) availableGrid.appendChild(
            worldNode("p","world-empty","All contracts have been completed or accepted this life."))
        holder.appendChild(availableGrid)
        if (contracts.completed.length) {
            holder.appendChild(worldNode("h3","world-section-title","Completed this life"))
            var completedGrid = worldNode("div","world-grid")
            for (const c of ProgressKnightWorld.CONTRACTS) {
                if(contracts.completed.includes(c.id))completedGrid.appendChild(renderContract(c,null,true))
            }
            holder.appendChild(completedGrid)
        }
    }

    var notice = document.getElementById("worldEventNotice")
    var pending = ProgressKnightWorld.eventDefinition(gameData)
    if (notice) notice.hidden = !pending
    var tab = document.getElementById("lifeEventsTabButton")
    if (tab) tab.textContent = pending ? "Life Events (1)" : "Life Events"
    var eventPanel = document.getElementById("lifeEventPanel")
    if (eventPanel) {
        eventPanel.replaceChildren()
        if (pending) {
            var card = worldNode("article","world-event-card")
            card.appendChild(worldNode("h3","",pending.icon+" "+pending.title))
            card.appendChild(worldNode("p","",formatCurrencyText(pending.text)))
            var choices = worldNode("div","world-event-choices")
            for (const option of pending.options) {
                var button = worldNode("button","w3-button button",formatCurrencyText(option.label))
                button.disabled = gameData.coins + option.coins < 0
                button.addEventListener("click",function(){handleEventChoice(option.id)})
                choices.appendChild(button)
            }
            card.appendChild(choices)
            eventPanel.appendChild(card)
        } else {
            eventPanel.appendChild(worldNode("p","world-empty",
                "No encounter waiting. New opportunities appear only as your character advances through active in-game days."))
            var daysLeft = Math.max(0,Math.ceil(events.nextAtDay-gameData.days))
            eventPanel.appendChild(worldNode("p","world-event-next",
                "Next opportunity in approximately "+daysLeft.toLocaleString()+" in-game days."))
        }
        if(events.boost && events.boost.untilDay>gameData.days) {
            var b=events.boost
            var kind=b.type==="jobXp"?"Job XP":"Skill XP"
            eventPanel.appendChild(worldNode("p","world-active-boost",
                "Active bonus: +"+Math.round(b.bonus*100)+"% "+kind+" for "+
                Math.ceil(b.untilDay-gameData.days)+" more in-game days."))
        }
    }
    var eventSummary = document.getElementById("lifeEventSummary")
    if (eventSummary) eventSummary.textContent =
        events.lifetimeResolved+" events resolved across all lives"
}

/* One-life Equipment & Upgrades. Separate from the original rent-based Shop. */
function ensureEquipmentState() {
    gameData.equipment = ProgressKnightEquipment.normalize(gameData.equipment)
}
function setEquipmentStatus(message) {
    var node = document.getElementById("equipmentStatus")
    if (node) node.textContent = message
}
function transactEquipment(action, id) {
    var outcome
    if (action === "buy") outcome = ProgressKnightEquipment.buy(gameData, id)
    else if (action === "upgrade") outcome = ProgressKnightEquipment.upgrade(gameData, id)
    else if (action === "equip") outcome = ProgressKnightEquipment.equip(gameData, id)
    else if (action === "unequip") outcome = ProgressKnightEquipment.unequip(gameData, id)
    else return
    if (outcome.ok) saveGameData()
    setEquipmentStatus(outcome.reason)
    refreshEquipmentUI()
}
function renderEquipment() {
    var container = document.getElementById("equipmentCatalog")
    if (!container) return
    container.replaceChildren()
    const titles = { weapon:"Weapons", armour:"Armour", tool:"Tools", accessory:"Accessories" }
    for (const slot of ProgressKnightEquipment.SLOTS) {
        var heading = document.createElement("h3")
        heading.className = "gear-section-title"
        heading.textContent = titles[slot]
        container.appendChild(heading)
        var grid = document.createElement("div")
        grid.className = "gear-grid"
        for (const item of ProgressKnightEquipment.CATALOG.filter(function(entry) {
            return entry.slot === slot
        })) {
            var card = document.createElement("article")
            card.className = "gear-card"
            card.id = "gear-" + item.id
            var title = document.createElement("h4")
            title.textContent = item.icon + " " + item.name
            var detail = document.createElement("p")
            detail.textContent = "Tier " + item.tier + " · " + item.description
            var req = document.createElement("p")
            req.className = "gear-requirement"
            req.textContent = "Unlock: " + ProgressKnightEquipment.unlockText(item)
            var summary = document.createElement("p")
            summary.className = "gear-stat"
            summary.id = "gear-stat-" + item.id
            var actions = document.createElement("div")
            actions.className = "gear-actions"
            for (const action of ["buy", "upgrade", "equip", "unequip"]) {
                var button = document.createElement("button")
                button.type = "button"
                button.className = "w3-button button"
                button.id = "gear-" + action + "-" + item.id
                button.addEventListener("click", function() {
                    transactEquipment(action, action === "unequip" ? slot : item.id)
                })
                actions.appendChild(button)
            }
            card.append(title, detail, req, summary, actions)
            grid.appendChild(card)
        }
        container.appendChild(grid)
    }
    refreshEquipmentUI()
}
function refreshEquipmentUI() {
    var container = document.getElementById("equipmentCatalog")
    if (!container) return
    var slots = document.getElementById("equipmentSlots")
    if (slots) {
        slots.replaceChildren()
        for (const slot of ProgressKnightEquipment.SLOTS) {
            var chip = document.createElement("div")
            chip.className = "gear-slot"
            var id = gameData.equipment.equipped[slot]
            var definition = ProgressKnightEquipment.CATALOG.find(function(x) { return x.id === id })
            var label = slot === "armour" ? "Armour" : slot[0].toUpperCase() + slot.slice(1)
            chip.textContent = label + ": " + (definition ? definition.name : "Empty")
            slots.appendChild(chip)
        }
    }
    for (const item of ProgressKnightEquipment.CATALOG) {
        var owned = Object.prototype.hasOwnProperty.call(gameData.equipment.owned, item.id)
        var level = owned ? gameData.equipment.owned[item.id] : 0
        var equipped = gameData.equipment.equipped[item.slot] === item.id
        var canBuy = ProgressKnightEquipment.unlocked(item, gameData.taskData)
        var upgradeCost = ProgressKnightEquipment.upgradeCost(item, level)
        var card = document.getElementById("gear-" + item.id)
        if (!card) continue
        card.classList.toggle("gear-equipped", equipped)
        var stat = document.getElementById("gear-stat-" + item.id)
        var bonus = Math.round((item.bonus + item.step * level) * 1000) / 10
        stat.textContent = (owned ? "Owned · Upgrade +" + level : "Not owned") +
            " · " + bonus + "% " + item.description +
            (equipped ? " · Equipped" : "")
        var buy = document.getElementById("gear-buy-" + item.id)
        var upgrade = document.getElementById("gear-upgrade-" + item.id)
        var equip = document.getElementById("gear-equip-" + item.id)
        var unequip = document.getElementById("gear-unequip-" + item.id)
        buy.hidden = owned
        buy.disabled = !canBuy || gameData.coins < item.cost
        buy.textContent = canBuy ? "Buy · " + formatCurrency(item.cost) : "Locked"
        upgrade.hidden = !owned || upgradeCost === null
        upgrade.disabled = !owned || upgradeCost === null || gameData.coins < upgradeCost
        upgrade.textContent = upgradeCost === null ? "Max level" : "Upgrade · " + formatCurrency(upgradeCost)
        equip.hidden = !owned || equipped
        equip.textContent = "Equip"
        unequip.hidden = !owned || !equipped
        unequip.textContent = "Unequip"
    }
}

function ensureAutomationState() {
    if (!gameData.automation || typeof gameData.automation !== "object") gameData.automation = {}
    for (const kind of Object.keys(AUTOMATION_COSTS)) {
        var helper = gameData.automation[kind]
        if (!helper || typeof helper !== "object" || Array.isArray(helper)) {
            gameData.automation[kind] = { purchased: false, enabled: false }
        } else {
            helper.purchased = helper.purchased === true
            helper.enabled = helper.purchased && helper.enabled === true
        }
    }
}

function isAutomationRunning(kind) {
    var helper = gameData.automation && gameData.automation[kind]
    // Open-game play only. Never calculate time since last visit.
    return !!(helper && helper.purchased && helper.enabled && !gameData.paused &&
        gameData.days < getLifespan())
}

function buyAutomation(kind) {
    if (!Object.prototype.hasOwnProperty.call(AUTOMATION_COSTS, kind)) return false
    ensureAutomationState()
    var helper = gameData.automation[kind]
    var price = AUTOMATION_COSTS[kind]
    if (helper.purchased || !Number.isFinite(gameData.coins) || gameData.coins < price) {
        setAutomationStatus(helper.purchased ? "Already hired." : "Not enough funds to hire this helper.")
        return false
    }
    gameData.coins -= price
    helper.purchased = true
    helper.enabled = true
    saveGameData()
    renderAutomation()
    setAutomationStatus(kind === "shop" ? "Guild Steward hired." : "Career Advisor hired.")
    return true
}

function toggleAutomation(kind) {
    if (!Object.prototype.hasOwnProperty.call(AUTOMATION_COSTS, kind)) return false
    ensureAutomationState()
    var helper = gameData.automation[kind]
    if (!helper.purchased) return false
    helper.enabled = !helper.enabled
    saveGameData()
    renderAutomation()
    setAutomationStatus((kind === "shop" ? "Guild Steward" : "Career Advisor") +
        (helper.enabled ? " enabled." : " disabled."))
    return helper.enabled
}

function setAutomationStatus(message) {
    var status = document.getElementById("automationStatus")
    if (status) status.textContent = message
}

function renderAutomation() {
    ensureAutomationState()
    for (const kind of Object.keys(AUTOMATION_COSTS)) {
        var helper = gameData.automation[kind]
        var suffix = kind === "shop" ? "Shop" : "Career"
        var purchase = document.getElementById("buyAuto" + suffix)
        var toggle = document.getElementById("toggleAuto" + suffix)
        if (!purchase || !toggle) continue
        purchase.hidden = helper.purchased
        var priceLabel = document.getElementById("automationPrice" + suffix)
        if (priceLabel) priceLabel.textContent = formatCurrency(AUTOMATION_COSTS[kind])
        toggle.hidden = !helper.purchased
        purchase.disabled = gameData.coins < AUTOMATION_COSTS[kind]
        toggle.textContent = helper.enabled ? "ON — disable" : "OFF — enable"
        toggle.setAttribute("aria-pressed", String(helper.enabled))
    }
}

function selectBestCareer() {
    if (!isAutomationRunning("career")) return false
    var best = gameData.currentJob
    for (const category of Object.values(jobCategories)) {
        for (const name of category) {
            var candidate = gameData.taskData[name]
            var rule = gameData.requirements[name]
            if (!candidate || !rule || !rule.isCompleted()) continue
            if (!best || candidate.getIncome() > best.getIncome()) best = candidate
        }
    }
    if (!best || best === gameData.currentJob) return false
    gameData.currentJob = best
    return true
}

function manageLifestyle() {
    if (!isAutomationRunning("shop")) return false
    var income = getIncome()
    // Leave a comfortable income buffer to reduce bankruptcy risk.
    if (!Number.isFinite(income) || income <= 0) return false
    var spendingLimit = income * 0.5
    var changed = false
    var housing = gameData.currentProperty
    var selected = housing

    for (const name of itemCategories["Properties"]) {
        var property = gameData.itemData[name]
        var rule = gameData.requirements[name]
        if (!property || !rule || !rule.isCompleted()) continue
        var cost = property.getExpense()
        var newTotal = getExpense() - housing.getExpense() + cost
        // Require enough savings to survive 100 in-game days of this cost.
        if (cost > housing.getExpense() && newTotal <= spendingLimit &&
            gameData.coins >= newTotal * 100 && cost > selected.getExpense()) {
            selected = property
        }
    }
    if (selected !== housing) {
        gameData.currentProperty = selected
        changed = true
    }
    for (const name of itemCategories["Misc"]) {
        var misc = gameData.itemData[name]
        var rule = gameData.requirements[name]
        if (!misc || !rule || !rule.isCompleted() || gameData.currentMisc.includes(misc)) continue
        var nextTotal = getExpense() + misc.getExpense()
        if (nextTotal <= spendingLimit && gameData.coins >= nextTotal * 100) {
            gameData.currentMisc.push(misc)
            changed = true
        }
    }
    return changed
}

function automationTick() {
    // Called only by a real-time interval while this page is open.
    if (manageLifestyle()) saveGameData()
    renderAutomation()
}

function yearsToDays(years) {
    var days = years * 365
    return days
}
 
function getDay() {
    var day = Math.floor(gameData.days - daysToYears(gameData.days) * 365)
    return day
}

function increaseDays() {
    var increase = applySpeed(1)
    gameData.days += increase
}

function format(number) {

    // what tier? (determines SI symbol)
    var tier = Math.log10(number) / 3 | 0;

    // if zero, we don't need a suffix
    if(tier == 0) return number;

    // get suffix and determine scale
    var suffix = units[tier];
    var scale = Math.pow(10, tier * 3);

    // scale the number
    var scaled = number / scale;

    // format number and add suffix
    return scaled.toFixed(1) + suffix;
}

// Read-only presentation helpers for the original platinum/gold/silver/copper
// denominations. Reuse the game's existing conversion exactly; never rescale
// balances, costs, rewards, save data or the original coloured sidebar display.
function formatCurrency(amount) {
    if (!Number.isFinite(amount)) return "—"
    var sign = amount < 0 ? "-" : ""
    var parts = Array.from({length: 4}, function() {
        return {textContent: "", style: {}}
    })
    formatCoins(Math.abs(amount), {children: parts})
    var formatted = parts.map(function(part) {
        return String(part.textContent).trim()
    }).filter(Boolean).join(" ")
    // The old formatter suppresses fractions smaller than one copper.
    // Show 0c rather than an empty price in the new compact labels.
    return sign + (formatted || "0c")
}

// Converts descriptive texts such as "Earn 2,500 coins" to "Earn 25s".
// Numeric values remain unchanged in contract, achievement and event data.
function formatCurrencyText(text) {
    return String(text).replace(/([\d,]+) coins\b/gi, function(match, numeric) {
        var amount = Number(numeric.replace(/,/g, ""))
        return Number.isFinite(amount) ? formatCurrency(amount) : match
    })
}

function formatCoins(coins, element) {
    var tiers = ["p", "g", "s"]
    var colors = {
        "p": "#79b9c7",
        "g": "#E5C100",
        "s": "#a8a8a8",
        "c": "#a15c2f"
    }
    var leftOver = coins
    var i = 0
    for (tier of tiers) {
        var x = Math.floor(leftOver / Math.pow(10, (tiers.length - i) * 2))
        var leftOver = Math.floor(leftOver - x * Math.pow(10, (tiers.length - i) * 2))
        var text = format(String(x)) + tier + " "
        element.children[i].textContent = x > 0 ? text : ""
        element.children[i].style.color = colors[tier]
        i += 1
    }
    if (leftOver == 0 && coins > 0) {element.children[3].textContent = ""; return}
    var text = String(Math.floor(leftOver)) + "c"
    element.children[3].textContent = text
    element.children[3].style.color = colors["c"]
}

function getTaskElement(taskName) {
    var task = gameData.taskData[taskName]
    var element = document.getElementById(task.id)
    return element
}

function getItemElement(itemName) {
    var item = gameData.itemData[itemName]
    var element = document.getElementById(item.id)
    return element
}

function getElementsByClass(className) {
    var elements = document.getElementsByClassName(removeSpaces(className))
    return elements
}

function setLightDarkMode() {
    var body = document.getElementById("body")
    body.classList.toggle("dark")
    try {
        localStorage.setItem("pk-theme", body.classList.contains("dark") ? "dark" : "light")
    } catch (error) { console.warn("Could not save theme preference", error) }
}

function restoreInterfacePreferences() {
    try {
        var theme = localStorage.getItem("pk-theme")
        if (theme === "light") document.getElementById("body").classList.remove("dark")
        if (theme === "dark") document.getElementById("body").classList.add("dark")
        autoPromoteElement.checked = localStorage.getItem("pk-auto-promote") === "true"
        autoLearnElement.checked = localStorage.getItem("pk-auto-learn") === "true"
    } catch (error) { console.warn("Could not load interface preferences", error) }

    autoPromoteElement.addEventListener("change", function() {
        try { localStorage.setItem("pk-auto-promote", String(autoPromoteElement.checked)) } catch (error) {}
    })
    autoLearnElement.addEventListener("change", function() {
        try { localStorage.setItem("pk-auto-learn", String(autoLearnElement.checked)) } catch (error) {}
    })
}

function removeSpaces(string) {
    var string = string.replace(/ /g, "")
    return string
}

function rebirthOne() {
    updateAchievements() // Record age and skill milestones before resetting.
    gameData.rebirthOneCount += 1
    rebirthReset()
    updateAchievements() // Record the rebirth count.
}

function rebirthTwo() {
    updateAchievements() // Preserve milestones before task/max-level reset.
    gameData.rebirthTwoCount += 1
    gameData.evil += getEvilGain()
    rebirthReset()

    for (taskName in gameData.taskData) {
        var task = gameData.taskData[taskName]
        task.maxLevel = 0
    }
    updateAchievements()
}

function rebirthReset() {
    setTab(jobTabButton, "jobs")

    gameData.coins = 0
    gameData.days = 365 * 14
    // Restart the event schedule from the new character's age, not the old one.
    // Completed lifetime counts remain intact; current-life contracts reset.
    ProgressKnightWorld.resetLife(gameData)
    // Purchases are made for this life; lifetime statistics are retained.
    ProgressKnightEconomy.resetLife(gameData)
    // New equipment and paid helpers belong to this life; lifetime achievements stay.
    gameData.equipment = ProgressKnightEquipment.blankState()
    gameData.automation = {
        shop: { purchased: false, enabled: false },
        career: { purchased: false, enabled: false },
    }
    gameData.currentJob = gameData.taskData["Beggar"]
    gameData.currentSkill = gameData.taskData["Concentration"]
    gameData.currentProperty = gameData.itemData["Homeless"]
    gameData.currentMisc = []

    for (taskName in gameData.taskData) {
        var task = gameData.taskData[taskName]
        if (task.level > task.maxLevel) task.maxLevel = task.level
        task.level = 0
        task.xp = 0
    }

    for (key in gameData.requirements) {
        var requirement = gameData.requirements[key]
        if (requirement.completed && permanentUnlocks.includes(key)) continue
        requirement.completed = false
    }
}

function getLifespan() {
    var immortality = gameData.taskData["Immortality"]
    var superImmortality = gameData.taskData["Super immortality"]
    var lifespan = baseLifespan * immortality.getEffect() * superImmortality.getEffect()
    return lifespan
}

function isAlive() {
    var condition = gameData.days < getLifespan()
    var deathText = document.getElementById("deathText")
    if (!condition) {
        gameData.days = getLifespan()
        deathText.classList.remove("hidden")
    }
    else {
        deathText.classList.add("hidden")
    }
    return condition
}

function assignMethods() {

    for (key in gameData.taskData) {
        var task = gameData.taskData[key]
        if (task.baseData.income) {
            task.baseData = jobBaseData[task.name]
            task = Object.assign(new Job(jobBaseData[task.name]), task)
            
        } else {
            task.baseData = skillBaseData[task.name]
            task = Object.assign(new Skill(skillBaseData[task.name]), task)
        } 
        gameData.taskData[key] = task
    }

    for (key in gameData.itemData) {
        var item = gameData.itemData[key]
        item.baseData = itemBaseData[item.name]
        item = Object.assign(new Item(itemBaseData[item.name]), item)
        gameData.itemData[key] = item
    }

    for (key in gameData.requirements) {
        var requirement = gameData.requirements[key]
        if (requirement.type == "task") {
            requirement = Object.assign(new TaskRequirement(requirement.elements, requirement.requirements), requirement)
        } else if (requirement.type == "coins") {
            requirement = Object.assign(new CoinRequirement(requirement.elements, requirement.requirements), requirement)
        } else if (requirement.type == "age") {
            requirement = Object.assign(new AgeRequirement(requirement.elements, requirement.requirements), requirement)
        } else if (requirement.type == "evil") {
            requirement = Object.assign(new EvilRequirement(requirement.elements, requirement.requirements), requirement)
        }

        var tempRequirement = tempData["requirements"][key]
        requirement.elements = tempRequirement.elements
        requirement.requirements = tempRequirement.requirements
        gameData.requirements[key] = requirement
    }

    gameData.currentJob = gameData.taskData[gameData.currentJob.name]
    gameData.currentSkill = gameData.taskData[gameData.currentSkill.name]
    gameData.currentProperty = gameData.itemData[gameData.currentProperty.name]
    var newArray = []
    for (misc of gameData.currentMisc) {
        newArray.push(gameData.itemData[misc.name])
    }
    gameData.currentMisc = newArray
}

const GAME_SAVE_KEY = "gameDataSave"
const LEGACY_SAVE_BACKUP_KEY = "pk-save-backup-v0"
const PREVIOUS_SAVE_BACKUP_KEY = "pk-save-backup-v1"
const V2_SAVE_BACKUP_KEY = "pk-save-backup-v2"
const V3_SAVE_BACKUP_KEY = "pk-save-backup-v3"
const V4_SAVE_BACKUP_KEY = "pk-save-backup-v4"
// An unreadable or unsupported existing save must never be destroyed by automatic saving.
let saveWriteBlocked = false

function setSaveStatus(message) {
    var status = document.getElementById("saveStatus")
    if (status) status.textContent = message
}

function isValidSaveData(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return false
    if (!data.taskData || !data.itemData || !data.requirements) return false
    if (!Number.isFinite(data.coins) || !Number.isFinite(data.days)) return false
    if (!data.currentJob || !Object.prototype.hasOwnProperty.call(jobBaseData, data.currentJob.name)) return false
    if (!data.currentSkill || !Object.prototype.hasOwnProperty.call(skillBaseData, data.currentSkill.name)) return false
    if (!data.currentProperty || !Object.prototype.hasOwnProperty.call(itemBaseData, data.currentProperty.name)) return false
    if (!Array.isArray(data.currentMisc)) return false
    return data.currentMisc.every(function(item) {
        return item && Object.prototype.hasOwnProperty.call(itemBaseData, item.name)
    })
}

function saveGameData() {
    if (saveWriteBlocked) return
    try {
        localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(gameData))
    } catch (error) {
        console.error("Progress Knight save failed", error)
        setSaveStatus("Autosave failed. Please download a backup.")
    }
}

function loadGameData() {
    var gameDataSave = null
    var rawSave = null
    try {
        rawSave = localStorage.getItem(GAME_SAVE_KEY)
        if (rawSave) gameDataSave = JSON.parse(rawSave)
    } catch (error) {
        saveWriteBlocked = true
        console.warn("Saved game could not be parsed; autosaving is disabled to protect it.", error)
    }

    if (isValidSaveData(gameDataSave) && !saveWriteBlocked) {
        try {
            // Important: gameData still holds newly created level-zero templates.
            // Never use a player's progressed state as migration defaults.
            var migration = ProgressKnightSaveMigrations.migrateSave(gameDataSave, gameData)
            if (migration.upgraded) {
                // Recovery snapshot is written *before* the migrated save can autosave.
                // Never overwrite the first original backup.
                var backupKey = migration.fromVersion === 0 ? LEGACY_SAVE_BACKUP_KEY :
                    migration.fromVersion === 1 ? PREVIOUS_SAVE_BACKUP_KEY :
                    migration.fromVersion === 2 ? V2_SAVE_BACKUP_KEY :
                    migration.fromVersion === 3 ? V3_SAVE_BACKUP_KEY : V4_SAVE_BACKUP_KEY
                if (!localStorage.getItem(backupKey)) {
                    localStorage.setItem(backupKey, rawSave)
                }
            }
            gameData = migration.data
            if (migration.upgraded) {
                setSaveStatus("Original save upgraded safely. A pre-upgrade backup is available below.")
            }
        } catch (error) {
            saveWriteBlocked = true
            console.warn("Saved game migration failed. Original save was preserved; autosave is blocked.", error)
            setSaveStatus("This save could not be upgraded. Autosave paused to protect your progress. Download a raw backup.")
        }
    } else if (rawSave) {
        saveWriteBlocked = true
        console.warn("Saved game has invalid data. Autosave is paused to preserve it.")
        setSaveStatus("Old save could not be loaded. Autosave paused. Download a backup before resetting.")
    }

    assignMethods()
}

function updateUI() {
    updateTaskRows()
    updateItemRows()
    updateRequiredRows(gameData.taskData, jobCategories)
    updateRequiredRows(gameData.taskData, skillCategories)
    updateRequiredRows(gameData.itemData, itemCategories)
    updateHeaderRows(jobCategories)
    updateHeaderRows(skillCategories)
    updateQuickTaskDisplay("job")
    updateQuickTaskDisplay("skill")
    hideEntities()
    updateText()  
}

function ensureActiveTasksAreUnlocked() {
    // Rebirth and imported saves must not continue training jobs or skills now locked.
    var job = gameData.currentJob
    var skill = gameData.currentSkill
    if (!job || !gameData.requirements[job.name] || !gameData.requirements[job.name].isCompleted()) {
        gameData.currentJob = gameData.taskData["Beggar"]
    }
    if (!skill || !gameData.requirements[skill.name] || !gameData.requirements[skill.name].isCompleted()) {
        gameData.currentSkill = gameData.taskData["Concentration"]
    }
}

function update() {
    var previousDays = gameData.days
    increaseDays()
    ensureActiveTasksAreUnlocked()
    autoPromote()
    // Re-evaluate target levels during active play so a completed target stops
    // training immediately, rather than continuing until the next second tick.
    var plannerTraining = gameData.studyPlanner && gameData.studyPlanner.enabled &&
        autoLearnElement.checked && gameData.requirements["Automation"] &&
        gameData.requirements["Automation"].isCompleted()
    if (plannerTraining) setSkillWithLowestMaxXp()
    autoLearn()
    var balanceBeforeJob = gameData.coins
    doCurrentTask(gameData.currentJob)
    var earnedFromJob = Math.max(0, gameData.coins - balanceBeforeJob)
    if (!plannerTraining || skillWithLowestMaxXp) doCurrentTask(gameData.currentSkill)
    // Business earnings and companion experience advance only with the active
    // in-game tick. Never replay time away from the browser.
    var advancedDays = gameData.days - previousDays
    if (advancedDays > 0 && gameData.days < getLifespan()) {
        ProgressKnightEconomy.advance(gameData, advancedDays)
    }
    applyExpenses()
    // World activity advances only while the existing game tick advances days.
    // No Date.now(), last-login timestamps or offline catch-up.
    if (advancedDays > 0 && gameData.days < getLifespan()) {
        ProgressKnightWorld.recordTick(gameData, advancedDays,
            gameData.currentJob.name, earnedFromJob)
    }
    updateUI()
}

function resetGameData() {
    if (!window.confirm("Permanently reset Progress Knight? Export a backup first. This cannot be undone.")) return
    localStorage.removeItem(GAME_SAVE_KEY)
    location.reload()
}

function restoreSaveData(data) {
    if (!isValidSaveData(data)) {
        setSaveStatus("Invalid backup: this is not a compatible Progress Knight save.")
        return false
    }
    try {
        // Do not import a save that this version cannot safely read.
        // The actual migration occurs after reload with clean game defaults.
        ProgressKnightSaveMigrations.getSaveVersion(data)
    } catch (error) {
        setSaveStatus(error.message || "This save version is not supported.")
        return false
    }
    if (!window.confirm("Replace your current game with this backup?")) return false
    try {
        localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(data))
        location.reload()
        return true
    } catch (error) {
        console.error("Save restore failed", error)
        setSaveStatus("Restore failed. Check browser storage permissions.")
        return false
    }
}

function importGameData() {
    var importExportBox = document.getElementById("importExportBox")
    try {
        var raw = window.atob(importExportBox.value.trim())
        restoreSaveData(JSON.parse(raw))
    } catch (error) {
        setSaveStatus("Invalid save code. Paste a complete Progress Knight export.")
    }
}

function exportGameData() {
    var importExportBox = document.getElementById("importExportBox")
    try {
        importExportBox.value = window.btoa(JSON.stringify(gameData))
        importExportBox.select()
        setSaveStatus("Save code ready. Copy it somewhere safe.")
    } catch (error) {
        setSaveStatus("Could not export save code. Try downloading a backup file.")
    }
}

function downloadSaveFile() {
    // If the old save is damaged, export its exact original bytes, not the empty fallback run.
    var backup = saveWriteBlocked ? localStorage.getItem(GAME_SAVE_KEY) : JSON.stringify(gameData, null, 2)
    var extension = saveWriteBlocked ? ".txt" : ".json"
    if (backup === null) {
        setSaveStatus("No save data found to download.")
        return
    }
    var blob = new Blob([backup], { type: saveWriteBlocked ? "text/plain" : "application/json" })
    var url = URL.createObjectURL(blob)
    var link = document.createElement("a")
    link.href = url
    link.download = "progress-knight-save-" + new Date().toISOString().slice(0, 10) + extension
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(function() { URL.revokeObjectURL(url) }, 1000)
    setSaveStatus(saveWriteBlocked ? "Original damaged save backed up as text." : "Backup downloaded. Keep the file somewhere safe.")
}

function downloadLegacyBackup() {
    try {
        var original = localStorage.getItem(LEGACY_SAVE_BACKUP_KEY)
        if (!original) {
            setSaveStatus("No pre-upgrade save backup is stored on this device.")
            return
        }
        var blob = new Blob([original], { type: "application/json" })
        var url = URL.createObjectURL(blob)
        var link = document.createElement("a")
        link.href = url
        link.download = "progress-knight-original-pre-upgrade-save.json"
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(function() { URL.revokeObjectURL(url) }, 1000)
        setSaveStatus("Original pre-upgrade save downloaded.")
    } catch (error) {
        setSaveStatus("Cannot access the original backup. Browser storage may be unavailable.")
    }
}

function downloadPreviousBackup() {
    try {
        var backup = localStorage.getItem(PREVIOUS_SAVE_BACKUP_KEY)
        if (!backup) {
            setSaveStatus("No version 1 backup is stored on this device.")
            return
        }
        var blob = new Blob([backup], { type: "application/json" })
        var url = URL.createObjectURL(blob)
        var link = document.createElement("a")
        link.href = url
        link.download = "progress-knight-original-v1-save.json"
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(function() { URL.revokeObjectURL(url) }, 1000)
        setSaveStatus("Your pre-upgrade version 1 save has been downloaded.")
    } catch (error) {
        setSaveStatus("Cannot access the version 1 backup. Browser storage may be unavailable.")
    }
}

function downloadVersion2Backup() {
    try {
        var backup = localStorage.getItem(V2_SAVE_BACKUP_KEY)
        if (!backup) {
            setSaveStatus("No version 2 backup is stored on this device.")
            return
        }
        var blob = new Blob([backup], { type: "application/json" })
        var url = URL.createObjectURL(blob)
        var link = document.createElement("a")
        link.href = url
        link.download = "progress-knight-original-v2-save.json"
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(function() { URL.revokeObjectURL(url) }, 1000)
        setSaveStatus("Your version 2 save has been downloaded.")
    } catch (error) {
        setSaveStatus("Cannot access the version 2 backup. Browser storage may be unavailable.")
    }
}

function downloadVersion3Backup() {
    try {
        var original = localStorage.getItem(V3_SAVE_BACKUP_KEY)
        if (!original) {
            setSaveStatus("No version 3 backup is stored on this device.")
            return
        }
        var blob = new Blob([original], { type: "application/json" })
        var url = URL.createObjectURL(blob)
        var link = document.createElement("a")
        link.href = url
        link.download = "progress-knight-original-v3-save.json"
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(function() { URL.revokeObjectURL(url) }, 1000)
        setSaveStatus("Original version 3 save downloaded.")
    } catch (error) {
        setSaveStatus("Could not access the version 3 recovery backup.")
    }
}

function downloadVersion4Backup() {
    try {
        var original = localStorage.getItem(V4_SAVE_BACKUP_KEY)
        if (!original) {
            setSaveStatus("No version 4 recovery backup is stored on this device.")
            return
        }
        var blob = new Blob([original], {type:"application/json"})
        var url = URL.createObjectURL(blob)
        var link = document.createElement("a")
        link.href = url
        link.download = "progress-knight-original-v4-save.json"
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(function(){URL.revokeObjectURL(url)},1000)
        setSaveStatus("Your original version 4 save downloaded.")
    } catch(error) {
        setSaveStatus("Could not access the version 4 recovery backup.")
    }
}

function importSaveFile(input) {
    var file = input.files && input.files[0]
    if (!file) return
    file.text().then(function(content) {
        try {
            restoreSaveData(JSON.parse(content))
        } catch (error) {
            setSaveStatus("Could not read this backup file.")
        }
    }).catch(function() {
        setSaveStatus("Could not open the selected backup file.")
    })
    input.value = ""
}

//Init

createAllRows(jobCategories, "jobTable")
createAllRows(skillCategories, "skillTable")
createAllRows(itemCategories, "itemTable") 

createData(gameData.taskData, jobBaseData)
createData(gameData.taskData, skillBaseData)
createData(gameData.itemData, itemBaseData) 

gameData.currentJob = gameData.taskData["Beggar"]
gameData.currentSkill = gameData.taskData["Concentration"]
gameData.currentProperty = gameData.itemData["Homeless"]
gameData.currentMisc = []

gameData.requirements = {
    //Other
    "The Arcane Association": new TaskRequirement(getElementsByClass("The Arcane Association"), [{task: "Concentration", requirement: 200}, {task: "Meditation", requirement: 200}]),
    "Dark magic": new EvilRequirement(getElementsByClass("Dark magic"), [{requirement: 1}]),
    "Shop": new CoinRequirement([document.getElementById("shopTabButton")], [{requirement: gameData.itemData["Tent"].getExpense() * 50}]),
    "Rebirth tab": new AgeRequirement([document.getElementById("rebirthTabButton")], [{requirement: 25}]),
    "Rebirth note 1": new AgeRequirement([document.getElementById("rebirthNote1")], [{requirement: 45}]),
    "Rebirth note 2": new AgeRequirement([document.getElementById("rebirthNote2")], [{requirement: 65}]),
    "Rebirth note 3": new AgeRequirement([document.getElementById("rebirthNote3")], [{requirement: 200}]),
    "Evil info": new EvilRequirement([document.getElementById("evilInfo")], [{requirement: 1}]),
    "Time warping info": new TaskRequirement([document.getElementById("timeWarping")], [{task: "Mage", requirement: 10}]),
    "Automation": new AgeRequirement([document.getElementById("automation")], [{requirement: 20}]),
    "Quick task display": new AgeRequirement([document.getElementById("quickTaskDisplay")], [{requirement: 20}]),

    //Common work
    "Beggar": new TaskRequirement([getTaskElement("Beggar")], []),
    "Farmer": new TaskRequirement([getTaskElement("Farmer")], [{task: "Beggar", requirement: 10}]),
    "Fisherman": new TaskRequirement([getTaskElement("Fisherman")], [{task: "Farmer", requirement: 10}]),
    "Miner": new TaskRequirement([getTaskElement("Miner")], [{task: "Strength", requirement: 10}, {task: "Fisherman", requirement: 10}]),
    "Blacksmith": new TaskRequirement([getTaskElement("Blacksmith")], [{task: "Strength", requirement: 30}, {task: "Miner", requirement: 10}]),
    "Merchant": new TaskRequirement([getTaskElement("Merchant")], [{task: "Bargaining", requirement: 50}, {task: "Blacksmith", requirement: 10}]),

    //Military 
    "Squire": new TaskRequirement([getTaskElement("Squire")], [{task: "Strength", requirement: 5}]),
    "Footman": new TaskRequirement([getTaskElement("Footman")], [{task: "Strength", requirement: 20}, {task: "Squire", requirement: 10}]),
    "Veteran footman": new TaskRequirement([getTaskElement("Veteran footman")], [{task: "Battle tactics", requirement: 40}, {task: "Footman", requirement: 10}]),
    "Knight": new TaskRequirement([getTaskElement("Knight")], [{task: "Strength", requirement: 100}, {task: "Veteran footman", requirement: 10}]),
    "Veteran knight": new TaskRequirement([getTaskElement("Veteran knight")], [{task: "Battle tactics", requirement: 150}, {task: "Knight", requirement: 10}]),
    "Elite knight": new TaskRequirement([getTaskElement("Elite knight")], [{task: "Strength", requirement: 300}, {task: "Veteran knight", requirement: 10}]),
    "Holy knight": new TaskRequirement([getTaskElement("Holy knight")], [{task: "Mana control", requirement: 500}, {task: "Elite knight", requirement: 10}]),
    "Legendary knight": new TaskRequirement([getTaskElement("Legendary knight")], [{task: "Mana control", requirement: 1000}, {task: "Battle tactics", requirement: 1000}, {task: "Holy knight", requirement: 10}]),

    //The Arcane Association
    "Student": new TaskRequirement([getTaskElement("Student")], [{task: "Concentration", requirement: 200}, {task: "Meditation", requirement: 200}]),
    "Apprentice mage": new TaskRequirement([getTaskElement("Apprentice mage")], [{task: "Mana control", requirement: 400}, {task: "Student", requirement: 10}]),
    "Mage": new TaskRequirement([getTaskElement("Mage")], [{task: "Mana control", requirement: 700}, {task: "Apprentice mage", requirement: 10}]),
    "Wizard": new TaskRequirement([getTaskElement("Wizard")], [{task: "Mana control", requirement: 1000}, {task: "Mage", requirement: 10}]),
    "Master wizard": new TaskRequirement([getTaskElement("Master wizard")], [{task: "Mana control", requirement: 1500}, {task: "Wizard", requirement: 10}]),
    "Chairman": new TaskRequirement([getTaskElement("Chairman")], [{task: "Mana control", requirement: 2000}, {task: "Master wizard", requirement: 10}]),

    //Guild Professions — optional branch, original Common work is unchanged.
    "Carpenter": new TaskRequirement([getTaskElement("Carpenter")], [{task: "Miner", requirement: 10}, {task: "Strength", requirement: 30}]),
    "Master Craftsman": new TaskRequirement([getTaskElement("Master Craftsman")], [{task: "Carpenter", requirement: 25}, {task: "Productivity", requirement: 50}]),
    "Alchemist": new TaskRequirement([getTaskElement("Alchemist")], [{task: "Master Craftsman", requirement: 30}, {task: "Mana control", requirement: 200}]),
    "Guild Merchant": new TaskRequirement([getTaskElement("Guild Merchant")], [{task: "Alchemist", requirement: 40}, {task: "Bargaining", requirement: 150}]),

    //Royal Vanguard — high-risk military professions after the original Knight path.
    "Royal Guard": new TaskRequirement([getTaskElement("Royal Guard")], [{task: "Knight", requirement: 15}, {task: "Strength", requirement: 120}]),
    "Commander": new TaskRequirement([getTaskElement("Commander")], [{task: "Royal Guard", requirement: 25}, {task: "Battle tactics", requirement: 200}]),
    "Champion": new TaskRequirement([getTaskElement("Champion")], [{task: "Commander", requirement: 30}, {task: "Strength", requirement: 500}]),
    "Dragon Hunter": new TaskRequirement([getTaskElement("Dragon Hunter")], [{task: "Champion", requirement: 40}, {task: "Legendary knight", requirement: 15}, {task: "Battle tactics", requirement: 1100}]),

    //High Arcana — alternate advanced magical professions.
    "Enchanter": new TaskRequirement([getTaskElement("Enchanter")], [{task: "Apprentice mage", requirement: 20}, {task: "Mana control", requirement: 550}]),
    "Sorcerer": new TaskRequirement([getTaskElement("Sorcerer")], [{task: "Enchanter", requirement: 25}, {task: "Mana control", requirement: 1000}]),
    "Archmage": new TaskRequirement([getTaskElement("Archmage")], [{task: "Sorcerer", requirement: 35}, {task: "Mana control", requirement: 1400}]),
    "Grand Magister": new TaskRequirement([getTaskElement("Grand Magister")], [{task: "Archmage", requirement: 50}, {task: "Chairman", requirement: 25}, {task: "Mana control", requirement: 2100}]),

    //Fundamentals
    "Concentration": new TaskRequirement([getTaskElement("Concentration")], []),
    "Productivity": new TaskRequirement([getTaskElement("Productivity")], [{task: "Concentration", requirement: 5}]),
    "Bargaining": new TaskRequirement([getTaskElement("Bargaining")], [{task: "Concentration", requirement: 20}]),
    "Meditation": new TaskRequirement([getTaskElement("Meditation")], [{task: "Concentration", requirement: 30}, {task: "Productivity", requirement: 20}]),

    //Combat
    "Strength": new TaskRequirement([getTaskElement("Strength")], []),
    "Battle tactics": new TaskRequirement([getTaskElement("Battle tactics")], [{task: "Concentration", requirement: 20}]),
    "Muscle memory": new TaskRequirement([getTaskElement("Muscle memory")], [{task: "Concentration", requirement: 30}, {task: "Strength", requirement: 30}]),

    //Magic
    "Mana control": new TaskRequirement([getTaskElement("Mana control")], [{task: "Concentration", requirement: 200}, {task: "Meditation", requirement: 200}]),
    "Immortality": new TaskRequirement([getTaskElement("Immortality")], [{task: "Apprentice mage", requirement: 10}]),
    "Time warping": new TaskRequirement([getTaskElement("Time warping")], [{task: "Mage", requirement: 10}]),
    "Super immortality": new TaskRequirement([getTaskElement("Super immortality")], [{task: "Chairman", requirement: 1000}]),

    //Dark magic
    "Dark influence": new EvilRequirement([getTaskElement("Dark influence")], [{requirement: 1}]),
    "Evil control": new EvilRequirement([getTaskElement("Evil control")], [{requirement: 1}]),
    "Intimidation": new EvilRequirement([getTaskElement("Intimidation")], [{requirement: 1}]),
    "Demon training": new EvilRequirement([getTaskElement("Demon training")], [{requirement: 25}]),
    "Blood meditation": new EvilRequirement([getTaskElement("Blood meditation")], [{requirement: 75}]),
    "Demon's wealth": new EvilRequirement([getTaskElement("Demon's wealth")], [{requirement: 500}]),

    //Properties
    "Homeless": new CoinRequirement([getItemElement("Homeless")], [{requirement: 0}]),
    "Tent": new CoinRequirement([getItemElement("Tent")], [{requirement: 0}]),
    "Wooden hut": new CoinRequirement([getItemElement("Wooden hut")], [{requirement: gameData.itemData["Wooden hut"].getExpense() * 100}]),
    "Cottage": new CoinRequirement([getItemElement("Cottage")], [{requirement: gameData.itemData["Cottage"].getExpense() * 100}]),
    "House": new CoinRequirement([getItemElement("House")], [{requirement: gameData.itemData["House"].getExpense() * 100}]),
    "Large house": new CoinRequirement([getItemElement("Large house")], [{requirement: gameData.itemData["Large house"].getExpense() * 100}]),
    "Small palace": new CoinRequirement([getItemElement("Small palace")], [{requirement: gameData.itemData["Small palace"].getExpense() * 100}]),
    "Grand palace": new CoinRequirement([getItemElement("Grand palace")], [{requirement: gameData.itemData["Grand palace"].getExpense() * 100}]),

    //Misc
    "Book": new CoinRequirement([getItemElement("Book")], [{requirement: 0}]),
    "Dumbbells": new CoinRequirement([getItemElement("Dumbbells")], [{requirement: gameData.itemData["Dumbbells"].getExpense() * 100}]),
    "Personal squire": new CoinRequirement([getItemElement("Personal squire")], [{requirement: gameData.itemData["Personal squire"].getExpense() * 100}]),
    "Steel longsword": new CoinRequirement([getItemElement("Steel longsword")], [{requirement: gameData.itemData["Steel longsword"].getExpense() * 100}]),
    "Butler": new CoinRequirement([getItemElement("Butler")], [{requirement: gameData.itemData["Butler"].getExpense() * 100}]),
    "Sapphire charm": new CoinRequirement([getItemElement("Sapphire charm")], [{requirement: gameData.itemData["Sapphire charm"].getExpense() * 100}]),
    "Study desk": new CoinRequirement([getItemElement("Study desk")], [{requirement: gameData.itemData["Study desk"].getExpense() * 100}]),
    "Library": new CoinRequirement([getItemElement("Library")], [{requirement: gameData.itemData["Library"].getExpense() * 100}]), 
}

tempData["requirements"] = {}
for (key in gameData.requirements) {
    var requirement = gameData.requirements[key]
    tempData["requirements"][key] = requirement
}

loadGameData()
ensureAutomationState()
ensureStudyPlannerState()
ensureEquipmentState()
ProgressKnightWorld.prepare(gameData)
ProgressKnightEconomy.prepare(gameData)
restoreInterfacePreferences()

setCustomEffects()
addMultipliers()

setTab(jobTabButton, "jobs")

update()
renderAutomation()
renderStudyPlanner()
renderAchievements()
renderEquipment()
mountEconomyPanels()
progressionTick()
setInterval(update, 1000 / updateSpeed)
setInterval(saveGameData, 3000)
setInterval(progressionTick, 1000)
setInterval(automationTick, 1000)