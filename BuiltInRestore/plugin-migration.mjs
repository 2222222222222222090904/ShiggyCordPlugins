const canonical = {
  cloud: "https://raw.githubusercontent.com/2222222222222222090904/ShiggyCordPlugins/main/CloudSync/",
  apex: "https://apexteampl.github.io/Apex-Plugins/MoreAlts/",
};
export const cloudId = canonical.cloud;
export const apexId = canonical.apex;

const normalize = id => id.trim().replace(/\/+$/, "").toLowerCase()
  .replace(/^(https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+)\/refs\/heads\//, "$1/");
const aliasGroups = new Map([
  [apexId, [apexId, "https://raw.githubusercontent.com/ApexTeamPL/Apex-Plugins/builds/MoreAlts/"]],
  [cloudId, [
    cloudId,
    "https://2222222222222222090904.github.io/ShiggyCordPlugins/CloudSync/",
    "https://revenge.nexpid.xyz/cloud-sync/",
    "https://vendetta.nexpid.xyz/cloud-sync/",
    "https://bunny.nexpid.xyz/cloud-sync/",
    "https://dev.bunny.nexpid.xyz/cloud-sync/",
  ]],
]);

export function builtInIdFor(id) {
  const source = normalize(id);
  for (const [target, urls] of aliasGroups) {
    if (urls.some(url => normalize(url) === source)) return target;
  }
  return undefined;
}

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function mergeMissing(current, previous, path = []) {
  if (!isRecord(current) || !isRecord(previous)) return current;
  const keys = [...new Set([...Object.keys(current), ...Object.keys(previous)])];
  return Object.fromEntries(keys.filter(key => !["__proto__", "constructor", "prototype"].includes(key)).map(key => {
    const exists = Object.prototype.hasOwnProperty.call(current, key);
    if (!exists) return [key, previous[key]];
    // Preserve each existing saved session as a complete record.
    if (path.length === 1 && path[0] === "accounts") return [key, current[key]];
    if (!path.length && key === "accountOrder" && Array.isArray(current[key]) && Array.isArray(previous[key])) {
      return [key, [...new Set([...current[key], ...previous[key]])]];
    }
    return [key, mergeMissing(current[key], previous[key], [...path, key])];
  }));
}

export async function migrateBuiltIn(plugin, deps) {
  const aliases = Object.keys(deps.plugins).filter(id => id !== plugin.id && builtInIdFor(id) === plugin.id);
  const pending = aliases.filter(id => !deps.plugins[id]?.retiredByBuiltIn)
    .sort((a, b) => Number(Boolean(deps.plugins[b].enabled)) - Number(Boolean(deps.plugins[a].enabled)));
  if (pending.length) {
    const target = deps.backend(plugin.id);
    const current = await target.get();
    if (!isRecord(current)) throw new Error("Unreadable built-in storage");
    let restored = current;
    for (const id of pending) {
      const previous = await deps.backend(id).get();
      if (!isRecord(previous)) throw new Error("Unreadable previous plugin storage");
      restored = mergeMissing(restored, previous);
    }
    if (JSON.stringify(restored) !== JSON.stringify(current)) await target.set(restored);
  }

  // Exact-ID installations use the same backend without copying or deleting it.
  // Keep alias data on disk, including conflicting values, for rollback.
  deps.register(plugin);
  for (const id of aliases) deps.disableAlias(id);
}
