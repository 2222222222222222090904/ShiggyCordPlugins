(function (vendetta) {
    "use strict";

    const { metro, patcher, plugin, utils } = vendetta;
    const { React, ReactNative: RN } = metro.common;
    const h = React.createElement;
    const modulePath = "modules/user_profile/native/UserProfileOverflowMenu.tsx";
    const fallbackZones = [
        "Africa/Cairo", "Africa/Johannesburg", "America/Chicago", "America/Denver",
        "America/Los_Angeles", "America/Mexico_City", "America/New_York",
        "America/Sao_Paulo", "America/Toronto", "Asia/Dubai", "Asia/Hong_Kong",
        "Asia/Kolkata", "Asia/Seoul", "Asia/Singapore", "Asia/Tokyo",
        "Australia/Brisbane", "Australia/Melbourne", "Australia/Perth",
        "Australia/Sydney", "Europe/Berlin", "Europe/London", "Europe/Paris",
        "Pacific/Auckland", "UTC"
    ];
    let unpatch;
    let choices;

    function getFormatter(zone) {
        try {
            return new Intl.DateTimeFormat(undefined, {
                timeZone: zone, hour: "numeric", minute: "2-digit"
            });
        } catch {
            return undefined;
        }
    }

    function getChoices() {
        return choices ??= Intl.supportedValuesOf?.("timeZone") ?? fallbackZones;
    }

    function TimezoneEditor({ userId, initialZone, onClose }) {
        const [query, setQuery] = React.useState(initialZone || "");
        const light = RN.useColorScheme() === "light";
        const color = light ? "#17171b" : "#f2f3f5";
        const backgroundColor = light ? "#fff" : "#242429";
        const input = query.trim();
        const formatter = input ? getFormatter(input) : undefined;
        const normalized = input.toLowerCase().replace(/[ _]/g, "_");
        const matches = getChoices().filter(zone => zone.toLowerCase().includes(normalized)).slice(0, 25);

        function save(zone) {
            if (zone) plugin.storage[userId] = zone;
            else delete plugin.storage[userId];
            onClose();
        }

        function button(label, onPress, key = label) {
            return h(RN.Pressable, { key, accessibilityRole: "button", onPress, style: { paddingVertical: 12 } },
                h(RN.Text, { style: { color, fontSize: 16 } }, label));
        }

        return h(RN.Modal, { transparent: true, onRequestClose: onClose, animationType: "fade" },
            h(RN.KeyboardAvoidingView, {
                behavior: "height",
                style: { flex: 1, justifyContent: "center", backgroundColor: "#0009", padding: 20 }
            },
            h(RN.View, { style: { backgroundColor, borderRadius: 20, padding: 20, maxHeight: "90%" } },
                h(RN.Text, { style: { color, fontSize: 20, fontWeight: "600", marginBottom: 12 } }, "Set timezone"),
                h(RN.TextInput, {
                    accessibilityLabel: "City or timezone",
                    value: query, onChangeText: setQuery, autoCapitalize: "none", autoCorrect: false,
                    placeholder: "Search for a city or timezone",
                    placeholderTextColor: light ? "#61636a" : "#b6b8c2",
                    style: { color, borderColor: light ? "#b9bbc1" : "#737581", borderWidth: 1, borderRadius: 8, padding: 10 },
                }),
                formatter && button("Save " + formatter.resolvedOptions().timeZone + " · " + formatter.format(new Date()),
                    () => save(formatter.resolvedOptions().timeZone)),
                h(RN.ScrollView, { keyboardShouldPersistTaps: "handled", style: { flexGrow: 0, maxHeight: 260 } },
                    ...matches.map(zone => button(zone.replaceAll("_", " "), () => save(zone), zone)),
                    !matches.length && !formatter && h(RN.Text, { style: { color, paddingVertical: 12 } }, "No matching timezone.")),
                initialZone && button("Clear timezone", () => save(null)),
                button("Cancel", onClose))));
    }

    function OverflowWithTimezone({ menu, contextMenu, userId, isSelf }) {
        const [editing, setEditing] = React.useState(false);
        const [clock, setClock] = React.useState(Date.now);
        const pendingOpen = React.useRef();
        const configuredZone = plugin.storage[userId];
        const formatter = (configuredZone || isSelf) && getFormatter(configuredZone);

        React.useEffect(() => () => clearTimeout(pendingOpen.current), []);
        React.useEffect(() => {
            if (!configuredZone && !isSelf) return;
            const timer = setInterval(() => setClock(Date.now()), 1000 * 15);
            return () => clearInterval(timer);
        }, [configuredZone, isSelf]);

        function edit() {
            clearTimeout(pendingOpen.current);
            // Allow Discord's context menu to close before opening the editor.
            pendingOpen.current = setTimeout(() => setEditing(true), 200);
        }

        const items = [[{
            label: "Set timezone",
            subLabel: formatter ? "Local time · " + formatter.format(clock) : undefined,
            action: edit,
        }], ...contextMenu.props.items];

        function replace(node) {
            if (node === contextMenu) return React.cloneElement(node, { items });
            if (Array.isArray(node)) return node.map(replace);
            const children = node?.props?.children;
            if (!children || typeof children === "function") return node;
            const next = replace(children);
            return next === children ? node : React.cloneElement(node, { children: next });
        }

        return h(React.Fragment, null,
            replace(menu),
            editing && h(TimezoneEditor, { userId, initialZone: configuredZone, onClose: () => setEditing(false) }));
    }

    return {
        onLoad() {
            if (unpatch) return;
            if (!getFormatter("UTC")) {
                console.warn("[TimezonesMobile] Intl timezone formatting unavailable");
                return;
            }
            const owner = globalThis.bunny?.metro?.findByFilePath?.(modulePath, false);
            const key = ["default", "UserProfileOverflowMenu"].find(name => typeof owner?.[name] === "function");
            if (!key) {
                console.warn("[TimezonesMobile] profile overflow component unavailable");
                return;
            }
            unpatch = patcher.after(key, owner, ([props], menu) => {
                const userId = props?.user?.id;
                if (typeof userId !== "string") return;
                const contextMenu = utils.findInReactTree(menu,
                    node => Array.isArray(node?.props?.items) && node.props.items.every(Array.isArray)
                        && typeof node.props.children === "function");
                if (contextMenu) return h(OverflowWithTimezone, { menu, contextMenu, userId, isSelf: props.currentUser?.id === userId });
            });
        },
        onUnload() {
            unpatch?.();
            unpatch = undefined;
        }
    };
})(vendetta);
