from pathlib import Path
import json, shutil, hashlib

root = Path(__file__).resolve().parents[2]
src = root / "ShiggyCordPlugins/BuiltInRestore"
app = root / "ShiggyCord"
core = app / "src/core/builtinRestore"
core.mkdir(exist_ok=True)
for name in ("index.tsx", "backup-format.mjs", "brotli.generated.mjs"):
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
apexroot = src / "vendor"
apex = (apexroot / "apex-index.js").read_bytes()
assert hashlib.sha256(apex).hexdigest() == "bd8f5107e06baee2d60e93342a1dde1ed5959c4c9dbce9fa1df22b7c8371eb23"
plugins = [
    (cloudid, json.loads((cloudroot / "manifest.json").read_text(encoding="utf-8")), cloud),
    (apexid, json.loads((apexroot / "apex-manifest.json").read_text(encoding="utf-8")), apex.decode("utf-8")),
]
data = [dict(id=plugin_id, manifest=manifest, enabled=True, update=False, js=js) for plugin_id,manifest,js in plugins]
(core / "bundled.generated.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

p = app / "src/core/vendetta/plugins.ts"
s = p.read_text(encoding="utf-8")
s = change(s, "const pluginInstance: Record<string, EvaledPlugin> = {};",
"""const pluginInstance: Record<string, EvaledPlugin> = {};
const builtInPlugins = new Set<string>();
const startingBuiltIns = new Map<string, Promise<void>>();""")
s = change(s, "  plugins,\n  async pluginFetch", """  plugins,
  registerBuiltIn(plugin: VendettaPlugin) {
    builtInPlugins.add(plugin.id);
    if (plugins[plugin.id]?.js !== plugin.js || !plugins[plugin.id]?.enabled || plugins[plugin.id]?.update) {
      plugins[plugin.id] = { ...plugin, enabled: true, update: false };
    }
  },

  getInstance: (id: string) => pluginInstance[id],

  async updateBuiltInStorage(id: string, data: unknown) {
    if (!builtInPlugins.has(id)) throw new Error("Expected a built-in plugin");
    await startingBuiltIns.get(id);
    const restart = !!pluginInstance[id];
    if (restart) this.stopPlugin(id, false);
    await createMMKVBackend(id).set(data);
    if (restart) await this.startPlugin(id);
  },

  async pluginFetch""")
s = change(s, '    if (!id.endsWith("/")) id += "/";\n    const existingPlugin = plugins[id];',
    '    if (!id.endsWith("/")) id += "/";\n    if (builtInPlugins.has(id)) return;\n    const existingPlugin = plugins[id];')
s = change(s, '  async startPlugin(id: string) {\n    if (!id.endsWith("/")) id += "/";',
"""  async startPlugin(id: string) {
    if (!id.endsWith("/")) id += "/";
    if (!builtInPlugins.has(id)) return this.loadPlugin(id);
    if (pluginInstance[id]) return;
    const current = startingBuiltIns.get(id);
    if (current) return current;
    const started = this.loadPlugin(id).finally(() => startingBuiltIns.delete(id));
    startingBuiltIns.set(id, started);
    return started;
  },

  async loadPlugin(id: string) {""")
s = change(s, '  stopPlugin(id: string, disable = true) {\n    if (!id.endsWith("/")) id += "/";',
    '  stopPlugin(id: string, disable = true) {\n    if (!id.endsWith("/")) id += "/";\n    if (disable && builtInPlugins.has(id)) return;')
s = change(s, '  async removePlugin(id: string) {\n    if (!id.endsWith("/")) id += "/";',
    '  async removePlugin(id: string) {\n    if (!id.endsWith("/")) id += "/";\n    if (builtInPlugins.has(id)) throw new Error("This plugin is built in");')
s = change(s, 'const enabledIds = allIds.filter((pl) => plugins[pl].enabled);',
    'const enabledIds = allIds.filter((pl) => plugins[pl].enabled && !builtInPlugins.has(pl));')
p.write_text(s, encoding="utf-8")

p = app / "src/index.ts"
s = p.read_text(encoding="utf-8")
s = change(s, 'import initFixes from "@core/fixes";',
    'import initFixes from "@core/fixes";\nimport { initBuiltInRestore, startBuiltInRestore } from "@core/builtinRestore";')
s = change(s, '  window.bunny = lib;', '  window.bunny = lib;\n  const undoRestore = initBuiltInRestore();\n  if (undoRestore) lib.unload.push(undoRestore);')
s = change(s, '    await Promise.all([\n      VdPluginManager.initPlugins()',
    '    await startBuiltInRestore().catch(() => logger.log("[ShiggyRestore] Built-in add-ons unavailable"));\n\n    await Promise.all([\n      VdPluginManager.initPlugins()')
p.write_text(s, encoding="utf-8")

manager = root / "ShiggyManager/app/src/main/kotlin/com/aliucord/manager/patcher"
p = manager / "ShiggyPatchRunner.kt"
s = change(p.read_text(encoding="utf-8"), "InjectShiggyBundleStep(),", "InjectShiggyBundleStep(options.packageName),")
p.write_text(s, encoding="utf-8")
p = manager / "steps/patch/InjectShiggyBundleStep.kt"
s = p.read_text(encoding="utf-8")
s = change(s, "class InjectShiggyBundleStep : Step(), KoinComponent {",
    "class InjectShiggyBundleStep(private val packageName: String) : Step(), KoinComponent {")
s = change(s, "        val bytes = application.assets.open(BUNDLE_ASSET).use { it.readBytes() }",
"""        val restoreTest = packageName == "dev.shiggy.cord.c"
        val asset = if (restoreTest) RESTORE_TEST_BUNDLE else BUNDLE_ASSET
        val bundle = application.assets.open(asset).use { it.readBytes() }
        val bytes = if (restoreTest) "globalThis.__SHIGGY_RESTORE_TEST__=true;\\\\n".toByteArray() + bundle else bundle""".replace("\\\\n","\\n"))
s = change(s, '        private const val TARGET_PATH = "assets/Shiggy.bundle"',
'        private const val RESTORE_TEST_BUNDLE = "local/shiggycord-restore-test.min.js"\n        private const val TARGET_PATH = "assets/Shiggy.bundle"')
p.write_text(s, encoding="utf-8")
