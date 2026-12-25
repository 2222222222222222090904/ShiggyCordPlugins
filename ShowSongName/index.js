/*
 * Mobile port of ShowSongName by prism.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
(function (exports, vendetta) {
  "use strict";

  const unpatches = [];
  let reported = false;

  function getSpotifyLabel(activity) {
    if (activity?.type !== 2 || activity.name !== "Spotify") return;
    const { details, state } = activity;
    if (typeof details !== "string" || !details.trim() || typeof state !== "string" || !state) return;
    return { title: details, artist: state.split("; ").join(", ") };
  }

  function report(surface) {
    if (reported) return;
    reported = true;
    console.log("[ShowSongName] Spotify title rendered via", surface);
  }

  function patchFormatter([activity, showListeningDetails], result) {
    if (!showListeningDetails) return;
    const label = getSpotifyLabel(activity);
    if (!label || result?.text !== label.artist) return;
    report("formatter");
    return { ...result, text: label.title };
  }

  function replaceArtist(node, label, react, depth = 0) {
    if (node === label.artist) return label.title;
    if (depth >= 6) return node;

    if (Array.isArray(node)) {
      const children = node.map(child => replaceArtist(child, label, react, depth + 1));
      return children.some((child, index) => child !== node[index]) ? children : node;
    }

    if (!react.isValidElement(node)) return node;
    const children = replaceArtist(node.props.children, label, react, depth + 1);
    return children === node.props.children ? node : react.cloneElement(node, {}, children);
  }

  function attach(path, name, hook) {
    try {
      const module = globalThis.bunny?.metro?.findByFilePath?.(path, false);
      const owner = typeof module?.default === "function" ? module : vendetta.metro.findByName?.(name, false);
      if (typeof owner?.default !== "function") return false;
      unpatches.push(vendetta.patcher.after("default", owner, hook));
      return true;
    } catch {
      return false;
    }
  }

  exports.default = {
    onLoad() {
      if (unpatches.length) return;
      const formatter = attach("modules/activity_status/getActivityStatusText.tsx", "getActivityStatusText", patchFormatter);
      const react = vendetta.metro.common.React;
      // You Bar renders its active presence through PresenceActivityStatus.
      const status = typeof react?.cloneElement === "function" && attach(
        "modules/activity_status/native/PresenceActivityStatus.tsx",
        "PresenceActivityStatus",
        ([props], result) => {
          const label = getSpotifyLabel(props?.activity);
          if (!label || props?.hideText) return;
          const rendered = replaceArtist(result, label, react);
          if (rendered === result) return;
          report("status");
          return rendered;
        },
      );
      console.log("[ShowSongName] v2 attached", "formatter=" + formatter, "status=" + status);
    },

    onUnload() {
      for (const undo of unpatches.splice(0)) undo();
      reported = false;
    },
  };

  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
