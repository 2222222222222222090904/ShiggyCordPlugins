(function (exports, vendetta) {
  "use strict";

  const { React, ReactNative } = vendetta.metro.common;
  const { Pressable, Text, View, useColorScheme } = ReactNative;
  const h = React.createElement;
  let activeRequest = Promise.resolve();

  async function bridge(method, args = []) {
    const fileReader = ReactNative.TurboModuleRegistry?.get?.("FileReaderModule")
      ?? ReactNative.NativeModules?.FileReaderModule;
    if (typeof fileReader?.readAsDataURL !== "function") throw new Error("Native emoji settings unavailable");
    const response = await fileReader.readAsDataURL({
      Shiggy: { method: "Shiggy.phoneEmoji." + method, args },
    });
    if (!response || response.error) throw new Error("Native emoji settings unavailable");
    return response.result;
  }

  function queueUpdate(enabled) {
    activeRequest = activeRequest.then(() => bridge("setEnabled", [enabled])).then(result => {
      if (enabled && result !== true) console.warn("[PhoneEmoji] This build does not expose stock-size phone emoji");
    }).catch(() => {
      console.warn("[PhoneEmoji] Could not change the native emoji setting");
    });
  }

  async function pickFont() {
    const picker = vendetta.metro.findByProps("pick", "saveDocuments");
    if (!picker) throw new Error("The Android file picker is unavailable.");
    const [file] = await picker.pick({
      type: picker.types?.allFiles ?? "*/*",
      allowMultiSelection: false,
      allowVirtualFiles: false,
      mode: "import",
    });
    if (file?.error) throw new Error("Android could not open the selected file.");
    return file?.uri ? file : null;
  }

  function Settings() {
    const [font, setFont] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [busy, setBusy] = React.useState(false);
    const [message, setMessage] = React.useState("");
    const dark = useColorScheme() === "dark";
    const foreground = dark ? "#f2f3f5" : "#202124";
    const secondary = dark ? "#b5bac1" : "#4e5058";

    React.useEffect(() => {
      let mounted = true;
      bridge("getFont").then(result => {
        if (mounted && result && "name" in result) setFont(result);
      }).catch(() => {}).finally(() => {
        if (mounted) setLoading(false);
      });
      return () => { mounted = false; };
    }, []);

    async function changeFont(importFile) {
      if (busy) return;
      setBusy(true);
      setMessage("");
      try {
        const file = importFile ? await pickFont() : null;
        if (importFile && !file) return;
        const result = await (importFile
          ? bridge("importFont", [file.uri, file.name ?? ""])
          : bridge("resetFont"));
        if (result?.message) throw new Error(result.message);
        if (!result || !("name" in result)) throw new Error("Could not change the emoji font.");
        setFont(result);
      } catch (error) {
        if (error?.code !== "OPERATION_CANCELED" && error?.code !== "DOCUMENT_PICKER_CANCELED") {
          setMessage(error?.message || "Could not change the emoji font.");
        }
      } finally {
        setBusy(false);
      }
    }

    function button(label, action) {
      return h(Pressable, {
        onPress: action, disabled: busy, accessibilityRole: "button",
        style: {
          backgroundColor: dark ? "#30313a" : "#e7e8ed",
          padding: 14, borderRadius: 8, marginTop: 10, opacity: busy ? 0.5 : 1,
        },
      }, h(Text, { style: { color: foreground, fontWeight: "600" } }, label));
    }

    return h(View, { style: { padding: 16 } },
      h(Text, { style: { color: foreground, fontSize: 17, fontWeight: "600" } }, "Emoji font"),
      h(Text, { accessibilityLiveRegion: "polite", style: { color: secondary, marginTop: 6 } },
        loading ? "Loading font settings…" : !font ? "Custom fonts require a compatible ShiggyCord loader."
          : busy ? "Opening or applying font…" : font.name ?? "Phone emoji"),
      font && button("Choose .ttf file", () => changeFont(true)),
      font?.name && button("Use phone emoji", () => changeFont(false)),
      message ? h(Text, { accessibilityLiveRegion: "polite", style: { color: foreground, marginTop: 12 } }, message) : null,
    );
  }

  exports.default = {
    onLoad() { queueUpdate(true); },
    onUnload() { queueUpdate(false); },
    settings: Settings,
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
