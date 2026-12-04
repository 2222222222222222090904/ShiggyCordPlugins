import React from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { VdPluginManager, type VendettaPlugin } from "@core/vendetta/plugins";
import { awaitStorage, createMMKVBackend } from "@core/vendetta/storage";
import { after } from "@lib/api/patcher";
import { settings } from "@lib/api/settings";
import { registerSection } from "@ui/settings";
import { findByFilePath, findByProps } from "@metro/wrappers";
import { apexId, BackupFormatError, cloudId, decodeBackup, excludeBuiltIns, getApexBackup } from "./backup-format.mjs";
import { decompress, fromBase64 } from "./brotli.generated.mjs";
import bundled from "./bundled.generated.json";
import { migrateBuiltIn } from "./plugin-migration.mjs";

const pinned = bundled as VendettaPlugin[];
const backupOptions = { plugins: true, unproxiedPlugins: true, themes: true, fonts: true };

type CloudSync = {
  readBackup: () => Promise<string | null>;
  importBackup: (data: unknown, options: typeof backupOptions) => Promise<void>;
};

let setup: Promise<boolean> | undefined;
function prepareBuiltIns() {
  return setup ??= (async () => {
    await awaitStorage(settings, VdPluginManager.plugins);
    if (settings.safeMode?.enabled) return false;
    for (const plugin of pinned) {
      try {
        await migrateBuiltIn(plugin, {
          plugins: VdPluginManager.plugins,
          backend: createMMKVBackend,
          register: value => VdPluginManager.registerBuiltIn(value),
          disableAlias: id => VdPluginManager.retireBuiltInAlias(id),
        });
      } catch {
        console.warn("[ShiggyRestore] Kept existing plugin after migration failed");
      }
    }
    return true;
  })().catch(() => {
    setup = undefined;
    return false;
  });
}

function confirm(title: string, message: string, action: string) {
  return new Promise<boolean>(resolve => Alert.alert(title, message, [
    { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
    { text: action, onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}

function CloudBackupButton({ button }: { button: React.ReactElement<any> }) {
  const [busy, setBusy] = React.useState(false);
  const [choices, setChoices] = React.useState<Array<{ id: string; name: string }>>([]);
  const [preferred, setPreferred] = React.useState<string | null>(null);
  const running = React.useRef(false);

  const restore = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    let stage = "setup";
    try {
      if (!await prepareBuiltIns() || !VdPluginManager.isBuiltIn(cloudId) || !VdPluginManager.isBuiltIn(apexId)) throw new Error("Built-in restore unavailable");
      await VdPluginManager.startPlugin(cloudId);
      const cloud = VdPluginManager.getInstance(cloudId) as CloudSync | undefined;
      if (!cloud?.readBackup || !cloud.importBackup) throw new Error("Cloud Sync unavailable");
      stage = "read";
      const text = await cloud.readBackup();
      if (!text) return;
      stage = "decode";
      const backup = decodeBackup(text, fromBase64, decompress);
      stage = "preview";
      const accountData = getApexBackup(backup.plugins);
      const plugins = excludeBuiltIns(backup.plugins);
      const number = Object.keys(plugins).length;
      if (!await confirm(
        "Import backup?",
        "Restore this file's settings and saved accounts on this device?"
          + (number ? "\n\nThis will also install up to " + number + " plugins from the sources in the file." : ""),
        "Import",
      )) return;

      stage = "accounts";
      if (accountData?.accountOrder.length) {
        const backend = createMMKVBackend(apexId);
        const previous = await backend.get() as Record<string, any>;
        const currentAccounts = previous.accounts && typeof previous.accounts === "object" ? previous.accounts : {};
        const add = accountData.accountOrder.filter(id => !Object.prototype.hasOwnProperty.call(currentAccounts, id));
        const combined = { ...currentAccounts, ...Object.fromEntries(add.map(id => [id, accountData.accounts[id]])) };
        const previousOrder = Array.isArray(previous.accountOrder) ? previous.accountOrder : [];
        await VdPluginManager.updateBuiltInStorage(apexId, {
          ...previous,
          accounts: combined,
          accountOrder: [...new Set([...previousOrder, ...accountData.accountOrder])],
          settings: { ...previous.settings, enableUnsafeFeatures: false, enableCLI: false },
        });
        setChoices(accountData.accountOrder.map(id => ({ id, name: combined[id].username })));
        setPreferred(accountData.preferred);
      }
      stage = "settings";
      await cloud.importBackup({ ...backup, plugins }, backupOptions);
      if (!accountData?.accountOrder.length) Alert.alert("Backup imported", "Sign in to continue.");
    } catch (error) {
      const reason = error instanceof BackupFormatError ? error.code : "unexpected";
      const diagnostic = stage + "/" + reason;
      console.warn("[ShiggyRestore] Import failed " + diagnostic);
      const detail = stage === "decode" ? "The selected file was read, but its Cloud Sync data couldn’t be decoded."
        : stage === "read" ? "The selected file couldn’t be opened."
        : stage === "accounts" ? "The backup was decoded, but the saved accounts couldn’t be restored."
        : stage === "settings" ? "The backup was decoded, but some settings couldn’t be restored."
        : "The backup importer couldn’t finish.";
      Alert.alert("Couldn’t import backup", detail + "\n\nCode: " + diagnostic);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const continueAs = async (id: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const account = choices.find(item => item.id === id);
      if (!account || !await confirm("Continue as " + account.name + "?", "Use the saved sign-in on this device.", "Continue")) return;
      const { accounts } = await createMMKVBackend(apexId).get() as { accounts?: Record<string, { token?: string }> };
      const auth = findByProps("login", "logout", "switchAccountToken");
      const session = accounts?.[id]?.token;
      if (!session || typeof auth?.switchAccountToken !== "function") throw new Error("No saved sign-in");
      await auth.switchAccountToken(session);
      setChoices([]);
    } catch {
      Alert.alert("Sign-in needed", "This saved sign-in couldn’t be restored. Try Log In.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const label = busy ? "Importing…" : "Import backup";
  const textProps = typeof button.props.text === "string" ? { text: label }
    : typeof button.props.label === "string" ? { label } : { children: label };
  return <>
    {React.cloneElement(button, { ...textProps, testID: "shiggy-import-backup", accessibilityLabel: label, onPress: restore })}
    <Modal visible={choices.length > 0 && !busy} transparent animationType="fade" onRequestClose={() => setChoices([])}>
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#0009" }}>
        <View style={{ padding: 20, borderRadius: 16, backgroundColor: "#26262b" }}>
          <Text style={{ color: "#fff", fontSize: 19, marginBottom: 8 }}>Choose an account</Text>
          <ScrollView style={{ maxHeight: 300 }}>
            {[...choices].sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred)).map(account =>
              <Pressable key={account.id} onPress={() => void continueAs(account.id)} style={{ paddingVertical: 12 }}>
                <Text style={{ color: "#fff", fontSize: 16 }}>{account.id === preferred ? "Continue as " + account.name : account.name}</Text>
              </Pressable>)}
          </ScrollView>
          <Pressable onPress={() => setChoices([])} style={{ paddingVertical: 12 }}>
            <Text style={{ color: "#fff" }}>Use Log In</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </>;
}

function cta(node: unknown) {
  if (!React.isValidElement<any>(node) || typeof node.props.onPress !== "function") return "";
  const value = node.props.text ?? node.props.label ?? node.props.children;
  return typeof value === "string" ? value.toLowerCase().trim() : "";
}

function addWelcomeButton(tree: unknown, depth = 0): { tree: unknown; added: boolean } {
  if (depth > 16) return { tree, added: false };
  if (Array.isArray(tree)) {
    const logIn = tree.findIndex(node => /^(log in|login|sign in)$/.test(cta(node)));
    const signUp = tree.findIndex(node => /^(sign up|register)$/.test(cta(node)));
    if (logIn >= 0 && signUp >= 0 && Math.abs(logIn - signUp) === 1 && tree[logIn].type === tree[signUp].type) {
      const children = [...tree];
      children.splice(Math.min(logIn, signUp), 0, <CloudBackupButton key="shiggy-import" button={tree[logIn]} />);
      return { tree: children, added: true };
    }
    for (let index = 0; index < tree.length; index++) {
      const checked = addWelcomeButton(tree[index], depth + 1);
      if (checked.added) {
        const children = [...tree];
        children[index] = checked.tree;
        return { tree: children, added: true };
      }
    }
  } else if (React.isValidElement<any>(tree)) {
    const checked = addWelcomeButton(tree.props.children, depth + 1);
    if (checked.added) return { tree: React.cloneElement(tree, undefined, checked.tree), added: true };
  }
  return { tree, added: false };
}

export function initBuiltInRestore() {
  const untap = registerSection({
    name: "ShiggyCord Backup",
    items: pinned.map(plugin => ({
      key: plugin.id === apexId ? "SHIGGY_BUILTIN_APEX" : "SHIGGY_BUILTIN_CLOUD",
      title: () => plugin.id === apexId ? "Account Switcher" : "Cloud Sync",
      render: async () => {
        if (await prepareBuiltIns() && VdPluginManager.isBuiltIn(plugin.id)) await VdPluginManager.startPlugin(plugin.id);
        return { default: VdPluginManager.getSettings(plugin.id) ?? (() => <Text>Feature unavailable</Text>) };
      },
    })),
  });
  let unpatch: (() => boolean) | undefined;
  let shown = false;
  try {
    const owner = findByFilePath("modules/auth/native/components/Welcome.tsx");
    const target = typeof owner?.default?.type === "function" ? [owner.default, "type"]
      : typeof owner?.default?.render === "function" ? [owner.default, "render"]
      : typeof owner?.default === "function" ? [owner, "default"]
      : typeof owner?.Welcome === "function" ? [owner, "Welcome"] : undefined;
    if (target) unpatch = after(target[1], target[0], (_, tree) => {
      if (settings.safeMode?.enabled) return tree;
      try {
        const result = addWelcomeButton(tree);
        if (result.added && !shown) {
          shown = true;
          console.log("[ShiggyRestore] Welcome import button attached");
        }
        return result.tree;
      } catch {
        return tree;
      }
    });
    else console.log("[ShiggyRestore] Compatible Welcome component unavailable");
  } catch {
    console.log("[ShiggyRestore] Welcome patch unavailable");
  }
  return () => { unpatch?.(); untap(); };
}

export async function startBuiltInRestore() {
  if (await prepareBuiltIns()) {
    await Promise.all(pinned.filter(plugin => VdPluginManager.isBuiltIn(plugin.id)).map(plugin => VdPluginManager.startPlugin(plugin.id)));
  }
}
