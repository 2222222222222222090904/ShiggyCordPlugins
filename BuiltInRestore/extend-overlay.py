p = app / "src/core/vendetta/plugins.ts"
s = p.read_text(encoding="utf-8")
s = change(s, "  enabled: boolean;\n  update: boolean;", "  enabled: boolean;\n  update: boolean;\n  retiredByBuiltIn?: boolean;")
s = change(s, 'import { Author } from "@lib/addons/types";', 'import { Author } from "@lib/addons/types";\nimport { builtInIdFor } from "@core/builtinRestore/plugin-migration.mjs";')
s = change(s, "  getInstance: (id: string) => pluginInstance[id],", """  isBuiltIn: (id: string) => builtInPlugins.has(id),

  isBuiltInAlias(id: string) {
    const canonical = builtInIdFor(id);
    return Boolean(canonical && canonical !== id && builtInPlugins.has(canonical));
  },

  retireBuiltInAlias(id: string) {
    const plugin = plugins[id];
    if (plugin && (!plugin.retiredByBuiltIn || plugin.enabled || plugin.update)) {
      if (pluginInstance[id]) this.stopPlugin(id, false);
      plugins[id] = { ...plugin, enabled: false, update: false, retiredByBuiltIn: true };
    }
  },

  getInstance: (id: string) => pluginInstance[id],""")
s = change(s, '    if (builtInPlugins.has(id)) return;\n    const existingPlugin', '    if (builtInPlugins.has(id) || this.isBuiltInAlias(id)) return;\n    const existingPlugin')
s = change(s, '    if (typeof id !== "string" || id in plugins)', '    if (this.isBuiltInAlias(id)) throw new Error("This plugin is built in");\n    if (typeof id !== "string" || id in plugins)')
s = change(s, '      ...window.vendetta,\n      plugin:', """      ...window.vendetta,
      plugins: {
        ...window.vendetta.plugins,
        isBuiltIn: (id: string) => this.isBuiltIn(id),
        isBuiltInAlias: (id: string) => this.isBuiltInAlias(id),
      },
      plugin:""")
s = change(s, '    if (!builtInPlugins.has(id)) return this.loadPlugin(id);', '    if (this.isBuiltInAlias(id)) return;\n    if (!builtInPlugins.has(id)) return this.loadPlugin(id);')
s = change(s, '    if (builtInPlugins.has(id)) throw new Error("This plugin is built in");', '    if (builtInPlugins.has(id) || this.isBuiltInAlias(id)) throw new Error("This plugin is built in and its saved data is retained");')
s = change(s, 'plugins[pl].enabled && !builtInPlugins.has(pl)', 'plugins[pl].enabled && !builtInPlugins.has(pl) && !this.isBuiltInAlias(pl)')
p.write_text(s, encoding="utf-8")

p = app / "src/core/ui/settings/pages/Plugins/index.tsx"
s = p.read_text(encoding="utf-8")
s = change(s, '          const vdPlugins = vdIds\n            .slice()', '          const vdPlugins = vdIds\n            .filter(id => !VdPluginManager.isBuiltIn(id) && !VdPluginManager.isBuiltInAlias(id))\n            .slice()')
p.write_text(s, encoding="utf-8")

manager = root / "ShiggyManager/app/src/main/kotlin/com/aliucord/manager/patcher"
p = manager / "ShiggyPatchRunner.kt"
s = p.read_text(encoding="utf-8").replace("InjectShiggyBundleStep(options.packageName),", "InjectShiggyBundleStep(),")
p.write_text(s, encoding="utf-8")
p = manager / "steps/patch/InjectShiggyBundleStep.kt"
s = p.read_text(encoding="utf-8")
s = s.replace("class InjectShiggyBundleStep(private val packageName: String) : Step(), KoinComponent {", "class InjectShiggyBundleStep : Step(), KoinComponent {")
before = s.find('        val restoreTest = packageName == "dev.shiggy.cord.c"')
if before >= 0:
    after = s.index("\n\n", before)
    s = s[:before] + "        val bytes = application.assets.open(BUNDLE_ASSET).use { it.readBytes() }" + s[after:]
s = s.replace('        private const val RESTORE_TEST_BUNDLE = "local/shiggycord-restore-test.min.js"\n', "")
p.write_text(s, encoding="utf-8")
