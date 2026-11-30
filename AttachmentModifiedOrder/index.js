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

      unpatch = vendetta.patcher.before("getPhotos", native, ([options, ...rest]) => {
        if (options?.assetType !== "All" || !Object.hasOwn(options, "offset")) return;
        return [{ ...options, [option]: true }, ...rest];
      });
    },

    onUnload() {
      unpatch?.();
      unpatch = undefined;
    },
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
