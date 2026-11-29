(function (exports, vendetta) {
  "use strict";

  let timer = null;
  let observed = null;
  let removePatch = null;
  let reported = false;

  function clearPatch() {
    removePatch?.();
    removePatch = null;
    observed = null;
  }

  function attach(store) {
    const socket = store.getActiveSocketAndDevice()?.socket;
    if (socket === observed) return;
    clearPatch();
    if (typeof socket?.handleEvent !== "function") return;
    removePatch = vendetta.patcher.instead("handleEvent", socket, (args, original) => {
      const [message, ...rest] = args;
      const state = message?.event?.state;
      if (message?.type !== "PLAYER_STATE_CHANGED" ||
          state?.context?.type !== "playlist" ||
          state.item?.type !== "track" ||
          state.item.is_local !== false ||
          state.device?.is_private_session !== false) {
        return original(...args);
      }

      if (!reported) {
        console.log("[SpotifyPlaybackTest] skipped playlist context lookup");
        reported = true;
      }
      return original({
        ...message,
        event: {...message.event, state: {...state, context: null}}
      }, ...rest);
    });
    observed = socket;
    console.log("[SpotifyPlaybackTest] attached");
  }

  exports.default = {
    onLoad() {
      const info = vendetta.metro.common.ReactNative?.NativeModules;
      let build;
      try {
        for (const name of ["NativeClientInfoModule", "RTNClientInfoManager", "InfoDictionaryManager"]) {
          const clientInfo = globalThis.__turboModuleProxy?.(name) ??
            globalThis.nativeModuleProxy?.[name] ?? info?.[name];
          build = clientInfo?.getConstants?.()?.Build ?? clientInfo?.Build;
          if (build != null) break;
        }
      }
      catch { /* Unknown build: leave the test inactive. */ }
      if (String(build) !== "353011") {
        console.log("[SpotifyPlaybackTest] unsupported build");
        return;
      }
      const store = vendetta.metro.findByStoreName?.("SpotifyStore");
      if (typeof store?.getActiveSocketAndDevice !== "function") return;
      const check = () => {
        try { attach(store); }
        catch { console.warn("[SpotifyPlaybackTest] observer unavailable"); }
      };
      check();
      timer = setInterval(check, 1000);
    },
    onUnload() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      reported = false;
      clearPatch();
    }
  };
  Object.defineProperty(exports, "__esModule", {value: true});
  return exports;
})({}, vendetta);
