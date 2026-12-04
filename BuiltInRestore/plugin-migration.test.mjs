import assert from "node:assert/strict";
import { test } from "node:test";
import { apexId, builtInIdFor, cloudId, migrateBuiltIn } from "./plugin-migration.mjs";

function fixture(plugins, stores, fail = false) {
  const calls = [];
  return {
    calls, stores,
    deps: {
      plugins,
      backend: id => ({
        get: async () => { calls.push(["read", id]); return stores[id] ?? {}; },
        set: async value => { if (fail) throw new Error("write failed"); stores[id] = value; calls.push(["write", id]); },
      }),
      register: plugin => calls.push(["register", plugin.id]),
      disableAlias: id => { plugins[id].retiredByBuiltIn = true; calls.push(["disable", id]); },
    },
  };
}

test("an exact-ID upgrade retains the original storage in place", async () => {
  const f = fixture({ [apexId]: { enabled: true } }, { [apexId]: { settings: { a: 1 } } });
  await migrateBuiltIn({ id: apexId }, f.deps);
  assert.deepEqual(f.calls, [["register", apexId]]);
  assert.deepEqual(f.stores[apexId], { settings: { a: 1 } });
});

test("an alternate URL is copied before its standalone plugin is disabled", async () => {
  const alias = "https://revenge.nexpid.xyz/cloud-sync/";
  const old = { config: { localOnly: true, selected: "old" } };
  const f = fixture({ [alias]: { enabled: true } }, { [alias]: old, [cloudId]: { config: { selected: "current" } } });
  await migrateBuiltIn({ id: cloudId }, f.deps);
  assert.deepEqual(f.stores[cloudId].config, { selected: "current", localOnly: true });
  assert.deepEqual(f.stores[alias], old);
  assert.deepEqual(f.calls.slice(-3), [["write", cloudId], ["register", cloudId], ["disable", alias]]);
  const writes = f.calls.filter(([op]) => op === "write").length;
  await migrateBuiltIn({ id: cloudId }, f.deps);
  assert.equal(f.calls.filter(([op]) => op === "write").length, writes);
  delete f.stores[cloudId].config.localOnly;
  await migrateBuiltIn({ id: cloudId }, f.deps);
  assert.equal(Object.hasOwn(f.stores[cloudId].config, "localOnly"), false);
});

test("saved account collisions preserve the existing record and merge account order", async () => {
  const alias = apexId.toUpperCase();
  const old = { accounts: { a: { label: "old" }, b: { label: "extra" } }, accountOrder: ["a","b"] };
  const f = fixture({ [alias]: {} }, { [alias]: old, [apexId]: { accounts: { a: { label: "current" } }, accountOrder: ["a"] } });
  await migrateBuiltIn({ id: apexId }, f.deps);
  assert.deepEqual(f.stores[apexId], { accounts: { a: { label: "current" }, b: { label: "extra" } }, accountOrder: ["a","b"] });
  assert.deepEqual(f.stores[alias], old);
});

test("a failed write leaves the standalone plugin available", async () => {
  const alias = "https://revenge.nexpid.xyz/cloud-sync/";
  const f = fixture({ [alias]: { enabled: true } }, { [alias]: { config: { valid: true } } }, true);
  await assert.rejects(() => migrateBuiltIn({ id: cloudId }, f.deps), /write failed/);
  assert.equal(f.calls.some(([op]) => op === "register" || op === "disable"), false);
  assert.equal(builtInIdFor("https://example.test/CloudSync/"), undefined);
});

test("recognized raw GitHub aliases prefer active settings when creating the built-in store", async () => {
  const active = cloudId.replace("/main/", "/refs/heads/main/");
  const inactive = "https://revenge.nexpid.xyz/cloud-sync/";
  const f = fixture({ [inactive]: { enabled: false }, [active]: { enabled: true } }, {
    [inactive]: { config: { choice: "inactive", other: true } },
    [active]: { config: { choice: "active" } },
  });
  assert.equal(builtInIdFor(active), cloudId);
  await migrateBuiltIn({ id: cloudId }, f.deps);
  assert.deepEqual(f.stores[cloudId].config, { choice: "active", other: true });
});
