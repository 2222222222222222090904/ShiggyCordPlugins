(function(exports, vendetta) {
  "use strict";

  const metro = vendetta.metro;
  const common = vendetta.metro.common;
  const dispatcher = common.FluxDispatcher;
  const SpotifyStore = metro.findByStoreName?.("SpotifyStore");
  const SpotifyProtocolStore = metro.findByStoreName?.("SpotifyProtocolStore");
  const subscriptions = [];
  let unpatchDispatch = null;
  let unpatchSubscription = null;
  let unpatchSubscriptionContext = null;
  let unpatchSpotifyPut = null;
  let subscriptionDepth = 0;
  let requestSequence = 0;
  let latestRequest = null;
  let observedSocket = null;
  let observedHandler = null;
  let unpatchEventHandler = null;
  let nativePlayerEvents = 0;
  let nativePlayerErrors = 0;
  let playerDispatches = 0;
  let latestShape = null;
  const incoming = { messages: 0, device: 0, player: 0, playerWithState: 0 };
  let timer = null;
  let previousSnapshot = "";

  const eventNames = [
    "SPOTIFY_PLAYER_STATE",
    "SPOTIFY_PLAYER_STATE_UPDATE",
    "SPOTIFY_PROTOCOL_CONNECTED",
    "SPOTIFY_PROTOCOL_DISCONNECTED",
    "SPOTIFY_PROTOCOL_REGISTERED",
    "SPOTIFY_SOCKET_STATE_CHANGED",
    "SPOTIFY_DEVICE_UPDATE",
    "SPOTIFY_PROFILE_UPDATE"
  ];

  function methodNames(store) {
    if (!store) return [];
    return [...new Set([
      ...Object.keys(store),
      ...Object.getOwnPropertyNames(Object.getPrototypeOf(store) || {})
    ])].filter(key => typeof store[key] === "function");
  }

  function safeKeys(value) {
    if (!value || (typeof value !== "object" && typeof value !== "function")) return [];
    return [...new Set([
      ...Object.keys(value),
      ...Object.getOwnPropertyNames(Object.getPrototypeOf(value) || {})
    ])].filter(key => !/(token|auth|cookie|header|secret|credential)/i.test(key));
  }

  function reportModuleInventory() {
    try {
      const matches = metro.findAll?.(value => {
        if (!value || (typeof value !== "object" && typeof value !== "function")) return false;
        return Object.keys(value).some(key => /spotify/i.test(key));
      }) ?? [];
      console.log("[SpotifyDiag] module inventory", matches.slice(0, 40).map(safeKeys));
    } catch (error) {
      console.warn("[SpotifyDiag] module inventory failed", String(error));
    }
  }

  function reportApiShape() {
    try {
      const apiModule = metro.findByProps?.("SpotifyAPI", "subscribePlayerStateNotifications");
      const api = apiModule?.SpotifyAPI;
      const subscribe = apiModule?.subscribePlayerStateNotifications;
      console.log("[SpotifyDiag] api shape", {
        module: safeKeys(apiModule),
        api: safeKeys(api),
        apiType: typeof api,
        subscribeType: typeof subscribe,
        subscribeArity: typeof subscribe === "function" ? subscribe.length : null,
        apiSubscribeArity: typeof api?.subscribePlayerStateNotifications === "function"
          ? api.subscribePlayerStateNotifications.length
          : null
      });
      if (typeof subscribe === "function" && vendetta.patcher?.after) {
        unpatchSubscription = vendetta.patcher.after(
          "subscribePlayerStateNotifications", apiModule, (_, result) => {
            console.log("[SpotifyDiag] native subscription called");
            const report = (outcome, value) => {
              const status = value?.status;
              console.log("[SpotifyDiag] native subscription", outcome,
                Number.isInteger(status) && status >= 100 && status <= 599 ? status : null);
            };
            void Promise.resolve(result)
              .then(value => report("resolved", value), error => report("rejected", error))
              .catch(() => {});
          });
        console.log("[SpotifyDiag] native subscription trace enabled");
      }
      if (typeof subscribe === "function" && typeof api?.put === "function" &&
          vendetta.patcher?.instead && vendetta.patcher?.after) {
        unpatchSpotifyPut = vendetta.patcher.after("put", api, (_, result) => {
          if (subscriptionDepth === 0) return;
          const sequence = ++requestSequence;
          saveRequestOutcome(sequence, "pending", null);
          void Promise.resolve(result).then(
            value => saveRequestOutcome(sequence, "resolved", value?.status),
            error => saveRequestOutcome(sequence, "rejected", error?.status ?? error?.response?.status)
          ).catch(() => {});
        });
        unpatchSubscriptionContext = vendetta.patcher.instead(
          "subscribePlayerStateNotifications", apiModule, (args, original) => {
            subscriptionDepth++;
            try { return original(...args); }
            finally { subscriptionDepth--; }
          });
        console.log("[SpotifyDiag] HTTP trace enabled");
      }
    } catch (error) {
      console.warn("[SpotifyDiag] api shape failed", String(error));
    }
  }

  function saveRequestOutcome(sequence, outcome, status) {
    if (sequence !== requestSequence) return;
    latestRequest = {
      outcome,
      status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : null
    };
    reportRequest();
  }

  function reportRequest() {
    if (latestRequest) {
      console.log(`[SpotifyDiag] subscription HTTP ${latestRequest.outcome} ${latestRequest.status ?? "unknown"}`);
    }
  }

  function observeSocketMessage(message) {
    incoming.messages++;
    if (typeof message?.data !== "string") return;
    let frame;
    try { frame = JSON.parse(message.data); }
    catch { return; }
    if (!Array.isArray(frame?.payloads)) return;
    for (const payload of frame.payloads) {
      if (!Array.isArray(payload?.events)) continue;
      for (const entry of payload.events) {
        if (entry?.type === "DEVICE_STATE_CHANGED") incoming.device++;
        if (entry?.type !== "PLAYER_STATE_CHANGED") continue;
        incoming.player++;
        const state = entry.event?.state;
        if (state != null) {
          incoming.playerWithState++;
          latestShape = `object=${typeof state === "object"} item=${state.item != null} track=${state.item?.type === "track"} albumImages=${Array.isArray(state.item?.album?.images)} playing=${typeof state.is_playing === "boolean"} device=${state.device != null}`;
        }
        reportSocket();
      }
    }
  }

  function attachSocket(socket) {
    if (socket !== observedHandler) {
      unpatchEventHandler?.();
      unpatchEventHandler = null;
      observedHandler = socket;
      if (typeof socket?.handleEvent === "function" && vendetta.patcher?.instead) {
        try {
          unpatchEventHandler = vendetta.patcher.instead("handleEvent", socket, (args, original) => {
            if (args?.[0]?.type !== "PLAYER_STATE_CHANGED") return original(...args);
            nativePlayerEvents++;
            try { return original(...args); }
            catch (error) {
              nativePlayerErrors++;
              throw error;
            }
          });
        } catch { console.warn("[SpotifyDiag] native event observer unavailable"); }
      }
    }
    const candidate = socket?.socket ?? null;
    if (candidate === observedSocket) return;
    observedSocket?.removeEventListener("message", observeSocketMessage);
    observedSocket = null;
    if (typeof candidate?.addEventListener !== "function" ||
        typeof candidate?.removeEventListener !== "function") return;
    candidate.addEventListener("message", observeSocketMessage);
    observedSocket = candidate;
    console.log("[SpotifyDiag] socket observer attached");
  }

  function reportSocket() {
    if (!observedSocket) return;
    console.log(`[SpotifyDiag] socket counts messages=${incoming.messages} device=${incoming.device} player=${incoming.player} playerWithState=${incoming.playerWithState}`);
    console.log(`[SpotifyDiag] native event counts hooked=${Boolean(unpatchEventHandler)} player=${nativePlayerEvents} errors=${nativePlayerErrors} dispatched=${playerDispatches}`);
    if (latestShape) console.log(`[SpotifyDiag] state shape ${latestShape}`);
  }

  function readSnapshot() {
    let active = null;
    let player = null;
    let registered = null;
    let activity = null;
    let sharing = null;

    try { active = SpotifyStore?.getActiveSocketAndDevice?.() ?? null; }
    catch (error) { console.warn("[SpotifyDiag] active read failed", String(error)); }
    try { registered = SpotifyProtocolStore?.isProtocolRegistered?.() ?? null; }
    catch (error) { console.warn("[SpotifyDiag] protocol read failed", String(error)); }

    const socket = active?.socket ?? active?.spotifySocket ?? active?.[0] ?? null;
    const accountId = socket?.accountId;
    try {
      if (typeof accountId === "string" && accountId.length > 0) {
        player = SpotifyStore?.getPlayerState?.(accountId) ?? null;
      }
    } catch { console.warn("[SpotifyDiag] player read failed"); }
    try { activity = SpotifyStore?.getActivity?.() ?? null; }
    catch { console.warn("[SpotifyDiag] activity read failed"); }
    try { sharing = SpotifyStore?.shouldShowActivity?.() ?? null; }
    catch { console.warn("[SpotifyDiag] sharing read failed"); }
    try { attachSocket(socket); }
    catch { console.warn("[SpotifyDiag] socket observer unavailable"); }
    const device = active?.device ?? active?.spotifyDevice ?? active?.[1] ?? null;
    const track = player?.track ?? player?.item ?? null;

    return {
      protocolRegistered: registered === null ? null : Boolean(registered),
      hasActiveSocket: Boolean(socket),
      socketConnected: socket?.connected === true,
      hasConnectionId: typeof socket?.connectionId === "string" && socket.connectionId.length > 0,
      privateSession: typeof device?.is_private_session === "boolean" ? device.is_private_session : null,
      hasActiveDevice: Boolean(device),
      hasPlayerState: typeof accountId === "string" && accountId.length > 0 ? Boolean(player) : null,
      hasActivity: Boolean(activity),
      shouldShowActivity: typeof sharing === "boolean" ? sharing : null,
      isPlaying: player?.isPlaying ?? player?.is_playing ?? player?.playing ?? null,
      trackId: track?.id ?? player?.trackId ?? player?.track_id ?? null,
      positionMs: player?.position ?? player?.positionMs ?? player?.position_ms ?? null,
      durationMs: track?.duration ?? track?.durationMs ?? track?.duration_ms ?? null
    };
  }

  function reportSnapshot(reason) {
    const snapshot = readSnapshot();
    const encoded = JSON.stringify(snapshot);
    if (encoded === previousSnapshot && reason === "poll") return;
    previousSnapshot = encoded;
    console.log("[SpotifyDiag] snapshot", reason, snapshot);
  }

  function subscribeEvent(type) {
    if (!dispatcher?.subscribe) return;
    const handler = payload => {
      // Deliberately log only the event type and safe state derived from stores.
      console.log("[SpotifyDiag] event", type);
      setTimeout(() => reportSnapshot(type), 0);
    };
    dispatcher.subscribe(type, handler);
    subscriptions.push(() => dispatcher.unsubscribe(type, handler));
  }

  const plugin = {
    onLoad() {
      console.log("[SpotifyDiag] loaded", {
        spotifyStore: Boolean(SpotifyStore),
        protocolStore: Boolean(SpotifyProtocolStore),
        spotifyMethods: methodNames(SpotifyStore),
        protocolMethods: methodNames(SpotifyProtocolStore)
      });
      try {
        const active = SpotifyStore?.getActiveSocketAndDevice?.() ?? null;
        const socket = active?.socket ?? active?.spotifySocket ?? active?.[0] ?? null;
        const device = active?.device ?? active?.spotifyDevice ?? active?.[1] ?? null;
        console.log("[SpotifyDiag] active shape", {
          active: safeKeys(active),
          socket: safeKeys(socket),
          device: safeKeys(device)
        });
      } catch (error) {
        console.warn("[SpotifyDiag] active shape failed", String(error));
      }
      reportModuleInventory();
      reportApiShape();
      eventNames.forEach(subscribeEvent);
      if (dispatcher?.dispatch && vendetta.patcher?.before) {
        unpatchDispatch = vendetta.patcher.before("dispatch", dispatcher, args => {
          const type = args?.[0]?.type;
          if (type === "SPOTIFY_PLAYER_STATE") playerDispatches++;
          if (typeof type !== "string" || !type.toUpperCase().includes("SPOTIFY")) return;
          console.log("[SpotifyDiag] dispatch", type, safeKeys(args?.[0]));
          setTimeout(() => reportSnapshot(`dispatch:${type}`), 0);
        });
        console.log("[SpotifyDiag] dispatch trace enabled");
      }
      reportSnapshot("load");
      let polls = 0;
      timer = setInterval(() => {
        reportSnapshot("poll");
        if (++polls % 10 === 0) {
          reportRequest();
          reportSocket();
          const state = readSnapshot();
          console.log(`[SpotifyDiag] presence inputs player=${state.hasPlayerState} activity=${state.hasActivity} sharing=${state.shouldShowActivity}`);
        }
      }, 1000);
    },
    onUnload() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      try { unpatchDispatch?.(); }
      catch (error) { console.warn("[SpotifyDiag] dispatch unpatch failed", String(error)); }
      unpatchDispatch = null;
      try { unpatchSubscription?.(); }
      catch { console.warn("[SpotifyDiag] subscription unpatch failed"); }
      unpatchSubscription = null;
      try { unpatchSubscriptionContext?.(); }
      catch { console.warn("[SpotifyDiag] subscription context unpatch failed"); }
      try { unpatchSpotifyPut?.(); }
      catch { console.warn("[SpotifyDiag] HTTP trace unpatch failed"); }
      unpatchSubscriptionContext = null;
      unpatchSpotifyPut = null;
      requestSequence++;
      latestRequest = null;
      try { attachSocket(null); }
      catch { console.warn("[SpotifyDiag] socket observer cleanup failed"); }
      for (const key of Object.keys(incoming)) incoming[key] = 0;
      nativePlayerEvents = 0;
      nativePlayerErrors = 0;
      playerDispatches = 0;
      latestShape = null;
      while (subscriptions.length) {
        try { subscriptions.pop()(); }
        catch (error) { console.warn("[SpotifyDiag] unsubscribe failed", String(error)); }
      }
      console.log("[SpotifyDiag] unloaded");
    }
  };

  exports.default = plugin;
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
