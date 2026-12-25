/*
 * Mobile port of ShowSongName by prism.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
(function (exports, vendetta) {
  "use strict";

  let unpatch;

  function showTitle([activity, showListeningDetails], result) {
    if (!showListeningDetails || activity?.type !== 2 || activity.name !== "Spotify") return;
    const { details, state } = activity;
    if (typeof details !== "string" || !details.trim() || typeof state !== "string" || !state) return;

    // Discord joins the artist names with commas in its compact Spotify summary.
    const artist = state.split("; ").join(", ");
    if (result?.text !== artist) return;
    return { ...result, text: details };
  }

  exports.default = {
    onLoad() {
      if (unpatch) return;
      const formatter = globalThis.bunny?.metro?.findByFilePath?.(
        "modules/activity_status/getActivityStatusText.tsx", false
      );
      const owner = typeof formatter?.default === "function"
        ? formatter
        : vendetta.metro.findByName?.("getActivityStatusText", false);
      if (typeof owner?.default !== "function") {
        console.warn("[ShowSongName] Activity formatter unavailable");
        return;
      }
      unpatch = vendetta.patcher.after("default", owner, showTitle);
      console.log("[ShowSongName] Activity formatter attached");
    },

    onUnload() {
      unpatch?.();
      unpatch = undefined;
    },
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
