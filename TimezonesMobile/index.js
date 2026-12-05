(function (vendetta) {
    "use strict";

    const { metro, patcher, plugin, ui, utils } = vendetta;
    const { React, ReactNative: RN } = metro.common;
    const h = React.createElement;
    const overflowPath = "modules/user_profile/native/UserProfileOverflowMenu.tsx";
    const bannerPath = "modules/user_profile/native/UserProfileBanner.tsx";
    const messagePath = "modules/messages/native/renderer/createMessageContent.tsx";
    // IANA identifiers for Android runtimes without Intl.supportedValuesOf.
    const fallbackZones = (
        "Africa/Abidjan Africa/Accra Africa/Addis_Ababa Africa/Algiers Africa/Asmera Africa/Bamako Africa/Bangui " +
        "Africa/Banjul Africa/Bissau Africa/Blantyre Africa/Brazzaville Africa/Bujumbura Africa/Cairo Africa/Casablanca " +
        "Africa/Ceuta Africa/Conakry Africa/Dakar Africa/Dar_es_Salaam Africa/Djibouti Africa/Douala Africa/El_Aaiun " +
        "Africa/Freetown Africa/Gaborone Africa/Harare Africa/Johannesburg Africa/Juba Africa/Kampala Africa/Khartoum " +
        "Africa/Kigali Africa/Kinshasa Africa/Lagos Africa/Libreville Africa/Lome Africa/Luanda Africa/Lubumbashi " +
        "Africa/Lusaka Africa/Malabo Africa/Maputo Africa/Maseru Africa/Mbabane Africa/Mogadishu Africa/Monrovia " +
        "Africa/Nairobi Africa/Ndjamena Africa/Niamey Africa/Nouakchott Africa/Ouagadougou Africa/Porto-Novo " +
        "Africa/Sao_Tome Africa/Tripoli Africa/Tunis Africa/Windhoek America/Adak America/Anchorage America/Anguilla " +
        "America/Antigua America/Araguaina America/Argentina/La_Rioja America/Argentina/Rio_Gallegos " +
        "America/Argentina/Salta America/Argentina/San_Juan America/Argentina/San_Luis America/Argentina/Tucuman " +
        "America/Argentina/Ushuaia America/Aruba America/Asuncion America/Bahia America/Bahia_Banderas America/Barbados " +
        "America/Belem America/Belize America/Blanc-Sablon America/Boa_Vista America/Bogota America/Boise " +
        "America/Buenos_Aires America/Cambridge_Bay America/Campo_Grande America/Cancun America/Caracas America/Catamarca " +
        "America/Cayenne America/Cayman America/Chicago America/Chihuahua America/Ciudad_Juarez America/Coral_Harbour " +
        "America/Cordoba America/Costa_Rica America/Coyhaique America/Creston America/Cuiaba America/Curacao " +
        "America/Danmarkshavn America/Dawson America/Dawson_Creek America/Denver America/Detroit America/Dominica " +
        "America/Edmonton America/Eirunepe America/El_Salvador America/Fort_Nelson America/Fortaleza America/Glace_Bay " +
        "America/Godthab America/Goose_Bay America/Grand_Turk America/Grenada America/Guadeloupe America/Guatemala " +
        "America/Guayaquil America/Guyana America/Halifax America/Havana America/Hermosillo America/Indiana/Knox " +
        "America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Tell_City America/Indiana/Vevay " +
        "America/Indiana/Vincennes America/Indiana/Winamac America/Indianapolis America/Inuvik America/Iqaluit " +
        "America/Jamaica America/Jujuy America/Juneau America/Kentucky/Monticello America/Kralendijk America/La_Paz " +
        "America/Lima America/Los_Angeles America/Louisville America/Lower_Princes America/Maceio America/Managua " +
        "America/Manaus America/Marigot America/Martinique America/Matamoros America/Mazatlan America/Mendoza " +
        "America/Menominee America/Merida America/Metlakatla America/Mexico_City America/Miquelon America/Moncton " +
        "America/Monterrey America/Montevideo America/Montserrat America/Nassau America/New_York America/Nome " +
        "America/Noronha America/North_Dakota/Beulah America/North_Dakota/Center America/North_Dakota/New_Salem " +
        "America/Nuuk America/Ojinaga America/Panama America/Paramaribo America/Phoenix America/Port-au-Prince " +
        "America/Port_of_Spain America/Porto_Velho America/Puerto_Rico America/Punta_Arenas America/Rankin_Inlet " +
        "America/Recife America/Regina America/Resolute America/Rio_Branco America/Santarem America/Santiago " +
        "America/Santo_Domingo America/Sao_Paulo America/Scoresbysund America/Sitka America/St_Barthelemy " +
        "America/St_Johns America/St_Kitts America/St_Lucia America/St_Thomas America/St_Vincent America/Swift_Current " +
        "America/Tegucigalpa America/Thule America/Tijuana America/Toronto America/Tortola America/Vancouver " +
        "America/Whitehorse America/Winnipeg America/Yakutat Antarctica/Casey Antarctica/Davis Antarctica/DumontDUrville " +
        "Antarctica/Macquarie Antarctica/Mawson Antarctica/McMurdo Antarctica/Palmer Antarctica/Rothera Antarctica/Syowa " +
        "Antarctica/Troll Antarctica/Vostok Arctic/Longyearbyen Asia/Aden Asia/Almaty Asia/Amman Asia/Anadyr Asia/Aqtau " +
        "Asia/Aqtobe Asia/Ashgabat Asia/Atyrau Asia/Baghdad Asia/Bahrain Asia/Baku Asia/Bangkok Asia/Barnaul Asia/Beirut " +
        "Asia/Bishkek Asia/Brunei Asia/Calcutta Asia/Chita Asia/Colombo Asia/Damascus Asia/Dhaka Asia/Dili Asia/Dubai " +
        "Asia/Dushanbe Asia/Famagusta Asia/Gaza Asia/Hebron Asia/Hong_Kong Asia/Hovd Asia/Irkutsk Asia/Jakarta " +
        "Asia/Jayapura Asia/Jerusalem Asia/Kabul Asia/Kamchatka Asia/Karachi Asia/Kathmandu Asia/Katmandu Asia/Khandyga " +
        "Asia/Kolkata Asia/Krasnoyarsk Asia/Kuala_Lumpur Asia/Kuching Asia/Kuwait Asia/Macau Asia/Magadan Asia/Makassar " +
        "Asia/Manila Asia/Muscat Asia/Nicosia Asia/Novokuznetsk Asia/Novosibirsk Asia/Omsk Asia/Oral Asia/Phnom_Penh " +
        "Asia/Pontianak Asia/Pyongyang Asia/Qatar Asia/Qostanay Asia/Qyzylorda Asia/Rangoon Asia/Riyadh Asia/Saigon " +
        "Asia/Sakhalin Asia/Samarkand Asia/Seoul Asia/Shanghai Asia/Singapore Asia/Srednekolymsk Asia/Taipei " +
        "Asia/Tashkent Asia/Tbilisi Asia/Tehran Asia/Thimphu Asia/Tokyo Asia/Tomsk Asia/Ulaanbaatar Asia/Urumqi " +
        "Asia/Ust-Nera Asia/Vientiane Asia/Vladivostok Asia/Yakutsk Asia/Yekaterinburg Asia/Yerevan Atlantic/Azores " +
        "Atlantic/Bermuda Atlantic/Canary Atlantic/Cape_Verde Atlantic/Faeroe Atlantic/Madeira Atlantic/Reykjavik " +
        "Atlantic/South_Georgia Atlantic/St_Helena Atlantic/Stanley Australia/Adelaide Australia/Brisbane " +
        "Australia/Broken_Hill Australia/Darwin Australia/Eucla Australia/Hobart Australia/Lindeman Australia/Lord_Howe " +
        "Australia/Melbourne Australia/Perth Australia/Sydney Europe/Amsterdam Europe/Andorra Europe/Astrakhan " +
        "Europe/Athens Europe/Belgrade Europe/Berlin Europe/Bratislava Europe/Brussels Europe/Bucharest Europe/Budapest " +
        "Europe/Busingen Europe/Chisinau Europe/Copenhagen Europe/Dublin Europe/Gibraltar Europe/Guernsey Europe/Helsinki " +
        "Europe/Isle_of_Man Europe/Istanbul Europe/Jersey Europe/Kaliningrad Europe/Kiev Europe/Kirov Europe/Kyiv " +
        "Europe/Lisbon Europe/Ljubljana Europe/London Europe/Luxembourg Europe/Madrid Europe/Malta Europe/Mariehamn " +
        "Europe/Minsk Europe/Monaco Europe/Moscow Europe/Oslo Europe/Paris Europe/Podgorica Europe/Prague Europe/Riga " +
        "Europe/Rome Europe/Samara Europe/San_Marino Europe/Sarajevo Europe/Saratov Europe/Simferopol Europe/Skopje " +
        "Europe/Sofia Europe/Stockholm Europe/Tallinn Europe/Tirane Europe/Ulyanovsk Europe/Vaduz Europe/Vatican " +
        "Europe/Vienna Europe/Vilnius Europe/Volgograd Europe/Warsaw Europe/Zagreb Europe/Zurich Indian/Antananarivo " +
        "Indian/Chagos Indian/Christmas Indian/Cocos Indian/Comoro Indian/Kerguelen Indian/Mahe Indian/Maldives " +
        "Indian/Mauritius Indian/Mayotte Indian/Reunion Pacific/Apia Pacific/Auckland Pacific/Bougainville " +
        "Pacific/Chatham Pacific/Easter Pacific/Efate Pacific/Enderbury Pacific/Fakaofo Pacific/Fiji Pacific/Funafuti " +
        "Pacific/Galapagos Pacific/Gambier Pacific/Guadalcanal Pacific/Guam Pacific/Honolulu Pacific/Kiritimati " +
        "Pacific/Kosrae Pacific/Kwajalein Pacific/Majuro Pacific/Marquesas Pacific/Midway Pacific/Nauru Pacific/Niue " +
        "Pacific/Norfolk Pacific/Noumea Pacific/Pago_Pago Pacific/Palau Pacific/Pitcairn Pacific/Ponape " +
        "Pacific/Port_Moresby Pacific/Rarotonga Pacific/Saipan Pacific/Tahiti Pacific/Tarawa Pacific/Tongatapu " +
        "Pacific/Truk Pacific/Wake Pacific/Wallis UTC"
    ).split(" ");
    const unpatches = [];
    const listeners = new Set();
    const clockFormatters = new Map();
    const offsetFormatters = new Map();
    let choices;
    let alerts;
    let editorOpen = false;
    let pendingEditor;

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
        if (!choices) {
            let runtimeZones = [];
            try {
                runtimeZones = Intl.supportedValuesOf?.("timeZone") ?? [];
            } catch {
                // Older Android runtimes can format zones without enumerating them.
            }
            choices = [...new Set([...fallbackZones, ...runtimeZones])].sort();
        }
        return choices;
    }

    function formatOffset(minutes) {
        const total = Math.abs(minutes);
        const hours = String(Math.floor(total / 60)).padStart(2, "0");
        const rest = String(total % 60).padStart(2, "0");
        return "GMT" + (minutes < 0 ? "-" : "+") + hours + ":" + rest;
    }

    function readOffset(zone, timestamp, cache) {
        try {
            const formatter = cache?.get(zone) ?? new Intl.DateTimeFormat("en-GB", {
                timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
                hour: "2-digit", minute: "2-digit", hourCycle: "h23",
            });
            cache?.set(zone, formatter);
            const parts = formatter.formatToParts?.(timestamp);
            let fields = parts && Object.fromEntries(parts.map(part => [part.type, part.value]));
            if (!fields?.year) {
                // Some Hermes builds expose DateTimeFormat without formatToParts.
                const numbers = formatter.format(timestamp).match(/\d+/g);
                if (numbers?.length !== 5) return;
                const [day, month, year, hour, minute] = numbers;
                if (year.length !== 4) return;
                fields = { day, month, year, hour, minute };
            }
            const wallTime = Date.UTC(fields.year, fields.month - 1, fields.day, Number(fields.hour) % 24, fields.minute);
            const offset = (wallTime - timestamp) / 60000;
            return Number.isFinite(offset) ? offset : undefined;
        } catch {
            return undefined;
        }
    }

    function offsetQuery(text) {
        const cleaned = text.trim().replace(/^(?:utc|gmt|gst)\s*/i, "")
            .replace(/[−–—]/g, "-").replace(/\s/g, "");
        const match = /^([+-])(\d{0,2})(?::?(\d{0,2}))?$/.exec(cleaned);
        if (!match) return undefined;
        const [, sign, hours, minutes] = match;
        return offset => {
            if (offset === undefined || (sign === "-" ? offset >= 0 : offset < 0)) return false;
            if (!hours) return true;
            const total = Math.abs(offset);
            const rest = String(total % 60).padStart(2, "0");
            return Math.floor(total / 60) === Number(hours) && rest.startsWith(minutes ?? "");
        };
    }

    function clockLabel(zone, stamp) {
        if (!clockFormatters.has(zone)) clockFormatters.set(zone, getFormatter(zone));
        const formatter = clockFormatters.get(zone);
        if (!formatter) return;
        const minuteStamp = Math.floor(stamp / 60000) * 60000;
        const offset = readOffset(zone, minuteStamp, offsetFormatters);
        const shortOffset = offset === undefined ? zone : formatOffset(offset)
            .replace(/^GMT([+-])0?/, "GMT$1").replace(/:00$/, "");
        return formatter.format(stamp) + " " + shortOffset;
    }

    function notify(message) {
        ui.toasts.showToast(message);
    }

    function TimezoneEditor({ userId }) {
        const [query, setQuery] = React.useState("");
        React.useEffect(() => () => { editorOpen = false; }, []);
        const [reference] = React.useState(() => Math.floor(Date.now() / 60000) * 60000);
        const [offsets] = React.useState(() => new Map());
        const { width, height } = RN.useWindowDimensions();
        const light = RN.useColorScheme() === "light";
        const color = light ? "#17171b" : "#f2f3f5";
        const backgroundColor = light ? "#fff" : "#242429";
        const input = query.trim();
        const formatter = input.includes("/") || input.toUpperCase() === "UTC" ? getFormatter(input) : undefined;
        const normalized = input.toLowerCase().replace(/ +/g, "_");
        const requestedOffset = offsetQuery(input);
        function getOffset(zone) {
            if (!offsets.has(zone)) offsets.set(zone, readOffset(zone, reference));
            return offsets.get(zone);
        }

        const matches = React.useMemo(() => {
            const results = getChoices().filter(zone => requestedOffset === undefined
                ? zone.toLowerCase().includes(normalized)
                : requestedOffset(getOffset(zone)));
            const exact = formatter?.resolvedOptions().timeZone;
            return exact && !results.includes(exact) ? [exact, ...results] : results;
        }, [normalized, requestedOffset, reference]);

        function save(zone) {
            if (!editorOpen) return;
            try {
                if (zone) plugin.storage[userId] = zone;
                else delete plugin.storage[userId];
            } catch (error) {
                console.warn("[TimezonesMobile] Could not save timezone", error);
                notify("Could not save timezone.");
                return;
            }
            closeEditor();
            for (const listener of listeners) listener(userId);
            notify(zone ? "Timezone set to " + zone.replace(/_/g, " ") : "Timezone cleared");
        }

        function renderZone({ item: zone }) {
            const offset = getOffset(zone);
            const name = zone.replace(/_/g, " ");
            return button(offset === undefined ? name : name + " · " + formatOffset(offset), () => {
                if (getFormatter(zone)) save(zone);
                else RN.ToastAndroid?.show("This device does not recognize that timezone.", RN.ToastAndroid.SHORT);
            }, zone);
        }

        function button(label, onPress, key = label) {
            return h(RN.Pressable, {
                key, accessibilityRole: "button", accessibilityLabel: label, onPress,
                style: { height: 44, justifyContent: "center", minWidth: 0 },
            }, h(RN.Text, { numberOfLines: 1, style: { color, fontSize: 16 } }, label));
        }

        // The custom alert host already supplies Discord's dialog and keyboard-aware wrapper.
        return h(RN.View, {
            style: {
                alignSelf: "center",
                width: Math.min(380, width - 48),
                height: Math.min(392, Math.max(280, height - 112)),
                padding: 16, borderRadius: 16, backgroundColor,
            },
        },
            h(RN.Text, { accessibilityRole: "header", numberOfLines: 1, style: { color, fontSize: 20, fontWeight: "600", marginBottom: 12 } }, "Set timezone"),
            h(RN.TextInput, {
                accessibilityLabel: "City or timezone",
                value: query, onChangeText: setQuery, autoCapitalize: "none", autoCorrect: false,
                placeholder: "City or GMT offset, e.g. +09",
                placeholderTextColor: light ? "#61636a" : "#b6b8c2",
                style: { color, backgroundColor, borderColor: light ? "#b9bbc1" : "#737581", borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, height: 44 },
            }),
            h(RN.FlatList, {
                data: matches,
                renderItem: renderZone,
                keyExtractor: zone => zone,
                keyboardShouldPersistTaps: "always",
                style: { flex: 1, marginTop: 8 },
                ListEmptyComponent: h(RN.Text, { style: { color, paddingVertical: 12 } }, "No matching timezone."),
            }),
            h(RN.View, { style: { height: 44, flexDirection: "row", justifyContent: plugin.storage[userId] ? "space-between" : "flex-end" } },
                plugin.storage[userId] && button("Clear timezone", () => save(null)),
                button("Cancel", closeEditor)));
    }

    function closeEditor() {
        editorOpen = false;
        alerts.close();
        RN.Keyboard.dismiss();
    }

    function openEditor(userId) {
        if (editorOpen) return;
        if (!alerts) {
            notify("The timezone picker is unavailable on this Discord build.");
            return;
        }
        editorOpen = true;
        ui.alerts.showCustomAlert(TimezoneEditor, { userId });
    }

    function ProfileClock({ userId }) {
        const [stamp, setStamp] = React.useState(Date.now);
        const [zone, setZone] = React.useState(() => plugin.storage[userId]);
        React.useEffect(() => {
            const onChange = id => { if (id === userId) setZone(plugin.storage[userId]); };
            listeners.add(onChange);
            return () => listeners.delete(onChange);
        }, [userId]);
        React.useEffect(() => {
            if (!zone) return;
            const timer = setInterval(() => setStamp(Date.now()), 15000);
            return () => clearInterval(timer);
        }, [zone]);
        const text = zone && clockLabel(zone, stamp);
        if (!text) return null;
        return h(RN.View, {
            pointerEvents: "none",
            style: { position: "absolute", right: 12, bottom: 10, zIndex: 2, backgroundColor: "#17171be6",
                borderRadius: 13, paddingHorizontal: 9, paddingVertical: 4 },
        }, h(RN.Text, { accessibilityLabel: "Local time " + text, style: { color: "#fff", fontSize: 12, fontWeight: "600" } }, text));
    }

    function profileWithClock(props, banner) {
        const userId = props?.user?.id;
        if (typeof userId !== "string" || !React.isValidElement(banner)) return;
        return React.cloneElement(banner, {},
            banner.props.children, h(ProfileClock, { key: userId, userId }));
    }

    function messageWithClock(input, content) {
        const zone = plugin.storage[input?.message?.author?.id];
        const timestamp = input?.message?.timestamp;
        if (!zone || !timestamp || typeof content?.timestamp !== "string" || !content.timestamp) return;
        const stamp = new Date(timestamp.valueOf()).getTime();
        if (!Number.isFinite(stamp)) return;
        const localTime = clockLabel(zone, stamp);
        if (!localTime) return;
        return {
            ...content,
            timestamp: content.timestamp + " (" + localTime + ")",
            timestampAccessibilityLabel: (content.timestampAccessibilityLabel || content.timestamp) + ", local time " + localTime,
        };
    }

    function menuWithEditor(props, menu) {
        const userId = props?.user?.id;
        if (typeof userId !== "string") return;
        const contextMenu = utils.findInReactTree(menu,
            node => Array.isArray(node?.props?.items) && node.props.items.every(Array.isArray)
                && typeof node.props.children === "function");
        if (!contextMenu) return;
        const items = [[{ label: "Set timezone", action: () => {
            clearTimeout(pendingEditor);
            pendingEditor = setTimeout(() => openEditor(userId), 160);
        } }], ...contextMenu.props.items];
        function replace(node) {
            if (node === contextMenu) return React.cloneElement(node, { items });
            if (Array.isArray(node)) return node.map(replace);
            const children = node?.props?.children;
            if (!children || typeof children === "function") return node;
            const next = replace(children);
            return next === children ? node : React.cloneElement(node, { children: next });
        }
        return replace(menu);
    }

    function patchSurface(path, name, callback) {
        const owner = globalThis.bunny?.metro?.findByFilePath?.(path, false);
        const key = ["default", name].find(candidate => typeof owner?.[candidate] === "function");
        if (!key) {
            console.warn("[TimezonesMobile] " + name + " unavailable");
            return;
        }
        unpatches.push(patcher.after(key, owner, ([props], result) => callback(props, result)));
    }

    return {
        onLoad() {
            if (unpatches.length) return;
            if (!getFormatter("UTC")) {
                console.warn("[TimezonesMobile] Intl timezone formatting unavailable");
                return;
            }
            alerts = metro.findByProps("openLazy", "close");
            patchSurface(overflowPath, "UserProfileOverflowMenu", menuWithEditor);
            patchSurface(bannerPath, "UserProfileBanner", profileWithClock);
            patchSurface(messagePath, "createMessageContent", messageWithClock);
        },
        onUnload() {
            clearTimeout(pendingEditor);
            if (editorOpen) closeEditor();
            while (unpatches.length) unpatches.pop()();
            listeners.clear();
            clockFormatters.clear();
            offsetFormatters.clear();
            alerts = undefined;
        }
    };
})(vendetta);
