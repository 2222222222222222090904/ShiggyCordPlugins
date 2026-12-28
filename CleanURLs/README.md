# Clean URLs for ShiggyCord

ShiggyCord integration adapted from [Clean URLs by Nexpid](https://github.com/nexpid/RevengePlugins/tree/424661d25abf10ce4f12c9041e93c26c90f53f0b/src/plugins/clean-urls), licensed under [CC BY 4.0](LICENSE).

Uses the provider matching, query patterns, exceptions, and raw rules from the [ClearURLs catalog](https://github.com/ClearURLs/Rules/tree/0024e1640fb7fe28be7309963685946e37e575dc) that desktop ClearURLs loads. The bundled catalog is [LGPL-3.0](LICENSE-ClearURLs-LGPL-3.0) and contains the matching fields used by Equicord. It is available offline.

This port also cleans incoming rendered links and keeps the Spotify share-card cleanup. It preserves the order and escaping of retained parameters, leaves guarded signed links and Discord attachment URLs alone, and keeps the original text of received messages in Discord's store.

The upstream catalog is included as [clearurls-source.json](clearurls-source.json). The beginning of index.js contains the bundled catalog, with each provider represented by its URL pattern, query rules, raw rules, and exceptions in that order.
