import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePluginData, restoreInstalledPluginData } from "./plugin-restore.js";

const formats = { plugins: true, unproxiedPlugins: true };
const id = "https://example.test/plugin/";
const backup = { [id]: { enabled: true, storage: '{"value":2}' } };

function fixture({ confirm = true, enabled = true, restartFails = false } = {}) {
  let local = { value: 1 };
  const calls = [];
  let starts = 0;
  const plugins = { [id]: { enabled } };
  return {
    calls, plugins,
    get local() { return local; },
    deps: {
      plugins,
      canImport: () => true,
      isPluginProxied: () => false,
      backend: () => ({
        get: async () => local,
        set: async data => { local = data; calls.push(["write", data.value]); },
      }),
      confirm: async count => { calls.push(["confirm", count]); return confirm; },
      stop: () => { calls.push(["stop"]); },
      start: () => { calls.push(["start"]); if (restartFails && !starts++) plugins[id].enabled = false; },
      failed: () => { calls.push(["failed"]); },
    },
  };
}

test("conflicting legacy settings require confirmation", async () => {
  const f = fixture({ confirm: false });
  assert.equal(await restoreInstalledPluginData(backup, formats, f.deps), 0);
  assert.deepEqual(f.calls, [["confirm", 1]]);
  assert.deepEqual(f.local, { value: 1 });
});

test("confirmed data is written before the running plugin restarts", async () => {
  const f = fixture();
  assert.equal(await restoreInstalledPluginData(backup, formats, f.deps), 1);
  assert.deepEqual(f.calls, [["confirm", 1], ["stop"], ["write", 2], ["start"]]);
  assert.deepEqual(f.local, { value: 2 });
});

test("failed start restores previous data and enabled state", async () => {
  const f = fixture({ restartFails: true });
  assert.equal(await restoreInstalledPluginData(backup, formats, f.deps), 0);
  assert.deepEqual(f.calls, [["confirm", 1], ["stop"], ["write", 2], ["start"], ["write", 1], ["start"], ["failed"]]);
  assert.deepEqual(f.local, { value: 1 });
  assert.equal(f.plugins[id].enabled, true);
});

test("same data, excluded and missing plugins are left alone", async () => {
  const f = fixture();
  assert.equal(await restoreInstalledPluginData({
    [id]: { enabled: true, storage: '{"value":1}' },
    "https://example.test/missing/": { enabled: true, storage: "{}" },
  }, formats, f.deps), 0);
  assert.equal(await restoreInstalledPluginData(backup, { ...formats, unproxiedPlugins: false }, f.deps), 0);
  assert.deepEqual(f.calls, []);
  assert.throws(() => parsePluginData("null"), /Invalid plugin storage/);
});
