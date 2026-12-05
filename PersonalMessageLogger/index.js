(function (vendetta) {
    "use strict";
    // Adapted from redstonekasi’s Message Logger. See LICENSE.
    const { metro, patcher, plugin } = vendetta;
    const { FluxDispatcher, React, ReactNative: RN } = metro.common;
    const h = React.createElement;
    const unpatches = [];
    let active = false;
    let channelMessages;

    function findMessage(channelId, messageId) {
        return channelMessages.get(channelId)?.get(messageId);
    }

    function cleanupDeletion(message, channelId) {
        FluxDispatcher.dispatch({
            type: "MESSAGE_DELETE", id: message.id, channelId, __vml_cleanup: true,
        });
    }

    function patchLiveRows() {
        const module = globalThis.bunny?.metro?.findByFilePath?.(
            "modules/messages/native/renderer/ChatManager.tsx", false,
        );
        const prototype = [module?.default, module?.ChatManager, metro.findByName("ChatManager")]
            .map(candidate => candidate?.prototype)
            .find(candidate => typeof candidate?.determineChangeType === "function");
        if (!prototype) {
            console.warn("[PersonalMessageLogger] Live deletion row refresh is unavailable");
            return;
        }

        // The stock comparison ignores fields that are local to this plugin.
        unpatches.push(patcher.before("determineChangeType", prototype, function (args) {
            const [options] = args;
            const message = options?.message;
            if (!message?.__vml_deleted || options.forceRender) return;
            const previous = this._messages?._map?.[message.id];
            if (!previous || previous.__vml_deleted || options.updateMessageIds?.has(message.id)) return;
            const updateMessageIds = new Set(options.updateMessageIds);
            updateMessageIds.add(message.id);
            return [{ ...options, updateMessageIds }, ...args.slice(1)];
        }));
    }

    function onLoad() {
        if (active) return;
        channelMessages = metro.findByProps("_channelMessages");
        const records = metro.findByProps("updateMessageRecord", "createMessageRecord");
        const recordClass = metro.findByName("MessageRecord", false);
        const RowManager = metro.findByName("RowManager");
        const users = metro.findByStoreName("UserStore");
        if (typeof channelMessages?.get !== "function" ||
            typeof records?.updateMessageRecord !== "function" ||
            typeof recordClass?.default !== "function" ||
            typeof RowManager?.prototype?.generate !== "function" ||
            typeof users?.getCurrentUser !== "function" ||
            typeof FluxDispatcher?.dispatch !== "function") {
            console.warn("[PersonalMessageLogger] Required Discord message modules unavailable");
            return;
        }

        try {
            unpatches.push(patcher.before("dispatch", FluxDispatcher, ([event]) => {
                if (event?.type !== "MESSAGE_DELETE" || event.__vml_cleanup) return;
                const message = findMessage(event.channelId, event.id);
                const authorId = message?.author?.id;
                if (!authorId || authorId === "1" || message.state === "SEND_FAILED") return;
                if (plugin.storage.ignoreOwn !== false) {
                    const currentId = users.getCurrentUser()?.id;
                    if (!currentId || authorId === currentId) return;
                }
                if (typeof message.toJS !== "function") return;

                if (plugin.storage.nopk) {
                    fetch("https://api.pluralkit.me/v2/messages/" + encodeURIComponent(message.id))
                        .then(response => response.ok ? response.json() : null)
                        .then(data => {
                            if (active && data?.original === message.id && !data.member?.keep_proxy
                                && findMessage(event.channelId, event.id)?.__vml_deleted) {
                                cleanupDeletion(message, event.channelId);
                            }
                        })
                        .catch(() => {});
                }

                return [{ type: "MESSAGE_UPDATE", message: { ...message.toJS(), __vml_deleted: true } }];
            }));
            unpatches.push(patcher.after("generate", RowManager.prototype, ([data], row) => {
                if (data?.rowType !== 1 || !data.message?.__vml_deleted || !row?.message) return;
                row.message.edited = "deleted";
                row.backgroundHighlight ??= {};
                row.backgroundHighlight.backgroundColor = RN.processColor("#da373c22");
                row.backgroundHighlight.gutterColor = RN.processColor("#da373cff");
            }));
            unpatches.push(patcher.instead("updateMessageRecord", records, function (args, original) {
                const [oldRecord, newRecord] = args;
                return newRecord?.__vml_deleted
                    ? records.createMessageRecord(newRecord, oldRecord?.reactions)
                    : original.apply(this, args);
            }));
            unpatches.push(patcher.after("createMessageRecord", records, ([message], record) => {
                if (record && message?.__vml_deleted) record.__vml_deleted = true;
            }));
            unpatches.push(patcher.after("default", recordClass, ([props], record) => {
                if (record && props?.__vml_deleted) record.__vml_deleted = true;
            }));
            patchLiveRows();
            active = true;
        } catch (error) {
            while (unpatches.length) unpatches.pop()();
            console.warn("[PersonalMessageLogger] Could not enable logger", error);
        }
    }

    function onUnload() {
        active = false;
        while (unpatches.length) unpatches.pop()();
        for (const [channelId, channel] of Object.entries(channelMessages?._channelMessages ?? {})) {
            for (const message of [...(channel?._array ?? [])]) {
                if (message.__vml_deleted) cleanupDeletion(message, channelId);
            }
        }
        channelMessages = undefined;
    }

    function settings() {
        const storage = vendetta.storage.useProxy(plugin.storage);
        const color = RN.useColorScheme() === "light" ? "#17171b" : "#f2f3f5";
        function toggle(label, value, onValueChange) {
            return h(RN.View, {
                style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16 },
            }, h(RN.Text, { style: { color, fontSize: 16, flex: 1 } }, label),
            h(RN.Switch, { accessibilityLabel: label, value, onValueChange }));
        }
        return h(RN.ScrollView, null,
            toggle("Ignore my own messages", storage.ignoreOwn !== false, value => { storage.ignoreOwn = value; }),
            toggle("Ignore PluralKit messages", storage.nopk === true, value => { storage.nopk = value; }));
    }

    return { onLoad, onUnload, settings };
})(vendetta);
