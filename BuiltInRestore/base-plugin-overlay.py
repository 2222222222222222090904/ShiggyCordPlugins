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
