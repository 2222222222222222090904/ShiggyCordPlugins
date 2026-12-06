(function (vendetta) {
    "use strict";
    const { metro, patcher, plugin } = vendetta;
    const { React, ReactNative: RN } = metro.common;
    const removers = [];
    const manual = new Map();
    const recent = new Map();
    let dispatcher;

    function stores() {
        return {
            users: metro.findByStoreName("UserStore"),
            guilds: metro.findByStoreName("GuildStore"),
            relationships: metro.findByStoreName("RelationshipStore"),
            availability: metro.findByStoreName("GuildAvailabilityStore"),
        };
    }

    function note(kind, id, name) {
        const me = stores().users?.getCurrentUser?.()?.id;
        if (!me || !id) return;
        const key = me + ":" + kind + ":" + id;
        const now = Date.now();
        if (now - (recent.get(key) ?? 0) < 10000) return;
        recent.set(key, now);
        const message = kind === "friend"
            ? "You’re no longer friends with " + (name || "a Discord user") + "."
            : "You’re no longer in " + (name ? "the server " + name : "a Discord server") + ".";
        const entries = plugin.storage[me] || [];
        plugin.storage[me] = [{ time: now, message }, ...entries].slice(0, 50);
        RN.ToastAndroid?.show(message, RN.ToastAndroid.LONG);
    }

    function consume(kind, id) {
        const byAction = kind + ":" + id;
        const time = manual.get(byAction);
        manual.delete(byAction);
        return time !== undefined && Date.now() - time < 20000;
    }

    function rememberActions(kind, action, keys) {
        const owner = metro.findByProps(...keys);
        if (typeof owner?.[action] !== "function") return;
        removers.push(patcher.before(action, owner, args => {
            const id = typeof args[0] === "string" ? args[0] : args[0]?.id;
            if (id) manual.set(kind + ":" + id, Date.now());
        }));
    }

    function friendRemoved(event) {
        const { users, relationships } = stores();
        const row = event.relationship || event;
        const id = row.id ?? row.userId ?? row.user_id;
        if (!id || consume("friend", id)) return;
        const type = row.type ?? relationships?.getRelationshipType?.(id);
        if (type !== 1) return;
        const user = users?.getUser?.(id);
        note("friend", id, user?.globalName || user?.username);
    }

    function serverRemoved(event) {
        const guild = event.guild || event;
        const id = guild.id ?? event.guildId ?? event.guild_id;
        if (!id || consume("server", id) || guild.unavailable || event.unavailable) return;
        const { guilds, availability } = stores();
        if (availability?.isUnavailable?.(id)) return;
        const cached = guilds?.getGuild?.(id);
        note("server", id, guild.name || cached?.name);
    }

    function onLoad() {
        if (dispatcher) return;
        const flux = metro.findByProps("subscribe", "unsubscribe", "dispatch");
        if (!flux) return;
        rememberActions("friend", "removeRelationship", ["addRelationship", "removeRelationship"]);
        rememberActions("server", "leaveGuild", ["leaveGuild"]);
        flux.subscribe("RELATIONSHIP_REMOVE", friendRemoved);
        flux.subscribe("GUILD_DELETE", serverRemoved);
        dispatcher = flux;
    }

    function onUnload() {
        dispatcher?.unsubscribe("RELATIONSHIP_REMOVE", friendRemoved);
        dispatcher?.unsubscribe("GUILD_DELETE", serverRemoved);
        dispatcher = undefined;
        while (removers.length) removers.pop()();
        manual.clear();
        recent.clear();
    }

    function settings() {
        const me = stores().users?.getCurrentUser?.()?.id;
        const entries = me ? plugin.storage[me] || [] : [];
        const color = RN.useColorScheme?.() === "light" ? "#171717" : "#f0f0f0";
        return React.createElement(RN.ScrollView, { contentContainerStyle: { padding: 16, gap: 12 } },
            React.createElement(RN.Text, { style: { color, fontSize: 17, fontWeight: "600" } }, "Recent relationship changes"),
            entries.length
                ? entries.map((entry, index) => React.createElement(RN.View, { key: entry.time + ":" + index, style: { gap: 4 } },
                    React.createElement(RN.Text, { style: { color } }, entry.message),
                    React.createElement(RN.Text, { style: { color, opacity: 0.65 } }, new Date(entry.time).toLocaleString())))
                : React.createElement(RN.Text, { style: { color } }, "No changes recorded."));
    }

    return { onLoad, onUnload, settings };
})(vendetta);
