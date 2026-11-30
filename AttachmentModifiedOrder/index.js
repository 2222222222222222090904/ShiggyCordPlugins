(function (exports, vendetta) {
  "use strict";

  const option = "shiggyAttachmentDateTakenOrder";
  let unpatch;

  exports.default = {
    onLoad() {
      const native = vendetta.metro.common.ReactNative?.NativeModules?.CameraRollUtils;
      if (globalThis.__PYON_LOADER__?.[option] !== true || typeof native?.getPhotos !== "function") {
        console.warn("[AttachmentDateTakenOrder] This Discord build and Shiggy loader do not expose date-taken sorting");
        return;
      }

      let logged = false;
      unpatch = vendetta.patcher.before("getPhotos", native, ([options, ...rest]) => {
        if (options?.assetType !== "All") return;
        if (!logged) {
          logged = true;
          console.log("[AttachmentDateTakenOrder] requested date-taken order for attachment grid");
        }
        return [{ ...options, [option]: true }, ...rest];
      });
      console.log("[AttachmentDateTakenOrder] attachment request hook installed");
    },

    onUnload() {
      unpatch?.();
      unpatch = undefined;
    },
  };
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({}, vendetta);
