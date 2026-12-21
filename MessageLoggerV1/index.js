(function (vendetta) {
    "use strict";
    // Adapted from redstonekasi’s Message Logger. See LICENSE.
    const { metro, patcher, plugin } = vendetta;
    const { FluxDispatcher, React, ReactNative: RN } = metro.common;
    const h = React.createElement;
    const unpatches = [];
    const cachedMentions = Symbol("MessageLogger.cachedMentions");
    let active = false;
    let channelMessages;
    const views = new Map();
    const pending = new Map();
    const dismissChannels = new Map();
    const dismissed = new Set();
    const dismissAction = "shiggy_message_logger_dismiss";
    let createDismissFooter;

    function findMessage(channelId, messageId) {
        return channelMessages.get(channelId)?.get(messageId);
    }

    function cleanupDeletion(message, channelId) {
        return FluxDispatcher.dispatch({
            type: "MESSAGE_DELETE", id: message.id, channelId, __vml_cleanup: true,
        });
    }

    async function dismissRetainedMessage(channelId, id) {
        if (!active || !channelId || !id) return;
        const record = findMessage(channelId, id);
        if (!record?.__vml_deleted) return;
        pending.delete(id);
        dismissed.add(id);
        if (dismissed.size > 512) dismissed.delete(dismissed.values().next().value);
        try {
            await cleanupDeletion(record, channelId);
        } catch {
            dismissed.delete(id);
            RN.Alert?.alert("Couldn’t dismiss message", "Try again from the message.");
        }
    }

    function replaceFooterAction(node, channelId, id, replaced) {
        if (Array.isArray(node)) return node.map(part => replaceFooterAction(part, channelId, id, replaced));
        if (!node || typeof node !== "object") return node;
        if (node.action === "bindDismissMessage") {
            replaced.found = true;
            return { action: dismissAction, channelId, messageId: id };
        }
        return Object.fromEntries(Object.entries(node).map(([key, part]) =>
            [key, replaceFooterAction(part, channelId, id, replaced)]));
    }

    function retainedMessageFooter(channelId, id) {
        try {
            // Use Discord's localized footer formatter on an isolated display-only object.
            // This leaves the real message flags and existing Discord footers unchanged.
            const footer = createDismissFooter?.({ id, channel_id: channelId, hasFlag: () => true });
            if (!footer?.content) return;
            const replaced = { found: false };
            const content = replaceFooterAction(footer.content, channelId, id, replaced);
            if (!replaced.found) return;
            if (globalThis.__PYON_LOADER__?.shiggyLocalDismissFooter === true) {
                return { ...footer, content, helpButtonAccessibilityLabel: "shiggy_logger_no_help_icon" };
            }
            return { ...footer, content };
        } catch {
            return undefined;
        }
    }

    function bindDismissHandler(tree, channelId, accountId, users, depth = 0) {
        if (depth > 20) return tree;
        if (Array.isArray(tree)) {
            const next = tree.map(child => bindDismissHandler(child, channelId, accountId, users, depth + 1));
            return next.some((child, i) => child !== tree[i]) ? next : tree;
        }
        if (!React.isValidElement(tree)) return tree;
        const props = tree.props;
        if (typeof props.onTapLink === "function") {
            const original = props.onTapLink;
            dismissChannels.set(channelId, accountId);
            if (dismissChannels.size > 12) dismissChannels.delete(dismissChannels.keys().next().value);
            return React.cloneElement(tree, {
                onTapLink(event, ...args) {
                    const data = event?.nativeEvent?.data ?? event?.data;
                    if (data?.action !== dismissAction) return original.call(this, event, ...args);
                    if (data.channelId === channelId && users.getCurrentUser()?.id === accountId) {
                        void dismissRetainedMessage(channelId, data.messageId);
                    }
                },
            });
        }
        const children = bindDismissHandler(props.children, channelId, accountId, users, depth + 1);
        return children === props.children ? tree : React.cloneElement(tree, {}, children);
    }

    function patchDismissAction(users) {
        const footer = globalThis.bunny?.metro?.findByFilePath?.(
            "modules/messages/native/renderer/row_data/EphemeralIndication.tsx", false,
        ) ?? metro.findByProps("createEphemeralIndication");
        const format = footer?.createEphemeralIndication ?? footer?.default;
        if (typeof format !== "function") return;
        createDismissFooter = format.bind(footer);

        const owner = globalThis.bunny?.metro?.findByFilePath?.(
            "modules/messages/native/MessagesRenderer.tsx", false,
        ) ?? metro.findByName("MessagesRenderer", false);
        const component = owner?.default ?? owner?.MessagesRenderer;
        const target = typeof component?.type === "function" ? component : owner;
        const key = target === component ? "type" : typeof owner?.default === "function" ? "default" : "MessagesRenderer";
        if (typeof target?.[key] !== "function") return;

        unpatches.push(patcher.after(key, target, ([props], tree) => {
            const channelId = props?.channelId ?? props?.channel?.id;
            const accountId = users.getCurrentUser()?.id;
            if (!channelId || !accountId) return;
            return bindDismissHandler(tree, channelId, accountId, users);
        }));
    }

    function pendingRow(record) {
        const item = pending.get(record?.id);
        return item && item.channelId === (record.channel_id ?? record.channelId);
    }

    function requestRow(channelId, id) {
        if (!channelId || !id || pending.get(id)?.channelId === channelId) return;
        const item = { channelId };
        pending.set(id, item);
        // Keep the marker through asynchronous row generation, but never retain a message.
        setTimeout(() => {
            if (pending.get(id) === item) pending.delete(id);
        }, 1500);
        setTimeout(() => {
            if (!active || pending.get(id) !== item) return;
            const view = views.get(channelId);
            if (!view?.chatRef.current) return;
            if (!findMessage(channelId, id)?.__vml_deleted) return;
            try {
                view.updateRows({ updateMessageIds: new Set([id]) });
            } catch {
                console.warn("[PersonalMessageLogger] Open chat refresh failed");
            }
        }, 0);
    }

    function patchOpenChatUpdates() {
        const owner = globalThis.bunny?.metro?.findByFilePath?.(
            "modules/messages/native/hooks/useRowManager.tsx", false,
        ) ?? metro.findByName("useRowManager", false);
        const key = ["default", "useRowManager"].find(k => typeof owner?.[k] === "function");
        if (!key) return;
        unpatches.push(patcher.after(key, owner, ([props], manager) => {
            const channelId = props?.channelId ?? props?.channel?.id;
            if (!channelId || !props.chatRef) return;
            for (const [id, view] of views) {
                if (id !== channelId && view.chatRef === props.chatRef) views.delete(id);
            }
            const previous = views.get(channelId);
            if (!props.isMessagesReady || typeof manager?.updateRows !== "function") {
                if (previous?.chatRef === props.chatRef) views.delete(channelId);
                return;
            }
            views.delete(channelId);
            views.set(channelId, { chatRef: props.chatRef, updateRows: manager.updateRows });
            if (views.size > 3) views.delete(views.keys().next().value);
        }));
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
            if (!message || options.forceRender || (!message.__vml_deleted && !pendingRow(message))) return;
            const previous = this._messages?._map?.[message.id];
            if ((!pendingRow(message) && (!previous || previous.__vml_deleted)) || options.updateMessageIds?.has(message.id)) return;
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

        function ignoreAuthor(message) {
            if (plugin.storage.ignoreOwn === false) return false;
            const current = users.getCurrentUser()?.id;
            const author = message?.author?.id ?? message?.authorId ?? message?.author_id;
            return !current || !author || String(current) === String(author);
        }

        try {
            // Runs after all before-hooks, including a second logger's delete rewrite.
            unpatches.push(patcher.instead("dispatch", FluxDispatcher, function (args, original) {
                const [event, ...rest] = args;
                if (event?.type !== "MESSAGE_UPDATE" || !event.message?.__vml_deleted)
                    return original.apply(this, args);
                const message = event.message;
                const channelId = message.channel_id ?? message.channelId;
                const id = message.id;
                if (id && channelId && (dismissed.has(id) || ignoreAuthor(findMessage(channelId, id) ?? message))) {
                    return original.call(this, { type: "MESSAGE_DELETE", channelId, id, __vml_cleanup: true }, ...rest);
                }
                // Another before-hook may already have converted the deletion.
                if (id && channelId && !(cachedMentions in message)) {
                    const { mentions, ...fields } = message;
                    args = [{ ...event, message: { ...fields, [cachedMentions]: mentions } }, ...rest];
                }
                const result = original.apply(this, args);
                if (id && channelId) requestRow(channelId, id);
                return result;
            }));
            unpatches.push(patcher.before("dispatch", FluxDispatcher, ([event]) => {
                if (event?.type !== "MESSAGE_DELETE" || event.__vml_cleanup || dismissed.has(event.id)) return;
                const message = findMessage(event.channelId, event.id);
                const authorId = message?.author?.id;
                if (!authorId || authorId === "1" || message.state === "SEND_FAILED") return;
                if (ignoreAuthor(message)) return;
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

                // Cached mentions are IDs, but UserStore reads dispatched mentions as user objects.
                const { mentions, ...update } = message.toJS();
                return [{ type: "MESSAGE_UPDATE", message: {
                    ...update, __vml_deleted: true, [cachedMentions]: mentions,
                } }];
            }));
            unpatches.push(patcher.after("generate", RowManager.prototype, ([data], row) => {
                if (data?.rowType !== 1 || !row?.message) return;
                const record = data.message;
                const targeted = pendingRow(record);
                if ((!record?.__vml_deleted && !targeted) || ignoreAuthor(record)) return;
                if (targeted) {
                    pending.delete(record.id);
                }
                row.message.edited = "deleted";
                const channelId = record?.channel_id ?? record?.channelId;
                if (record?.__vml_deleted && dismissChannels.has(channelId)
                    && dismissChannels.get(channelId) === users.getCurrentUser()?.id
                    && !row.message.ephemeralIndication) {
                    const footer = retainedMessageFooter(channelId, record.id);
                    if (footer) row.message.ephemeralIndication = footer;
                }
                row.backgroundHighlight ??= {};
                row.backgroundHighlight.backgroundColor = RN.processColor("#da373c22");
                row.backgroundHighlight.gutterColor = RN.processColor("#da373cff");
            }));
            unpatches.push(patcher.instead("updateMessageRecord", records, function (args, original) {
                const [oldRecord, newRecord] = args;
                if (!newRecord?.__vml_deleted) return original.apply(this, args);
                const mentions = newRecord[cachedMentions] ?? newRecord.mentions ?? oldRecord?.mentions;
                return records.createMessageRecord({ ...newRecord, [cachedMentions]: mentions }, oldRecord?.reactions);
            }));
            unpatches.push(patcher.before("createMessageRecord", records, ([message, ...rest]) => {
                const saved = message?.[cachedMentions];
                if (!message?.__vml_deleted || !Array.isArray(saved)) return;
                // Restore the mentions only for the local builder, which extracts each user's ID.
                const mentions = saved
                    .map(mention => typeof mention === "string" ? { id: mention } : mention)
                    .filter(mention => typeof mention?.id === "string" && mention.id.length > 0);
                const { [cachedMentions]: _, ...fields } = message;
                return [{ ...fields, mentions }, ...rest];
            }));
            unpatches.push(patcher.after("createMessageRecord", records, ([message], record) => {
                if (!record || !message?.__vml_deleted) return;
                record.__vml_deleted = true;
                if (!ignoreAuthor(record)) requestRow(record.channel_id ?? record.channelId, record.id);
            }));
            unpatches.push(patcher.after("default", recordClass, ([props], record) => {
                if (!record || !props?.__vml_deleted) return;
                record.__vml_deleted = true;
                if (!ignoreAuthor(record)) requestRow(record.channel_id ?? record.channelId, record.id);
            }));
            patchLiveRows();
            patchOpenChatUpdates();
            try {
                patchDismissAction(users);
            } catch {
                console.warn("[PersonalMessageLogger] Inline Dismiss button unavailable");
            }
            active = true;
        } catch (error) {
            while (unpatches.length) unpatches.pop()();
            console.warn("[PersonalMessageLogger] Could not enable logger", error);
        }
    }

    function onUnload() {
        active = false;
        views.clear();
        pending.clear();
        dismissed.clear();
        dismissChannels.clear();
        createDismissFooter = undefined;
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
