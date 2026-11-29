(function (exports, vendetta) {
  "use strict";

  let unpatch;
  let reported = false;

  function isDiscordAutoPause(stack) {
    if (typeof stack !== "string") return false;
    return stack.split("\n").some(line =>
      /^\s*at autoPause \([^\r\n]*\bindex\.android\.bundle:\d+:\d+\)\s*$/.test(line)
    );
  }

  exports.default = {
    onLoad() {
      if (unpatch) return;
      const actions = vendetta.metro.findByProps?.(
        "SpotifyAPI", "subscribePlayerStateNotifications", "getDevices", "play", "pause"
      );
      if (typeof actions?.pause !== "function" || typeof vendetta.patcher?.instead !== "function") {
        console.log("[SpotifyCallPauseFix] unsupported Discord build");
        return;
      }

      unpatch = vendetta.patcher.instead("pause", actions, (args, original) => {
        // Match the caller, rather than the fact that a voice call is active.
        // Pause buttons and other callers must still reach Spotify.
        let automatic = false;
        try { automatic = isDiscordAutoPause(new Error().stack); }
        catch { /* Pass through if this build cannot report the caller. */ }
        if (!automatic) return original(...args);

        if (!reported) {
          reported = true;
          console.log("[SpotifyCallPauseFix] skipped Discord automatic pause");
        }
        return Promise.resolve();
      });
      console.log("[SpotifyCallPauseFix] ready");
    },

    onUnload() {
      unpatch?.();
      unpatch = undefined;
      reported = false;
    }
  };
  Object.defineProperty(exports, "__esModule", {value: true});
  return exports;
})({}, vendetta);
