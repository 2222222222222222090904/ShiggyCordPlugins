(function (exports, vendetta) {
  "use strict";

  let activeRequest = Promise.resolve();

  function setEnabled(enabled) {
    const reactNative = vendetta.metro.common.ReactNative;
    const fileReader = reactNative?.TurboModuleRegistry?.get?.("FileReaderModule")
      ?? reactNative?.NativeModules?.FileReaderModule;
    if (typeof fileReader?.readAsDataURL !== "function") return Promise.resolve(false);

    return fileReader.readAsDataURL({
      Shiggy: { method: "Shiggy.phoneEmoji.setEnabled", args: [enabled] },
    }).then(response => response?.result === enabled);
  }

  function queueUpdate(enabled) {
    activeRequest = activeRequest.then(() => setEnabled(enabled)).then(applied => {
      if (enabled && !applied) console.warn("[PhoneEmoji] This build does not expose stock-size phone emoji");
    }).catch(() => {
      console.warn("[PhoneEmoji] Could not change the native emoji setting");
    });
  }

  exports.default = {
    onLoad() { queueUpdate(true); },
    onUnload() { queueUpdate(false); },
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
