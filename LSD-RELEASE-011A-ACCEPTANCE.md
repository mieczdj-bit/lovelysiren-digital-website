# Release 011A — Live website corrections

Public account navigation and legacy redirects use the branded account origin.
The public Pages commits are `2e33b9154f3a22a144971353ba76ada20766be50` and
`6e16453ff020a322254865e6d6f48b7e86e84110`.

The isolated account Hosting release is `1797790448809000`, version
`c9113bf60e283779`. The dashboard uses the customer self-read API and falls back
to the existing profile read when ecosystem records are unavailable. It clears
data on account switching and never awards Pearls in the browser.

The scoped company identity API deployment is revision
`lovelysirencompanyidentityapi-00004-fiw`. The reviewed backend source is in
commit `1102e6d` on `lsd-release-011a-backend-review`, based on the deployed
009C source. Only the self-read handler, display metadata helper and route were
changed. The existing origin list was preserved and the branded origin added.
The new authorization is limited to the authenticated account's summary,
earned achievements and approved statistics. It does not enable trusted writes,
purchase integration, public enrollment, or the general portal.

The previous function revision was `lovelysirencompanyidentityapi-00003-vaw`.
Its source and environment were backed up outside Git for scoped rollback.
The previous Hosting version was `8c7559e54a50b94f`.

## Verification

- 162 automated tests and the synthetic browser dashboard test passed.
- Branded and existing origins returned HTTP 204 on preflight. An untrusted
  origin returned 403 and an unauthenticated read returned 401.
- Branded Hosting and dashboard pages returned 200. The public page links and
  legacy redirects were checked during publication.
- Live account data is available only after valid customer authentication and
  existing account authorization. Missing ledger data is shown as unavailable.
