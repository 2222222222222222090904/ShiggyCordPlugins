import { test } from "node:test";
import assert from "node:assert/strict";
import { brotliCompressSync } from "node:zlib";
import { fromBase64, decompress } from "./brotli.generated.mjs";
import { apexId, cloudId, decodeBackup, excludeBuiltIns, getApexBackup } from "./backup-format.mjs";

const id = "123456789012345678";
const storage = JSON.stringify({
  accounts: { [id]: { username: "Fixture", token: "synthetic-not-a-session" } },
  accountOrder: [id],
  shiggyPreferredAccount: id,
});
const data = { plugins: { [apexId]: { enabled: true, storage } }, themes: {}, fonts: { installed: {}, custom: [] } };
const decode = input => decodeBackup(input, fromBase64, decompress);

test("Cloud Sync v2 compressed backup decodes before sign-in", () => {
  const file = brotliCompressSync("2\n" + apexId + "\x001\x00" + storage + "\n\n\n").toString("base64");
  assert.deepEqual(decode(file), data);
});
test("JSON backup recovers only a valid explicit account preference", () => {
  assert.equal(getApexBackup(decode(JSON.stringify(data)).plugins).preferred, id);
  const old = JSON.parse(storage);
  delete old.shiggyPreferredAccount;
  assert.equal(getApexBackup({ [apexId]: { storage: JSON.stringify(old) } }).preferred, null);
  assert.equal(getApexBackup({ [apexId]: { storage: '{"accounts":{}}' } }).preferred, null);
});
test("built-in slots do not reach the external plugin installer", () => {
  const input = { [apexId]: {}, [cloudId]: {}, "https://example.test/plugin/": {} };
  assert.deepEqual(Object.keys(excludeBuiltIns(input)), ["https://example.test/plugin/"]);
});
test("malformed or oversized files fail before any import", () => {
  assert.throws(() => decode("not a backup"));
  assert.throws(() => decode("{}"));
  assert.throws(() => decode("A".repeat(2_000_001)));
});


test("compressed input cannot expand past the output limit", () => {
  const compressed = brotliCompressSync("A".repeat(4_000_001)).toString("base64");
  assert.throws(() => decode(compressed), { code: "too-large" });
});

test("current server accepts a final newline and optional fonts", () => {
  const file = brotliCompressSync("2\n" + apexId + "\x001\x00" + storage + "\n\n\n\n").toString("base64");
  assert.deepEqual(decode(file), data);
});

test("legacy Cloud Sync data converts plugin options and keeps saved accounts", () => {
  const legacy = JSON.stringify({ plugins: [{ id: apexId, enabled: true, options: JSON.parse(storage) }], themes: [] });
  assert.deepEqual(decode(legacy), data);
});

test("a quoted or unpadded file still identifies a v2 backup", () => {
  const file = brotliCompressSync("2\n" + apexId + "\x001\x00" + storage + "\n\n\n").toString("base64url");
  assert.deepEqual(decode(JSON.stringify(file)), data);
});

test("decode errors identify the failed step without echoing input", () => {
  assert.throws(() => decode("not a backup!"), { code: "invalid-base64" });
  assert.throws(() => decode("AAAA"), { code: "brotli-decode" });
  assert.throws(() => decode(brotliCompressSync("3\n\n\n\n").toString("base64")), { code: "unsupported-version" });
});

test("valid Unicode backup opens when the platform TextDecoder rejects strict options", () => {
  const original = globalThis.TextDecoder;
  const unicodeStorage = storage.replace("Fixture", "Zoë 🐈");
  const file = brotliCompressSync("2\n" + apexId + "\x001\x00" + unicodeStorage + "\n\n\n").toString("base64");
  try {
    globalThis.TextDecoder = class {
      constructor() {
        throw new Error("The fatal option is unsupported");
      }
    };
    assert.equal(getApexBackup(decode(file).plugins).accounts[id].username, "Zoë 🐈");
  } finally {
    globalThis.TextDecoder = original;
  }
});

test("malformed UTF-8 remains an error", () => {
  const data = Buffer.concat([Buffer.from("2\n"), Buffer.from([0xc0, 0xaf]), Buffer.from("\n\n\n")]);
  assert.throws(() => decode(brotliCompressSync(data).toString("base64")), { code: "invalid-utf8" });
});

test("exports with a separately padded 41-byte trailer restore the complete backup", () => {
  const body = "2\n" + apexId + "\x001\x00" + storage + "\n\n\n";
  const prefix = [body, body + "\n"].map(text => brotliCompressSync(text).toString("base64")).find(block => block.endsWith("="));
  assert.ok(prefix);
  const trailer = Buffer.alloc(41, 0x9d).toString("base64");
  assert.deepEqual(decode(prefix + trailer), data);
  assert.throws(() => decode(prefix + trailer.slice(1)), { code: "invalid-base64" });
  assert.throws(() => decode("Zg==" + trailer), { code: "unsupported-version" });
});
