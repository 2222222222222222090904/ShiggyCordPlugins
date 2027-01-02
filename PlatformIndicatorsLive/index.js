(function (v) {
    "use strict";
    /*
     * SPDX-License-Identifier: GPL-3.0-or-later
     * Device SVG paths adapted from Vencord/Equicord Platform Indicators.
     * Copyright (c) 2022 Vendicated and contributors.
     */
    const { metro, patcher, plugin } = v;
    const { React: R, ReactNative: RN } = metro.common;
    const h = R.createElement;
    const settings = plugin.storage;
    const icons = {desktop:["ic_monitor_24px","💻"], mobile:["ic_mobile_device","📱"],
        web:["ic_globe_24px","🌐"], embedded:["ic_gamepad","🎮"], vr:["ic_vr_headset_24px","🥽"]};
    const deviceGlyphs = {
        desktop: { path: "M4 2.5c-1.103 0-2 .897-2 2v11c0 1.104.897 2 2 2h7v2H7v2h10v-2h-4v-2h7c1.103 0 2-.896 2-2v-11c0-1.103-.897-2-2-2H4Zm16 2v9H4v-9h16Z", viewBox: "0 0 24 24", size: 15 },
        mobile: { path: "M 187 0 L 813 0 C 916.277 0 1000 83.723 1000 187 L 1000 1313 C 1000 1416.277 916.277 1500 813 1500 L 187 1500 C 83.723 1500 0 1416.277 0 1313 L 0 187 C 0 83.723 83.723 0 187 0 Z M 125 1000 L 875 1000 L 875 250 L 125 250 Z M 500 1125 C 430.964 1125 375 1180.964 375 1250 C 375 1319.036 430.964 1375 500 1375 C 569.036 1375 625 1319.036 625 1250 C 625 1180.964 569.036 1125 500 1125 Z", viewBox: "0 0 1000 1500", size: 13 },
        web: { path: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93Zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39Z", viewBox: "0 0 24 24", size: 15 },
        embedded: { path: "M3.06 20.4q-1.53 0-2.37-1.065T.06 16.74l1.26-9q.27-1.8 1.605-2.97T6.06 3.6h11.88q1.8 0 3.135 1.17t1.605 2.97l1.26 9q.21 1.53-.63 2.595T20.94 20.4q-.63 0-1.17-.225T18.78 19.5l-2.7-2.7H7.92l-2.7 2.7q-.45.45-.99.675t-1.17.225Zm14.94-7.2q.51 0 .855-.345T19.2 12q0-.51-.345-.855T18 10.8q-.51 0-.855.345T16.8 12q0 .51.345 .855T18 13.2Zm-2.4-3.6q.51 0 .855-.345T16.8 8.4q0-.51-.345-.855T15.6 7.2q-.51 0-.855.345T14.4 8.4q0 .51.345 .855T15.6 9.6ZM6.9 13.2h1.8v-2.1h2.1v-1.8h-2.1v-2.1h-1.8v2.1h-2.1v1.8h2.1v2.1Z", viewBox: "0 0 24 24", size: 15 },
        vr: { path: "M8.46 8.64a1 1 0 0 1 1 1c0 .44-.3.8-.72.92l-.11.07c-.08.06-.2.19-.2.41a.99.99 0 0 1-.98.86h-.06a1 1 0 0 1-.94-1.05l.02-.32c.05-1.06.92-1.9 1.99-1.9ZM15.55 5a5.5 5.5 0 0 1 5.15 3.67h.3a2 2 0 0 1 2 2v3.18a2 2 0 0 1-2 1.99h-.2A4.54 4.54 0 0 1 16.55 19a4.45 4.45 0 0 1-3.6-1.83 1.2 1.2 0 0 0-1.9 0 4.44 4.44 0 0 1-3.9 1.82 4.54 4.54 0 0 1-3.94-3.15H3a2 2 0 0 1-2-2v-3.18c0-1.1.9-1.99 2-1.99h.3A5.5 5.5 0 0 1 8.46 5h7.09Zm-7.1 2C6.6 7 5.06 8.5 4.97 10.41l-.02.66v3.18c0 1.43 1.05 2.66 2.34 2.74.85.06 1.63-.32 2.14-1.01a3.2 3.2 0 0 1 2.57-1.3c1 0 1.97.48 2.57 1.3.5.69 1.3 1.08 2.14 1.01 1.3-.08 2.34-1.31 2.34-2.74l-.02-3.84a3.54 3.54 0 0 0-3.49-3.43H8.45Z", viewBox: "0 4 24 16", size: 15 },
    };
    const colors = {online:"#23a55a",idle:"#f0b232",dnd:"#f23f43",offline:"#80848e"};
    const labels = {dm:"Direct messages", header:"DM header", member:"Member lists", profile:"Profile name", avatar:"Phone shape on avatar status"};
    const sources = {};
    const undo = [];
    const seen = new Set();
    let enabled=false;
    let svg;
    const tag = "pi-live";
    const report = name => {
        if (!seen.has(name)) { seen.add(name); console.log("[PILive5] " + name); }
    };
    const presence = metro.findByStoreName("PresenceStore");
    const sessions = metro.findByStoreName("SessionsStore");
    const users = metro.findByStoreName("UserStore");
    const voice = metro.findByStoreName("VoiceStateStore");
    const selected = metro.findByStoreName("SelectedChannelStore");
    const voicePlatforms = metro.findByProps("VoicePlatforms","ParticipantTypes")?.VoicePlatforms;
    const flux = metro.findByProps("useStateFromStores");
    const stores = [presence,sessions,users,voice,selected].filter(store=>typeof store?.addChangeListener==="function");
    function platformStatuses(data, includeOffline = false) {
        return Object.keys(icons).flatMap(client => {
            const status = data?.[client];
            if (status === "offline" && !includeOffline) return [];
            if (!Object.prototype.hasOwnProperty.call(colors, status)) return [];
            return [client + ":" + status];
        }).join(",");
    }

    function offlineCallBadge(id) {
        if (presence?.getStatus?.(id) !== "offline" || !voicePlatforms) return "";
        const channel = selected?.getVoiceChannelId?.();
        // isInChannel without a target validates the current client session.
        if (!channel || voice?.isInChannel?.(channel) !== true) return "";
        if (voice.getVoiceStateForChannel?.(channel, id)?.channelId !== channel) return "";
        const platform = voice.getVoicePlatformForChannel?.(channel, id);
        if (platform == null) return "";
        if (platform === voicePlatforms.MOBILE) return "mobile:offline";
        if (platform === voicePlatforms.DESKTOP) return "desktop:offline";
        return "";
    }

    function statuses(id) {
        if (!id) return "";
        if (id === users?.getCurrentUser?.()?.id) {
            const current = {};
            for (const item of Object.values(sessions?.getSessions?.() ?? {})) {
                const client = item?.clientInfo?.client;
                if (!Object.prototype.hasOwnProperty.call(icons, client)) continue;
                const status = item.status === "online" || item.status === "idle" || item.status === "dnd"
                    ? item.status
                    : "offline";
                // A quiet duplicate should not hide an active session for the same device type.
                if (status !== "offline" || !current[client]) current[client] = status;
            }
            const own = platformStatuses(current, true);
            if (own) return own;
        }
        const data = presence?.getClientStatus?.(id) ?? presence?.getState?.()?.clientStatuses?.[id];
        return platformStatuses(data) || offlineCallBadge(id);
    }
    function Platforms({id, surface}) {
        v.storage.useProxy(settings);
        const value = flux.useStateFromStores(stores, ()=>statuses(id), [id]);
        if (!enabled || !value || settings[surface] === false) return null;
        if (surface==="profile" && value==="mobile:online") return null;
        report(surface+" visible");
        const items = value.split(",").map(entry=>{
            const [key,status] = entry.split(":");
            if (svg) {
                const {path,viewBox,size} = deviceGlyphs[key];
                report("equicord icons drawn");
                return h(svg.Svg,{key,width:size,height:size,viewBox,accessible:true,accessibilityLabel:key+" "+status},
                    h(svg.Path,{d:path,fill:colors[status]}));
            }
            const source = sources[key];
            return source ? h(RN.Image,{key,source,accessibilityLabel:key+" "+status,
                style:{width:15,height:15,tintColor:colors[status]}})
                : h(RN.Text,{key,style:{fontSize:12}},icons[key][1]);
        });
        return h(RN.View,{pointerEvents:"none",style:{flexDirection:"row",alignItems:"center",marginLeft:4,gap:2}},...items);
    }
    const indicator = (id,surface)=>h(Platforms,{key:tag,id,surface});
    const row = (child,id,surface)=>h(RN.View,{style:{flexDirection:"row",alignItems:"center",flexShrink:1}},
        typeof child==="string"?h(RN.Text,{numberOfLines:1,style:{color:RN.Appearance?.getColorScheme?.() === "light"?"#202225":"#f2f3f5"}},child):child,indicator(id,surface));
    function recipient(channel) {
        if (channel?.recipients?.length!==1 || channel.isMultiUserDM?.()) return;
        const value = channel.recipients[0];
        return typeof value==="string"?value:value?.id;
    }
    function insert(node,match,id,surface,depth=0) {
        if (depth>12 || !R.isValidElement(node)) return node;
        const children=node.props?.children;
        if (!children) return node;
        const list=Array.isArray(children)?children:[children];
        if (list.some(child=>child?.key===tag)) return node;
        const index=list.findIndex(match);
        if (index>=0) {
            const copy=list.slice();
            if(surface==="profile") copy[index]=row(copy[index],id,surface);
            else copy.splice(index+1,0,indicator(id,surface));
            return R.cloneElement(node,{},...copy);
        }
        for (let i=0;i<list.length;i++) {
            const next=insert(list[i],match,id,surface,depth+1);
            if (next===list[i]) continue;
            const copy=list.slice();copy[i]=next;
            return R.cloneElement(node,{},...(Array.isArray(children)?copy:[next]));
        }
        return node;
    }
    const inlineWrappers = new WeakMap();
    function wrapInline(element, decorate) {
        const type = element.type;
        const isMemo = type?.$$typeof === Symbol.for("react.memo");
        const render = isMemo ? type.type : type;
        if (typeof render !== "function") return element;
        let wrapped = inlineWrappers.get(type);
        if (!wrapped) {
            function InlinePlatformBadge(props) {
                const original = render(props);
                try {
                    return decorate(props, original);
                } catch {
                    report("inline badge unavailable");
                    return original;
                }
            }
            wrapped = isMemo ? R.memo(InlinePlatformBadge, type.compare ?? undefined) : InlinePlatformBadge;
            inlineWrappers.set(type, wrapped);
        }
        const props = element.key == null ? element.props : {...element.props, key:element.key};
        return h(wrapped, props);
    }

    function hook(obj,key,kind,fn) {
        if (typeof obj?.[key]!=="function") return false;
        try {
            undo.push(patcher.after(key,obj,([p,options],result)=>{
                if (!result) return;
                try {
                    const out=fn(p,result,options);
                    if (out && out!==result) report(kind+" inserted");
                    return out;
                } catch {report(kind+" incompatible");}
            }));
            report(kind+" hooked");
            return true;
        } catch {return false;}
    }
    function component(path,name,kind,fn) {
        const mod=globalThis.bunny?.metro?.findByFilePath?.(path,false);
        const targets=new Set();
        function add(obj,key){
            if (!obj || targets.has(obj)) return;
            if (hook(obj,key,kind,fn)) targets.add(obj);
        }
        for (const key of ["default",name]) {
            const obj=mod?.[key];
            if (typeof obj?.type==="function") add(obj,"type");
            else if (typeof obj==="function") add(mod,key);
        }
        if(name!=="UserRow" || !targets.size) for(const obj of metro.findByTypeNameAll?.(name)??[]) add(obj,"type");
        if (!targets.size) add(metro.findByName?.(name,false),"default");
        if (!targets.size) report(kind+" unavailable");
    }
    function isActiveStatus(status) {
        return status === "online" || status === "idle" || status === "dnd";
    }

    function isOfflineStatus(status) {
        return status === "offline" || status === "invisible";
    }

    function addAvatarPhoneHooks(jsx) {
        const wrappedAvatars = new WeakMap();
        const byPath = globalThis.bunny?.metro?.findByFilePath;
        const avatarModule = byPath?.("design/void/Avatar/native/Avatar.tsx", false);
        const stockAvatar = avatarModule?.default ?? avatarModule?.Avatar;
        const statusModule = byPath?.("design/void/Status/native/Status.tsx", false);

        function replaceFirst(node, update) {
            if (!R.isValidElement(node)) return node;
            const replacement = update(node);
            if (replacement !== node) return replacement;
            const children = node.props?.children;
            if (Array.isArray(children)) {
                for (let i = 0; i < children.length; i++) {
                    const child = replaceFirst(children[i], update);
                    if (child === children[i]) continue;
                    const next = children.slice();
                    next[i] = child;
                    return R.cloneElement(node, {}, ...next);
                }
            } else if (children != null) {
                const child = replaceFirst(children, update);
                if (child !== children) return R.cloneElement(node, {}, child);
            }
            return node;
        }

        function decorateStatusImage(props, output) {
            const {platform,tintColor} = props.shiggyAvatarStatus;
            return replaceFirst(output, image => {
                if (image.props?.resizeMode !== "stretch" || image.props.source == null) return image;
                if (platform === "desktop") {
                    if (!svg) return image;
                    const {path,viewBox} = deviceGlyphs.desktop;
                    return h(RN.View,{pointerEvents:"none",style:image.props.style},
                        h(svg.Svg,{width:"100%",height:"100%",viewBox,accessible:true,accessibilityLabel:"desktop, offline"},
                            h(svg.Path,{d:path,fill:tintColor})));
                }
                report("avatar phone tint applied");
                return R.cloneElement(image, {tintColor, style:[image.props.style,{tintColor}]});
            });
        }

        function decorateAvatarStatus(output, platform, tintColor) {
            return replaceFirst(output, status => {
                const type = status.type;
                const render = type?.$$typeof === Symbol.for("react.memo") ? type.type : type;
                if (!status.props || (platform === "mobile" && !status.props.isMobileOnline) ||
                    (type !== statusModule?.default && type !== statusModule?.StatusWithTyping &&
                        render?.name !== "Status" && render?.name !== "StatusWithTyping")) return status;
                const styled = R.cloneElement(status, {shiggyAvatarStatus:{platform,tintColor}});
                return wrapInline(styled, decorateStatusImage);
            });
        }

        function wrapAvatar(render, element) {
            const props = element.props;
            if ((stockAvatar && element.type !== stockAvatar && render !== stockAvatar && render !== stockAvatar.type) ||
                !props?.user?.id || (!isActiveStatus(props.status) && !isOfflineStatus(props.status)) || props.streaming || props.isVROnline) return element;

            const original = element.type;
            let wrapped = wrappedAvatars.get(original);
            if (!wrapped) {
                wrapped = R.forwardRef(function PhonePresenceAvatar(props, ref) {
                    v.storage.useProxy(settings);
                    const id = props.user?.id;
                    const mobileStatus = flux.useStateFromStores(stores, () => statuses(id).split(",")
                        .find(entry => entry.startsWith("mobile:"))?.slice(7), [id]);
                    const accountStatus = flux.useStateFromStores(stores, () => presence?.getStatus?.(id), [id]);
                    const callBadge = flux.useStateFromStores(stores, () =>
                        id && id !== users?.getCurrentUser?.()?.id ? offlineCallBadge(id) : "", [id]);
                    const canDecorate = enabled && settings.avatar !== false && !props.streaming && !props.isVROnline;
                    const offlineDevice = canDecorate && isOfflineStatus(props.status) ? callBadge.split(":")[0] : "";
                    const usePhone = canDecorate && ((isActiveStatus(mobileStatus) && isActiveStatus(props.status)) ||
                        offlineDevice === "mobile");
                    const nextProps = ref == null ? {...props} : {...props,ref};
                    if (usePhone) {
                        nextProps.isMobileOnline = true;
                        report("avatar phone shape");
                    }
                    const output = render(nextProps);
                    if (offlineDevice === "desktop" || offlineDevice === "mobile") {
                        return decorateAvatarStatus(output, offlineDevice, colors.offline);
                    }
                    if (!usePhone) return output;
                    const status = [accountStatus, props.status, mobileStatus].find(value => value === "idle" || value === "dnd");
                    return status ? decorateAvatarStatus(output, "mobile", status === "idle" ? "#faa61a" : "#f04747") : output;
                });
                wrappedAvatars.set(original, wrapped);
            }
            return h(wrapped,{...props,key:element.key,
                ref:props.ref ?? Object.getOwnPropertyDescriptor(element,"ref")?.value});
        }

        jsx.onJsxCreate("Avatar",wrapAvatar);
        undo.push(() => jsx.deleteJsxCreate("Avatar",wrapAvatar));
    }


    function onLoad() {
        if (undo.length) return;
        if (!stores.includes(presence) || !flux?.useStateFromStores) return report("presence unavailable");
        enabled=true;
        try { svg=metro.findByProps("Svg","Path","Circle","Rect"); } catch { svg=undefined; }
        for (const [key,[asset]] of Object.entries(icons)) {
            try {sources[key]=v.ui.assets.getAssetIDByName(asset);} catch {}
        }
        const tabs="modules/main_tabs_v2/native/";
        const dmName = "MessagesItemChannelContent";
        const dmPath = tabs+"tabs/messages/items/channel/MessagesItemChannelContent.tsx";
        function addDmNameBadge(props, output) {
            if (!enabled) return output;
            const channel = props?.channel;
            if (channel?.isDM?.() === false || channel?.isMultiUserDM?.()) return output;
            const id = recipient(channel) ?? channel?.getRecipientId?.();
            if (typeof id !== "string" || !id) return output;
            // Match the DM username in the name-and-badge row, ahead of message previews.
            const next = insert(output, child => !!child?.props?.ellipsizeMode, id, "dm");
            report(next === output ? "dm name missing" : "dm name inserted");
            return next;
        }
        const jsx = globalThis.bunny?.api?.react?.jsx;
        if (typeof jsx?.onJsxCreate === "function" && typeof jsx.deleteJsxCreate === "function") {
            const wrapDmItem = (_render, element) => {
                if (element.props?.channel?.isDM?.() !== true || !R.isValidElement(element)) return element;
                return wrapInline(element, addDmNameBadge);
            };
            if (typeof R.forwardRef === "function") {
                try { addAvatarPhoneHooks(jsx); }
                catch { report("avatar phone shape unavailable"); }
            }
            jsx.onJsxCreate(dmName, wrapDmItem);
            undo.push(() => jsx.deleteJsxCreate(dmName, wrapDmItem));
            report("dm name hooked");
        } else {
            component(dmPath,dmName,"dm",addDmNameBadge);
        }
        component(tabs+"shared_components/user_list/UserRow.tsx","UserRow","member",(p,out)=>{
            const id=p?.user?.id;
            const label=out.props?.label;
            if(!id || !label || !R.isValidElement(out) || label?.props?.children?.some?.(c=>c?.key===tag))return;
            return R.cloneElement(out,{label:row(label,id,"member")});
        });
        const guildRow=metro.findByProps("GuildMemberRow")?.GuildMemberRow;
        if(guildRow)hook(guildRow,"type","guild",(p,out)=>{
            const id=p?.user?.id;
            if(!id)return;
            return insert(out,c=>c?.props?.user?.id===id && (c.props.size || c.props.nick),id,"member");
        });
        component("modules/user_profile/native/UserProfilePrimaryInfo.tsx","UserProfilePrimaryInfo","profile",(p,out)=>{
            const id=p?.user?.id;
            if (!id) return;
            return insert(out,c=>c?.props?.user?.id===id && c.props.name!=null,id,"profile");
        });
        function addHeaderBadge(props, output) {
            if (!enabled || !props?.userId || props.guildId) return output;
            return insert(output, child => child?.props?.userId === props.userId, props.userId, "header");
        }
        const title=metro.findByProps("renderChannelTitle","renderTitleWrapper");
        if(!hook(title,"renderChannelTitle","header",(_name,out,options)=>{
            if (!R.isValidElement(out)) return;
            const props = out.props;
            if (!options?.userId || options.guildId || props?.userId !== options.userId || props.guildId) return;
            return wrapInline(out, addHeaderBadge);
        }))report("header unavailable");
    }
    function Settings(){
        v.storage.useProxy(settings);
        const color=RN.useColorScheme()==="light"?"#202225":"#f2f3f5";
        return h(RN.ScrollView,null,...Object.entries(labels).map(([key,label])=>
            h(RN.View,{key,style:{padding:16,flexDirection:"row",alignItems:"center"}},
                h(RN.Text,{style:{color,fontSize:16,flex:1}},label),
                h(RN.Switch,{value:settings[key]!==false,onValueChange:value=>{settings[key]=value;}}))));
    }
    function onUnload() {
        enabled=false;
        while (undo.length) {
            try { undo.pop()(); } catch { report("hook cleanup unavailable"); }
        }
        seen.clear();
    }
    return {onLoad,onUnload,settings:Settings};
})(vendetta);
