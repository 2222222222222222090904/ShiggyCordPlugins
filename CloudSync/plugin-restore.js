export function parsePluginData(serialized) {
  const data = JSON.parse(serialized);
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("Invalid plugin storage");
  }
  return data;
}

function orderedJson(value) {
  if (Array.isArray(value)) return "[" + value.map(orderedJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + orderedJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

export async function restoreInstalledPluginData(entries, options, deps) {
  const changes = [];
  for (const [id, entry] of Object.entries(entries ?? {})) {
    if (!Object.prototype.hasOwnProperty.call(deps.plugins, id) || !deps.canImport(id)) continue;
    if (!(deps.isPluginProxied(id) ? options.plugins : options.unproxiedPlugins)) continue;
    if (typeof entry?.storage !== "string" || typeof entry.enabled !== "boolean") continue;

    try {
      const backend = deps.backend(id);
      const current = await backend.get();
      const incoming = parsePluginData(entry.storage);
      const plugin = deps.plugins[id];
      const before = orderedJson(current);
      if (before === orderedJson(incoming) && plugin.enabled === entry.enabled) continue;
      changes.push({ id, incoming, backend, current, before, enabled: entry.enabled, wasEnabled: plugin.enabled });
    } catch {
      deps.failed();
    }
  }
  if (!changes.length) return 0;
  try {
    if (!await deps.confirm(changes.length)) return 0;
  } catch {
    deps.failed();
    return 0;
  }

  let restored = 0;
  for (const change of changes) {
    const { id, backend, before, current, incoming, enabled, wasEnabled } = change;
    const plugin = deps.plugins[id];
    if (!plugin || plugin.enabled !== wasEnabled) continue;

    let stopped = false;
    let committed = false;
    try {
      // Recheck once after the confirmation dialog so it cannot replace a concurrent change.
      if (orderedJson(await backend.get()) !== before) continue;
      if (wasEnabled) {
        deps.stop(id, false);
        stopped = true;
      }
      await backend.set(incoming);
      committed = true;
      plugin.enabled = enabled;
      if (enabled) {
        await deps.start(id);
        if (!plugin.enabled) throw new Error("Plugin could not restart with the restored settings");
      }
      restored++;
    } catch {
      try {
        if (committed) await backend.set(current);
        plugin.enabled = wasEnabled;
        if (stopped) await deps.start(id);
      } catch {
        // Report the failed restore without logging backup contents or credentials.
      }
      deps.failed();
    }
  }
  return restored;
}
