# Road Trip Arcade avatar access

The 16 cartoon portraits are available to every active company player. The 10 Road Trip badges become available after a verified installed-app launch is recorded for that player’s linked company identity. A product link or a client-supplied flag alone does not grant access.

## RTA Writer integration requirement

After separately approved RTA trusted integration is enabled, the RTA backend may POST `product.launch.v1` to the company identity function. Use the existing Google-signed service ID token contract with the configured company audience and the approved `rta` caller. Send `lovelySirenId`, `productUid` and `platform` (`android`, `ios`, `windows`, `macos` or `linux`). The company service checks the active identity and both directions of the product link, then records the first launch using server time. Repeated submissions are idempotent.

The RTA backend must establish that the authenticated player actually opened the installed app before sending this request. Use platform installation or launch verification where available. A website visit, download click, client boolean or ordinary account link is insufficient. The company service trusts the authorized RTA backend’s assertion and cannot independently verify a device installation.

The endpoint requires both the company feature and product-link gates. Those gates and the trusted RTA caller remain disabled in the current production configuration. The RTA Writer must confirm the launch-verification mechanism and separately authorize activation. No RTA project changes are included in this preparation.
