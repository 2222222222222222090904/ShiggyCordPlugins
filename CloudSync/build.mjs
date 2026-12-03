import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const index = path.join(here, "index.js");
const manifest = path.join(here, "manifest.json");
let bundle = fs.readFileSync(index, "utf8");
const source = fs.readFileSync(path.join(here, "plugin-restore.js"), "utf8").replace(/^export /gm, "").trim();
const begin = "/* shiggy-plugin-restore:begin */";
const end = "/* shiggy-plugin-restore:end */";

function replaceOnce(expected, replacement) {
  if (bundle.split(expected).length !== 2) throw new Error("Cloud Sync build no longer matches the expected import entry point");
  bundle = bundle.replace(expected, () => replacement);
}

if (bundle.includes(begin)) {
  replaceOnce(bundle.slice(bundle.indexOf(begin), bundle.indexOf(end) + end.length), [begin, source, end].join("\n"));
} else {
  replaceOnce('function canImport(id){return!id.includes("cloud-sync")}', 'function canImport(id){return id!==vendetta.plugin?.id&&!id.toLowerCase().includes("cloud-sync")}');
  replaceOnce("var importCallback;function setImportCallback", [begin, source, end, "var importCallback;function setImportCallback"].join("\n"));
  replaceOnce("if(data){importCallback?.(!0);var iplugins=", "if(data){importCallback?.(!0);var updatedPluginCount=yield restoreInstalledPluginData(data.plugins,options,{plugins:import_plugins2.plugins,canImport,isPluginProxied,backend:import_storage2.createMMKVBackend,start:import_plugins2.startPlugin,stop:import_plugins2.stopPlugin,confirm:count=>new Promise(resolve=>import_common11.ReactNative.Alert.alert('Replace plugin settings?',count+' plugin(s) have different settings. The backup does not record which copy is newer.',[{text:'Keep current',style:'cancel',onPress:()=>resolve(false)},{text:'Replace',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)})),failed:()=>console.warn('[CloudSync] Could not restore installed plugin settings')});var iplugins=");
  replaceOnce("if(!iplugins[0]&&!ithemes[0]&&!ifonts[0]&&!icustomFonts[0])", "if(!updatedPluginCount&&!iplugins[0]&&!ithemes[0]&&!ifonts[0]&&!icustomFonts[0])");
  replaceOnce('var status={plugins:0,themes:0,fonts:0}', 'var status={plugins:updatedPluginCount,themes:0,fonts:0}');
  replaceOnce("new Promise(res=>{storage3&&RNCacheModule.setItem(id,storage3),(0,import_plugins2.installPlugin)(id,enabled).then(", "new Promise(res=>{Promise.resolve().then(async()=>{if(storage3)await import_storage2.createMMKVBackend(id).set(parsePluginData(storage3));await import_plugins2.installPlugin(id,enabled)}).then(");
}

fs.writeFileSync(index, bundle);
const info = JSON.parse(fs.readFileSync(manifest, "utf8"));
info.hash = createHash("sha256").update(bundle).digest("hex");
fs.writeFileSync(manifest, JSON.stringify(info) + "\n");
