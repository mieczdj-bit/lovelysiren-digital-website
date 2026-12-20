# Release 009B administrator acceptance

## Result

Controlled administrator activation completed on 20 December 2026 in the company project `lovelysirendigital-4efeb`. The isolated portal is https://lovelysiren-admin.web.app/admin/.

- The designated Google identity was verified and linked. Exactly one enabled administrator role exists, with expiry no later than 21 December 2026 at 14:37:38 UTC.
- One SMS factor and one active SMS-bound session were verified. The audit contains bootstrap, MFA enrollment authorization and login events.
- The live portal returned HTTP 200. An unauthenticated products request returned HTTP 401. Non-administrator authorization was covered by the focused local tests; no additional live player account was provisioned for this check.
- Public enrollment, player identity, lifecycle, features, product linking, purchase linking, customer portal and public read gates remain disabled. No RTA integration or public website was deployed.

## Deployment record

The function source was prepared from commit `2bf54b1f42143e35c648b3eae4b28cfdabb51801` in an isolated worktree. The private runtime configuration enabled only `COMPANY_ADMIN_ENABLED`. Private configuration and phone data are excluded from Git.

| Function | Live revision |
| --- | --- |
| Company identity | `lovelysirencompanyidentityapi-00002-vij` |
| Before-create guard | `lovelysirencompanybeforecreate-00002-haf` |
| Administrator API | `lovelysirencompanyadminapi-00002-xuz` |
| Public read | `lovelysirenpublicreadapi-00002-ney` |

All four revisions received 100% of service traffic. Their Cloud Run IAM bindings matched the saved baseline. The Firebase CLI reported an identity-configuration check error for the before-create function because local ADC lacked a quota project. Read-only checks confirmed the new guard revision was ready and serving traffic, the before-create trigger remained present, signup was disabled and SMS MFA was enabled.

Admin Hosting version `sites/lovelysiren-admin/versions/530418fd27251692` was released at 14:53 UTC. The account and public website Hosting sites were not deployed.

## Expiry and rollback

The administrator role and runtime activation are temporary. The runtime authorization expires at 14:37:38 UTC on 21 December 2026 and fails closed. Review the next approved operating state before expiry.

The private rollback checkpoint contains the previous function source, environment and IAM snapshots. Restore traffic to the following revisions if the approved emergency rollback is needed.

| Service | Previous revision |
| --- | --- |
| `lovelysirencompanyidentityapi` | `lovelysirencompanyidentityapi-00001-ses` |
| `lovelysirencompanybeforecreate` | `lovelysirencompanybeforecreate-00001-qad` |
| `lovelysirencompanyadminapi` | `lovelysirencompanyadminapi-00001-fub` |
| `lovelysirenpublicreadapi` | `lovelysirenpublicreadapi-00001-vop` |

Use `gcloud run services update-traffic SERVICE --to-revisions=REVISION=100 --region=us-central1 --project=lovelysirendigital-4efeb` for each affected service. Restore admin Hosting version `efaf1d4e30ea518c` from the isolated site's release history if needed. Use the scoped `rollback-admin-bootstrap-009.mjs` operator script with a private approved rollback input to disable the role and revoke refresh tokens. Preserve the Auth user and audit history.

## Remaining work

The permanent player and Google Play reviewer remain unprovisioned. Their activation requires separate scoped approval and secure enrollment. RTA Writer confirmation and trusted backend configuration remain separate. Do not combine player gates with the active administrator configuration without approval covering both scopes. Keep public registration disabled.
