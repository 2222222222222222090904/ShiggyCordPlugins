(function (v) {
    "use strict";
    const { metro, patcher, plugin } = v;
    const { React: R, ReactNative: RN } = metro.common;
    const h = R.createElement;
    const settings = plugin.storage;
    const icons = {desktop:["ic_monitor_24px","💻"], mobile:["ic_mobile_device","📱"],
        web:["ic_globe_24px","🌐"], embedded:["ic_gamepad","🎮"], vr:["ic_vr_headset_24px","🥽"]};
    const colors = {online:"#23a55a",idle:"#f0b232",dnd:"#f23f43"};
    const labels = {dm:"Direct messages", header:"DM header", member:"Member lists", profile:"Profile name", chat:"Message timestamps"};
    const sources = {};
    const undo = [];
    const seen = new Set();
    let enabled=false;
    const tag = "pi-live";
    const report = name => {
        if (!seen.has(name)) { seen.add(name); console.log("[PILive2] " + name); }
    };
    const presence = metro.findByStoreName("PresenceStore");
    const sessions = metro.findByStoreName("SessionsStore");
    const users = metro.findByStoreName("UserStore");
    const flux = metro.findByProps("useStateFromStores");
    const stores = [presence,sessions,users].filter(store=>typeof store?.addChangeListener==="function");
    function statuses(id) {
        if (!id) return "";
        let data = presence?.getClientStatus?.(id) ?? presence?.getState?.()?.clientStatuses?.[id];
        if (id === users?.getCurrentUser?.()?.id) {
            const current = {};
            for (const item of Object.values(sessions?.getSessions?.() ?? {})) {
                const client = item?.clientInfo?.client;
                if (icons[client] && colors[item.status]) current[client] = item.status;
            }
            if (Object.keys(current).length) data = current;
        }
        return Object.keys(icons).filter(key=>colors[data?.[key]]).map(key=>key+":"+data[key]).join(",");
    }
    function Platforms({id, surface}) {
        v.storage.useProxy(settings);
        const value = flux.useStateFromStores(stores, ()=>statuses(id), [id]);
        if (!enabled || !value || settings[surface] === false) return null;
        if (surface==="profile" && value==="mobile:online") return null;
        report(surface+" visible");
        const items = value.split(",").map(entry=>{
            const [key,status] = entry.split(":");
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
    function hook(obj,key,kind,fn) {
        if (typeof obj?.[key]!=="function") return false;
        try {
            undo.push(patcher.after(key,obj,([p],result)=>{
                if (!result) return;
                try {
                    const out=fn(p,result);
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
    function onLoad() {
        if (undo.length) return;
        if (!stores.includes(presence) || !flux?.useStateFromStores) return report("presence unavailable");
        enabled=true;
        for (const [key,[asset]] of Object.entries(icons)) {
            try {sources[key]=v.ui.assets.getAssetIDByName(asset);} catch {}
        }
        const tabs="modules/main_tabs_v2/native/";
        const jsx = globalThis.bunny?.api?.react?.jsx;
        if (typeof jsx?.onJsxCreate === "function" && typeof jsx.deleteJsxCreate === "function") {
            const wrapPreview = (type, element) => {
                // A shared JSX hook can already have wrapped the preview in an emoji provider.
                let preview = element;
                for (let depth = 0; depth < 3 && R.isValidElement(preview); depth++) {
                    if (preview.type === type || preview.type?.type === type) break;
                    preview = preview.props?.children;
                }
                const channel = preview?.props?.channel;
                if (channel?.isDM?.() !== true) return element;
                const id = recipient(channel) ?? channel.getRecipientId?.();
                if (typeof id !== "string" || !id) return element;
                report("dm inserted");
                return h(RN.View, {key: element.key, style:{flexDirection:"row", alignItems:"center", minWidth:0}},
                    h(RN.View, {style:{flex:1, minWidth:0}}, element),
                    indicator(id, "dm"));
            };
            jsx.onJsxCreate("ChannelRowPreview", wrapPreview);
            undo.push(() => jsx.deleteJsxCreate("ChannelRowPreview", wrapPreview));
            report("dm preview hooked");
        } else {
            component(tabs+"tabs/messages/items/channel/MessagesItemChannelContent.tsx","MessagesItemChannelContent","dm",(p,out)=>{
                const id=recipient(p?.channel);
                if (!id) return;
                const next=insert(out,c=>!!c?.props?.ellipsizeMode,id,"dm");
                if(next===out)report("dm unchanged");
                return next;
            });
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
        const title=metro.findByProps("renderChannelTitle","renderTitleWrapper");
        if(!hook(title,"renderChannelTitle","header",(props,out)=>{
            if (!props?.userId || props.guildId || !R.isValidElement(out)) return;
            return row(out,props.userId,"header");
        }))report("header unavailable");
        const content=globalThis.bunny?.metro?.findByFilePath?.("modules/messages/native/renderer/createMessageContent.tsx",false);
        if(!hook(content,typeof content?.default==="function"?"default":"createMessageContent","chat",(p,out)=>{
            if(settings.chat===false || p?.isFirst===false || p?.isInlineReplyPreview || typeof out.timestamp!=="string" || !out.timestamp)return;
            const value=statuses(p?.message?.author?.id);
            if(!value)return;
            const keys=value.split(",").map(x=>x.split(":")[0]);
            const suffix=keys.map(k=>icons[k][1]).join("");
            if(out.timestamp.endsWith(suffix))return;
            return {...out,timestamp:out.timestamp+" "+suffix,timestampAccessibilityLabel:(out.timestampAccessibilityLabel||out.timestamp)+", "+keys.join(", ")};
        }))report("chat unavailable");
    }
    function Settings(){
        v.storage.useProxy(settings);
        const color=RN.useColorScheme()==="light"?"#202225":"#f2f3f5";
        return h(RN.ScrollView,null,...Object.entries(labels).map(([key,label])=>
            h(RN.View,{key,style:{padding:16,flexDirection:"row",alignItems:"center"}},
                h(RN.Text,{style:{color,fontSize:16,flex:1}},label),
                h(RN.Switch,{value:settings[key]!==false,onValueChange:value=>{settings[key]=value;}}))));
    }
    return {onLoad,onUnload(){enabled=false;while(undo.length)undo.pop()();seen.clear();},settings:Settings};
})(vendetta);
