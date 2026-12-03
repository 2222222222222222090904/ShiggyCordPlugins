# Built-in Cloud Sync test

Manager selects this bundle for `dev.shiggy.cord.c`. The default Manager bundle remains a separate asset. The welcome screen displays Import backup when the expected Discord screen and button pair can be identified. The user confirms the restore and chooses a saved account before its session is used. Older exports without an account preference receive the same account picker.

The Cloud Sync v2 decoder uses the format from [CloudSync conversion](https://github.com/nexpid/CloudSync/blob/main/src/lib/db/conversion.ts). Existing compressed files can be opened locally. The decoder includes Brotli 1.3.3, originally copyright 2013 Google Inc. and distributed under the Apache 2.0 license in the decoder source, and base64-js 1.5.1 under MIT. The vendored More Alts build is from [Apex Plugins](https://github.com/ApexTeamPL/Apex-Plugins/tree/master/plugins/MoreAlts), under CC0. License texts are in vendor. The vendored build removes the optional Force Logout action and its token-like placeholder. Upstream Apex build SHA-256: 0fb86a7619787bd2011cda35fefd9185ebb14ad3b885e0d959b51bc75f96cacf.

Run `node --test BuiltInRestore/backup-format.test.mjs CloudSync/plugin-restore.test.mjs` from the plugin repository. With ShiggyCord and ShiggyManager in sibling directories, run `python BuiltInRestore/apply-overlay.py`. Build the ShiggyCord bundle with `npm run build`, and put the minified output in the Manager asset `app/src/main/assets/local/shiggycord-restore-test.min.js`. From Manager run `gradlew.bat --offline :app:assembleStaging`.

The snapshot tests use synthetic accounts. Welcome layout and saved sign-in in the patched Discord app need separate device verification. Conflicting legacy settings require confirmation.
