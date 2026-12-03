const maxBackupChars = 2_000_000;
const maxDecodedBytes = 4_000_000;

export class BackupFormatError extends Error {
  constructor(code) {
    super("The backup format could not be read");
    this.code = code;
  }
}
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
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines.length === 6 && lines[5] === "") lines.pop();
  if (lines.length !== 5 || lines[0] !== "2") throw new BackupFormatError("unsupported-version");
  const records = (line, parse) => Object.fromEntries(line.split("\x01").filter(Boolean).map(row => parse(row.split("\x00"))));
  const plugins = records(lines[1], ([id, second, third]) => [
    id, { enabled: second === "1", storage: (second === "1" ? third : second) || "{}" },
  ]);
  const items = line => records(line, ([id, enabled]) => [id, { enabled: enabled === "1" }]);
  const custom = lines[4].split("\x01").filter(Boolean).map(row => {
    const [spec, serialized, enabled] = row.split("\x00");
    try {
      const font = JSON.parse(serialized);
      return isRecord(font) && Number.isFinite(Number(spec)) ? { ...font, spec: Number(spec), enabled: enabled === "1" } : null;
    } catch {
      return null;
    }
  }).filter(Boolean);
  return { plugins, themes: items(lines[2]), fonts: { installed: items(lines[3]), custom } };
}

function utf8(bytes) {
  // Some Android TextDecoder implementations throw on the fatal option.
  const parts = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    parts.push(Array.from(bytes.subarray(i, i + 8192), byte => "%" + byte.toString(16).padStart(2, "0")).join(""));
  }
  return decodeURIComponent(parts.join(""));
}

function parseJsonBackup(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new BackupFormatError("invalid-json");
  }
}

function parseCompressedBackup(text, fromBase64, decompress) {
  const compact = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  // Some existing Cloud Sync exports append a separate 41-byte block.
  // Keep the first block only when both boundaries have the observed padding.
  // The first block must still decompress and parse as a complete v2 backup.
  const segments = /^([A-Za-z0-9+/]+={1,2})([A-Za-z0-9+/]{55}=)$/.exec(compact);
  const encoded = segments && segments[1].length % 4 === 0 ? segments[1] : compact;
  const unpadded = encoded.replace(/=+$/, "");
  if (!unpadded || unpadded.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new BackupFormatError("invalid-base64");
  }
  let bytes;
  try {
    bytes = decompress(fromBase64(unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, "=")), maxDecodedBytes);
  } catch (error) {
    throw new BackupFormatError(error?.message === "Backup expands beyond size limit" ? "too-large" : "brotli-decode");
  }
  let raw;
  try {
    raw = utf8(bytes);
  } catch {
    throw new BackupFormatError("invalid-utf8");
  }
  return parseV2(raw);
}

function migrateLegacyBackup(backup) {
  if (!Array.isArray(backup?.plugins) || !Array.isArray(backup?.themes)) return backup;
  const plugins = backup.plugins.filter(item => isRecord(item) && typeof item.id === "string");
  const themes = backup.themes.filter(item => isRecord(item) && typeof item.id === "string");
  return {
    plugins: Object.fromEntries(plugins.map(({ id, enabled, options }) => [
      id, { enabled: enabled === true, storage: JSON.stringify(isRecord(options) ? options : {}) },
    ])),
    themes: Object.fromEntries(themes.map(({ id, enabled }) => [id, { enabled: enabled === true }])),
    fonts: { installed: {}, custom: [] },
  };
}

export function decodeBackup(input, fromBase64, decompress) {
  if (typeof input !== "string") throw new BackupFormatError("invalid-input");
  if (input.length > maxBackupChars) throw new BackupFormatError("too-large");
  const text = input.trim();
  let backup;
  if (text.startsWith("{")) {
    backup = migrateLegacyBackup(parseJsonBackup(text));
  } else {
    const encoded = text.startsWith('"') ? parseJsonBackup(text) : text;
    if (typeof encoded !== "string") throw new BackupFormatError("invalid-input");
    backup = parseCompressedBackup(encoded, fromBase64, decompress);
  }
  if (!isRecord(backup?.plugins) || !isRecord(backup?.themes) || !isRecord(backup?.fonts?.installed)
      || !Array.isArray(backup?.fonts?.custom)) throw new BackupFormatError("invalid-structure");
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
  let value;
  try {
    value = JSON.parse(entry.storage);
  } catch {
    return null;
  }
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
