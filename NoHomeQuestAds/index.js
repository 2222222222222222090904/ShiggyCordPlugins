(function(exports, vendetta) {
  "use strict";

  const unpatches = [];
  const timers = new Set();
  const noHomeDockAds = Object.freeze([]);
  const paths = [
    "modules/quests/native/QuestDock/QuestDock.tsx",
    "modules/quests/native/QuestDock/QuestDockContentCollapsed.tsx",
    "modules/quests/native/QuestDock/QuestDockContentExpanded.tsx"
  ];

  function suppressComponent(owner, key, component, label) {
    if (typeof component === "function") {
      unpatches.push(vendetta.patcher.instead(key, owner, () => null));
      console.log("[NoHomeQuestAds] suppressed", label, "function export");
      return true;
    }

    if (typeof component?.type === "function") {
      unpatches.push(vendetta.patcher.instead("type", component, () => null));
      console.log("[NoHomeQuestAds] suppressed", label, "memo type");
      return true;
    }

    if (typeof component?.render === "function") {
      unpatches.push(vendetta.patcher.instead("render", component, () => null));
      console.log("[NoHomeQuestAds] suppressed", label, "forward-ref render");
      return true;
    }

    return false;
  }

  function patchQuestDock() {
    const metro = globalThis.bunny?.metro;
    if (typeof metro?.findByFilePath !== "function") {
      console.warn("[NoHomeQuestAds] ShiggyCord file-path finder unavailable");
      return false;
    }

    let patched = 0;
    for (const path of paths) {
      const module = metro.findByFilePath(path, false);
      if (!module) continue;

      if (suppressComponent(module, "default", module.default, path)) {
        patched++;
        continue;
      }

      for (const key of Object.keys(module)) {
        if (suppressComponent(module, key, module[key], `${path}:${key}`)) {
          patched++;
          break;
        }
      }

      console.warn("[NoHomeQuestAds] module found without patchable component", path, Object.keys(module));
    }

    if (!patched) console.warn("[NoHomeQuestAds] QuestDock module not found");
    return patched > 0;
  }

  function patchQuestDockLayout() {
    const hooks = globalThis.bunny?.metro?.findByFilePath?.(
      "modules/quests/native/QuestHooks.native.tsx", false
    );
    if (typeof hooks?.useIsMobileQuestDockRenderedBase !== "function") {
      console.log("[NoHomeQuestAds] profile layout hook unavailable");
      return;
    }

    // Keep Discord's hook calls intact and use the profile bar's standalone layout.
    unpatches.push(
      vendetta.patcher.after("useIsMobileQuestDockRenderedBase", hooks, () => false)
    );
    console.log("[NoHomeQuestAds] profile layout hook installed");
  }

  function patchHomeDockAdDelivery() {
    const { metro, patcher } = vendetta;
    const findByFilePath = globalThis.bunny?.metro?.findByFilePath;
    const placementModule = findByFilePath?.(
      "../discord_common/js/shared/shared-constants/AdPlacement.tsx", false
    ) ?? metro.findByProps?.("AdPlacement");
    const placement = placementModule?.AdPlacement?.MOBILE_HOME_DOCK_AREA;
    const store = findByFilePath?.("modules/ads/AdDeliveryStore.tsx", true)
      ?? metro.findByStoreName?.("AdDeliveryStore");
    if (placement == null || typeof store?.getAdDecisionsForPlacement !== "function") {
      console.log("[NoHomeQuestAds] Home Dock ad hook unavailable", placement != null, !!store);
      return;
    }

    // The mounted profile bar subscribes to this placement's first ad decision.
    let logged = false;
    unpatches.push(patcher.after("getAdDecisionsForPlacement", store, ([requested], decisions) => {
      if (requested !== placement) return;
      if (!logged) {
        logged = true;
        console.log("[NoHomeQuestAds] intercepted Home Dock selector", Boolean(decisions?.length));
      }
      return noHomeDockAds;
    }));
    return store;
  }

  function refreshStore(store) {
    try {
      if (typeof store?.emitChange === "function") store.emitChange();
      else store?.doEmitChanges?.();
    }
    catch (error) { console.warn("[NoHomeQuestAds] store refresh failed", String(error)); }
  }

  function patchQuestDockStore() {
    const store = vendetta.metro.findByStoreName?.("QuestDockStore");
    if (!store) {
      console.warn("[NoHomeQuestAds] visibility store unavailable");
      return false;
    }

    if (typeof store.isEligibleToBeVisible === "function") {
      unpatches.push(
        vendetta.patcher.instead("isEligibleToBeVisible", store, () => false)
      );
      console.log("[NoHomeQuestAds] disabled QuestDockStore visibility method");
      return store;
    }

    const owners = [store, Object.getPrototypeOf(store)].filter(Boolean);
    for (const owner of owners) {
      const descriptor = Object.getOwnPropertyDescriptor(owner, "isEligibleToBeVisible");
      if (!descriptor?.get || descriptor.configurable === false) continue;

      Object.defineProperty(owner, "isEligibleToBeVisible", {
        ...descriptor,
        get: () => false
      });
      unpatches.push(() => {
        Object.defineProperty(owner, "isEligibleToBeVisible", descriptor);
      });
      console.log("[NoHomeQuestAds] disabled QuestDockStore visibility getter");
      return store;
    }

    console.warn(
      "[NoHomeQuestAds] visibility gate unavailable",
      typeof store.isEligibleToBeVisible
    );
    return false;
  }

  let questStore;
  let adDeliveryStore;

  const plugin = {
    onLoad() {
      questStore = patchQuestDockStore();
      patchQuestDockLayout();
      adDeliveryStore = patchHomeDockAdDelivery();
      patchQuestDock();
      for (const delay of [0, 500, 2000]) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          refreshStore(questStore);
          refreshStore(adDeliveryStore);
        }, delay);
        timers.add(timer);
      }
    },
    onUnload() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      while (unpatches.length) {
        try { unpatches.pop()(); }
        catch (error) { console.warn("[NoHomeQuestAds] unpatch failed", String(error)); }
      }
      refreshStore(questStore);
      refreshStore(adDeliveryStore);
      questStore = adDeliveryStore = undefined;
    }
  };

  exports.default = plugin;
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
