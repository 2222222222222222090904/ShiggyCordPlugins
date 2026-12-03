const maxBackupChars = 2_000_000;
const maxDecodedBytes = 4_000_000;
export const apexId = "https://apexteampl.github.io/Apex-Plugins/MoreAlts/";
export const cloudId = "https://raw.githubusercontent.com/2222222222222222090904/ShiggyCordPlugins/main/CloudSync/";

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isId = value => typeof value === "string" && /^\d{17,22}$/.test(value);
const httpsUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

function parseV2(text) {
  const lines = text.split("\n");
  if (lines.length !== 5 || lines[0] !== "2") throw new Error("Unsupported Cloud Sync backup");
  const records = (line, parse) => Object.fromEntries(line.split("\x01").filter(Boolean).map(row => parse(row.split("\x00"))));
  const plugins = records(lines[1], ([id, second, third]) => [
    id, { enabled: second === "1", storage: (second === "1" ? third : second) || "{}" },
  ]);
  const items = line => records(line, ([id, enabled]) => [id, { enabled: enabled === "1" }]);
  const custom = lines[4].split("\x01").filter(Boolean).map(row => {
    const [spec, serialized, enabled] = row.split("\x00");
    return { ...JSON.parse(serialized), spec: Number(spec), enabled: enabled === "1" };
  });
  return { plugins, themes: items(lines[2]), fonts: { installed: items(lines[3]), custom } };
}

function utf8(bytes) {
  if (typeof TextDecoder === "function") return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const parts = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    parts.push(Array.from(bytes.subarray(i, i + 8192), byte => "%" + byte.toString(16).padStart(2, "0")).join(""));
  }
  return decodeURIComponent(parts.join(""));
}

export function decodeBackup(input, fromBase64, decompress) {
  if (typeof input !== "string" || input.length > maxBackupChars) throw new Error("Backup file is too large");
  const text = input.trim().replace(/^\uFEFF/, "");
  let backup;
  if (text.startsWith("{")) {
    backup = JSON.parse(text);
  } else {
    const base64 = text.replace(/\s+/g, "");
    if (!base64 || base64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error("Invalid backup file");
    backup = parseV2(utf8(decompress(fromBase64(base64), maxDecodedBytes)));
  }
  if (!isRecord(backup?.plugins) || !isRecord(backup?.themes) || !isRecord(backup?.fonts?.installed)
      || !Array.isArray(backup?.fonts?.custom)) throw new Error("Invalid backup structure");
  const filtered = (items, predicate) => Object.fromEntries(Object.entries(items).filter(([id, item]) => httpsUrl(id) && predicate(item)));
  return {
    plugins: filtered(backup.plugins, item => isRecord(item) && typeof item.enabled === "boolean" && typeof item.storage === "string"),
    themes: filtered(backup.themes, item => isRecord(item) && typeof item.enabled === "boolean"),
    fonts: {
      installed: filtered(backup.fonts.installed, item => isRecord(item) && typeof item.enabled === "boolean"),
      custom: backup.fonts.custom.filter(item => isRecord(item) && typeof item.name === "string"),
    },
  };
}

export function getApexBackup(plugins) {
  const entry = Object.entries(plugins).find(([id]) => id.replace(/\/$/, "").toLowerCase() === apexId.slice(0, -1).toLowerCase())?.[1];
  if (!entry) return null;
  const value = JSON.parse(entry.storage);
  if (!isRecord(value?.accounts)) return null;
  const records = Object.entries(value.accounts).filter(([id, record]) => isId(id)
    && isRecord(record) && typeof record.username === "string" && typeof record.token === "string" && record.token.length > 0);
  const accounts = Object.fromEntries(records);
  const order = Array.isArray(value.accountOrder) ? value.accountOrder.filter(id => Object.prototype.hasOwnProperty.call(accounts, id)) : [];
  const accountOrder = [...new Set([...order, ...Object.keys(accounts)])];
  const preferred = accountOrder.includes(value.shiggyPreferredAccount) ? value.shiggyPreferredAccount : null;
  return { accounts, accountOrder, preferred };
}

export function excludeBuiltIns(plugins) {
  const normalize = value => value.replace(/\/$/, "").toLowerCase();
  const ids = [normalize(apexId), normalize(cloudId)];
  return Object.fromEntries(Object.entries(plugins).filter(([id]) => !ids.includes(normalize(id))));
}
