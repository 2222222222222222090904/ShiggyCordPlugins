from pathlib import Path
import json, shutil, hashlib

root = Path(__file__).resolve().parents[2]
src = root / "ShiggyCordPlugins/BuiltInRestore"
app = root / "ShiggyCord"
core = app / "src/core/builtinRestore"
core.mkdir(exist_ok=True)
for name in ("index.tsx", "backup-format.mjs", "brotli.generated.mjs", "plugin-migration.mjs"):
    shutil.copyfile(src / name, core / name)

def change(text, old, new):
    if new in text:
        return text
    assert text.count(old) == 1, old
    return text.replace(old,new,1)

cloudroot = src.parent / "CloudSync"
cloudid = "https://raw.githubusercontent.com/2222222222222222090904/ShiggyCordPlugins/main/CloudSync/"
apexid = "https://apexteampl.github.io/Apex-Plugins/MoreAlts/"
cloud = (cloudroot / "index.js").read_text(encoding="utf-8")
cloud = change(cloud, "onLoad:()=>onLoad,onUnload:()=>onUnload,settings:",
    "onLoad:()=>onLoad,onUnload:()=>onUnload,readBackup:()=>pickFile,importBackup:()=>importData,settings:")
cloud = change(cloud, "sync.plugins[item.id]={enabled:item.enabled,storage:JSON.stringify(stripNoCloudSync(storage3))}",
    """if(item.id==="https://apexteampl.github.io/Apex-Plugins/MoreAlts/"){var current=vendetta.metro.findByStoreName("UserStore")?.getCurrentUser()?.id;storage3={...storage3,shiggyPreferredAccount:current&&storage3?.accounts?.[current]?current:null}}sync.plugins[item.id]={enabled:item.enabled,storage:JSON.stringify(stripNoCloudSync(storage3))}""")
cloud = change(cloud, 'if(!(!debug&&vstorage.config.ignoredPlugins.includes(item.id)))', 'if(!vendetta.plugins.isBuiltInAlias?.(item.id)&&!(!debug&&vstorage.config.ignoredPlugins.includes(item.id)))')
cloud = change(cloud, 'function canImport(id){return id!==vendetta.plugin?.id&&!id.toLowerCase().includes("cloud-sync")}', 'function canImport(id){return !vendetta.plugins.isBuiltInAlias?.(id)&&id!==vendetta.plugin?.id&&!id.toLowerCase().includes("cloud-sync")}')
cloud = change(cloud, "yield restoreInstalledPluginData(data.plugins,options,", "yield restoreInstalledPluginData(Object.fromEntries(Object.entries(data.plugins).map(([id,item])=>[id,vendetta.plugins.isBuiltIn?.(id)?{...item,enabled:true}:item])),options,")
# Built-in settings use the native entries even if the old optional pin was off.
cloud = change(cloud, 'predicate:()=>vstorage.config.addToSettings,page:Settings_default', 'predicate:()=>true,page:Settings_default')
cloud_pin = cloud.index('value:vstorage.config.addToSettings})')
cloud_start = cloud.rindex('import_common18.React.createElement(FormSwitchRow,{',0,cloud_pin)
assert 'settings.config.settings_pin.title' in cloud[cloud_start:cloud_pin]
cloud = cloud[:cloud_start] + cloud[cloud_pin + len('value:vstorage.config.addToSettings}),'):]
apexroot = src / "vendor"
apex = (apexroot / "apex-index.js").read_bytes()
assert hashlib.sha256(apex).hexdigest() == "bd8f5107e06baee2d60e93342a1dde1ed5959c4c9dbce9fa1df22b7c8371eb23"
apex_js = apex.decode("utf-8")
apex_disabled = 'if(!a.storage.settings?.addToSidebar)return console.log("[AccountSwitcher] Sidebar disabled in settings"),function(){};'
assert apex_js.count(apex_disabled) == 1
apex_js = apex_js.replace(apex_disabled, "", 1)
apex_js = change(apex_js, 'predicate:function(){return a.storage.settings?.addToSidebar===!0}', 'predicate:function(){return true}')
apex_js = apex_js.replace('a.storage.settings.addToSidebar?', 'true?')
apex_start = apex_js.index('e.React.createElement(e.ReactNative.View,{key:"add-to-sidebar"')
apex_end = apex_js.index('e.React.createElement(e.ReactNative.View,{key:"conf',apex_start)
assert 'value:a.storage.settings.addToSidebar' in apex_js[apex_start:apex_end]
apex_js = apex_js[:apex_start] + apex_js[apex_end:]
plugins = [
    (cloudid, json.loads((cloudroot / "manifest.json").read_text(encoding="utf-8")), cloud),
    (apexid, json.loads((apexroot / "apex-manifest.json").read_text(encoding="utf-8")), apex_js),
]
data = [dict(id=plugin_id, manifest=manifest, enabled=True, update=False, js=js) for plugin_id,manifest,js in plugins]
(core / "bundled.generated.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

p = app / "src/core/vendetta/plugins.ts"
s = p.read_text(encoding="utf-8")
if "registerBuiltIn(plugin: VendettaPlugin)" not in s:
    exec(compile((src / "base-plugin-overlay.py").read_text(encoding="utf-8"), "base-plugin-overlay.py", "exec"))
p.write_text(s, encoding="utf-8")

p = app / "src/index.ts"
s = p.read_text(encoding="utf-8")
s = change(s, 'import initFixes from "@core/fixes";',
    'import initFixes from "@core/fixes";\nimport { initBuiltInRestore, startBuiltInRestore } from "@core/builtinRestore";')
s = change(s, '  window.bunny = lib;', '  window.bunny = lib;\n  const undoRestore = initBuiltInRestore();\n  if (undoRestore) lib.unload.push(undoRestore);')
s = change(s, '    await Promise.all([\n      VdPluginManager.initPlugins()',
    '    await startBuiltInRestore().catch(() => logger.log("[ShiggyRestore] Built-in add-ons unavailable"));\n\n    await Promise.all([\n      VdPluginManager.initPlugins()')
p.write_text(s, encoding="utf-8")

exec(compile((src / "extend-overlay.py").read_text(encoding="utf-8"), "extend-overlay.py", "exec"))
