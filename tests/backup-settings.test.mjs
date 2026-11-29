import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html","utf8");
const game = fs.readFileSync("js/main.js","utf8");
const css = fs.readFileSync("css/custom.css","utf8");

function extract(name) {
    const start = game.indexOf("function " + name + "(");
    assert.ok(start >= 0, "Missing " + name);
    const opening = game.indexOf("{",start);
    let depth = 0;
    for(let i=opening;i<game.length;i++) {
        if(game[i] === "{")depth++;
        if(game[i] === "}")depth--;
        if(depth === 0)return game.slice(start,i+1);
    }
    throw new Error("Unterminated " + name);
}

function fakeStorage(data) {
    const map = new Map(Object.entries(data));
    const writes = [];
    return {
        get length(){return map.size},
        key: index => [...map.keys()][index] ?? null,
        getItem: key => map.get(key) ?? null,
        setItem: (key,value) => {writes.push([key,value]);map.set(key,value)},
        removeItem: key => {writes.push([key,null]);map.delete(key)},
        writes,
        map
    };
}

function harness(data={}) {
    const picker = {
        children:[],value:"",
        appendChild(node){this.children.push(node)},
        replaceChildren(){this.children=[]}
    };
    const button = {disabled:true};
    const status = {textContent:""};
    const links = [];
    const document = {
        getElementById(id) {
            return ({
                recoveryBackupSelect:picker, downloadRecoveryBackup:button,
                saveStatus:status
            })[id] ?? null;
        },
        createElement(tag) {
            if(tag==="option")return {value:"",textContent:""};
            if(tag==="a") {
                const link={href:"",download:"",clicked:false,removed:false,
                    click(){this.clicked=true},remove(){this.removed=true}};
                links.push(link);
                return link;
            }
            throw Error("Unexpected element: "+tag);
        },
        body: {appendChild(){}}
    };
    const storage = fakeStorage(data);
    const blobs = [];
    const scope = {
        document,localStorage:storage,Blob:class {
            constructor(parts,options){this.parts=parts;this.options=options;blobs.push(this)}
        },
        URL:{createObjectURL:()=> "blob:recovery",revokeObjectURL:()=>{}},
        setTimeout:()=>{},Number,
    };
    vm.runInNewContext(extract("setSaveStatus"),scope);
    vm.runInNewContext(extract("refreshRecoveryBackups"),scope);
    vm.runInNewContext(extract("downloadSelectedRecoveryBackup"),scope);
    return {scope,storage,picker,button,status,blobs,links};
}

test("Settings shows only the two essential save controls initially",()=>{
    assert.match(html,/id="downloadCurrentBackup"[^>]+onclick="downloadSaveFile\(\)"/);
    assert.match(html,/id="restoreBackupFile"[^>]+onchange="importSaveFile\(this\)"/);
    assert.match(html,/<details class="save-advanced" id="advancedSaveTools"/);
    assert.match(html,/<summary>Advanced options: save codes & older backups<\/summary>/);
    assert.doesNotMatch(html,/<details[^>]*\sopen(?:\s|>|=)/);
    const match=html.match(/<h2>Save & backup<\/h2>([\s\S]+?)<p id="saveStatus"/);
    assert.ok(match);
    const primary=match[1].slice(0,match[1].indexOf("<details "));
    assert.ok(primary.includes('onclick="downloadSaveFile()"'));
    assert.ok(primary.includes('onchange="importSaveFile(this)"'));
    assert.doesNotMatch(primary,/downloadLegacyBackup|downloadPreviousBackup|downloadVersion[0-9]+Backup|importGameData/);
});

test("Advanced area retains manual code export/import and one recovery dropdown",()=>{
    assert.match(html,/id="importExportBox"/);
    assert.match(html,/onclick="exportGameData\(\)"/);
    assert.match(html,/onclick="importGameData\(\)"/);
    assert.match(html,/id="recoveryBackupSelect"/);
    assert.match(html,/id="downloadRecoveryBackup"[^>]+onclick="downloadSelectedRecoveryBackup\(\)"/);
    assert.doesNotMatch(html,/Download (original|previous) v[0-9]+ backup/);
    assert.match(css,/\.save-advanced/);
    assert.match(css,/\.save-advanced summary/);
    assert.match(css,/\.backup-file-label \.backup-upload-input/);
});

test("Recovery picker lists only existing write-once snapshots, newest first",()=>{
    const h = harness({
        "pk-save-backup-v0":"original",
        "pk-save-backup-v4":"recent",
        "pk-save-backup-v2":"middle",
        "pk-save-backup-vbogus":"not a version",
        "pk-save-backup-v3":"",
        "gameDataSave":"current game",
        "another-app-token":"never touch me",
    });
    h.scope.refreshRecoveryBackups();
    assert.deepEqual(h.picker.children.map(x=>x.value),
        ["pk-save-backup-v4","pk-save-backup-v2","pk-save-backup-v0"]);
    assert.equal(h.picker.value,"pk-save-backup-v4");
    assert.equal(h.button.disabled,false);
    assert.deepEqual(h.picker.children.map(x=>x.textContent),
        ["Original version 4 save","Original version 2 save","Original version 0 save"]);
    assert.equal(h.storage.writes.length,0);
});

test("Picker automatically supports future versions without new Settings buttons",()=>{
    const h=harness({
        "pk-save-backup-v10":"ten",
        "pk-save-backup-v6":"six",
        "pk-save-backup-v4":"four",
    });
    h.scope.refreshRecoveryBackups();
    assert.deepEqual(h.picker.children.map(x=>x.value),
        ["pk-save-backup-v10","pk-save-backup-v6","pk-save-backup-v4"]);
    assert.equal(h.button.disabled,false);
});

test("No recovery copies means a disabled download control, not six broken buttons",()=>{
    const h=harness({"gameDataSave":"current save"});
    h.scope.refreshRecoveryBackups();
    assert.equal(h.picker.children.length,1);
    assert.equal(h.picker.value,"");
    assert.equal(h.button.disabled,true);
    assert.match(h.picker.children[0].textContent,/No earlier recovery copies/);
    h.scope.downloadSelectedRecoveryBackup();
    assert.match(h.status.textContent,/Choose an available recovery version/);
    assert.equal(h.links.length,0);
});

test("Selected version downloads exact original bytes without changing browser saves",()=>{
    const raw='{"saveVersion":2,"coins":123456,"currentSkill":{"name":"Concentration"}}';
    const h=harness({"gameDataSave":"latest saved progress","pk-save-backup-v2":raw});
    h.scope.refreshRecoveryBackups();
    h.scope.downloadSelectedRecoveryBackup();
    assert.equal(h.blobs.length,1);
    assert.equal(h.blobs[0].parts.length,1);
    assert.equal(h.blobs[0].parts[0],raw);
    assert.equal(h.blobs[0].options.type,"application/json");
    assert.equal(h.links.length,1);
    assert.equal(h.links[0].download,"progress-knight-recovery-v2.json");
    assert.equal(h.links[0].clicked,true);
    assert.equal(h.links[0].removed,true);
    assert.equal(h.storage.getItem("gameDataSave"),"latest saved progress");
    assert.equal(h.storage.getItem("pk-save-backup-v2"),raw);
    assert.equal(h.storage.writes.length,0);
    assert.match(h.status.textContent,/Original version 2 recovery copy downloaded/);
});

test("Missing or tampered selection never downloads or deletes another save",()=>{
    const h=harness({"pk-save-backup-v2":"old"});
    h.scope.refreshRecoveryBackups();
    h.picker.value="gameDataSave";
    h.scope.downloadSelectedRecoveryBackup();
    assert.equal(h.links.length,0);
    h.picker.value="pk-save-backup-v99";
    h.scope.downloadSelectedRecoveryBackup();
    assert.equal(h.links.length,0);
    assert.equal(h.storage.getItem("pk-save-backup-v2"),"old");
    assert.equal(h.storage.writes.length,0);
});

test("Current-backup, restore and migration protections remain intact",()=>{
    for(const fn of ["downloadSaveFile","importSaveFile","restoreSaveData",
        "saveGameData","loadGameData","downloadSelectedRecoveryBackup"])
        assert.ok(game.includes("function "+fn+"("));
    assert.match(game,/const GAME_SAVE_KEY = "gameDataSave"/);
    assert.match(game,/if \(saveWriteBlocked\) return/);
    assert.match(game,/if \(!localStorage\.getItem\(backupKey\)\)/);
    assert.match(game,/location\.reload\(\)/);
    assert.match(game,/saveVersion: 5/);
    assert.doesNotMatch(extract("refreshRecoveryBackups"),/setItem|removeItem|offline|Date\.now/);
    assert.doesNotMatch(extract("downloadSelectedRecoveryBackup"),/setItem|removeItem|offline|Date\.now/);
});
