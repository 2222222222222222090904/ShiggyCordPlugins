(function (exports, vendetta) {
  "use strict";

  const option = "shiggyAttachmentModifiedOrder";
  let unpatch;

  exports.default = {
    onLoad() {
      const native = vendetta.metro.common.ReactNative?.NativeModules?.CameraRollUtils;
      if (globalThis.__PYON_LOADER__?.[option] !== true || typeof native?.getPhotos !== "function") {
        console.warn("[AttachmentModifiedOrder] This Discord build and Shiggy loader do not expose modified-date sorting");
        return;
      }

      let logged = false;
      unpatch = vendetta.patcher.before("getPhotos", native, ([options, ...rest]) => {
        if (options?.assetType !== "All") return;
        if (!logged) {
          logged = true;
          console.log("[AttachmentModifiedOrder] requested modified-date order for attachment grid");
        }
        return [{ ...options, [option]: true }, ...rest];
      });
      console.log("[AttachmentModifiedOrder] attachment request hook installed");
    },

    onUnload() {
      unpatch?.();
      unpatch = undefined;
    },
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
