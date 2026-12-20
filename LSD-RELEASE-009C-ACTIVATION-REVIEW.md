# Release 009C — Controlled customer enrollment review

## Status and scope

Preparation only. Release 009B administrator acceptance remains in effect. No production deployment, Auth user creation, company identity creation, IAM change or signup-setting change was performed for 009C. The current temporary administrator role and runtime authorization expire on 21 December 2026 at 14:37:38 UTC.

The proposed customer-facing account website is https://lovelysiren-account.web.app/account/create.html. It uses the existing website's account page templates and branding, with the controlled registration flow connected to the company backend. The public marketing website remains unchanged. The URL is a proposed destination until the approved Hosting release is verified.

The inactive private draft is `phase-c-review-draft.json` in the protected Release 009B rollback directory. It has no activation approvals. The generator rejects the draft until both approvals are supplied.

## Runtime

Project `lovelysirendigital-4efeb`, region `us-central1`, Node 22, default Firestore database, zero minimum and one maximum instance. Retain the four existing runtime identities. The account origin is `https://lovelysiren-account.web.app` and the admin origin is `https://lovelysiren-admin.web.app`.

| Gate | Proposed |
| --- | --- |
| `COMPANY_ADMIN_ENABLED` | true |
| `BASIC_IDENTITY_ENABLED`, `COMPANY_IDENTITY_ENABLED`, `COMPANY_LIFECYCLE_ENABLED` | true |
| `COMPANY_PUBLIC_ENROLLMENT_ENABLED` | false |
| `COMPANY_FEATURES_ENABLED`, `COMPANY_LINKS_ENABLED`, `PURCHASE_LINKS_ENABLED` | false |
| `COMPANY_PORTAL_ENABLED`, `COMPANY_PUBLIC_READ_ENABLED`, `COMPANY_REVIEWER_ACCESS_ENABLED` | false |

Permanent administrator authorization requires the designated email, a reference and approval timestamp. The separate controlled-player authorization requires its reference, timestamp and exactly the three player gates. The temporary runtime authorization is null. RTA audience is null and callers are empty. These ongoing runtime scopes require explicit approval. Enrollment permits remain bounded and public enrollment remains disabled.

## Administrator transition

Deploy the approved runtime while the current role is valid. Review and apply `scripts/promote-admin-permanent-009c.mjs <private-input>` with `--apply` only after approval. The input reference must match the deployed permanent administrator authorization. The script checks the single existing role, Google identity and enrolled SMS factor. It preserves the user, factor and audit history, removes the role expiry and records the transition.

Sessions remain limited to one hour, 30 minutes of inactivity and fresh MFA for sensitive actions. Revocation, disabled users and changed factors deny access. Verify a fresh administrator login and audit event after promotion.

## Customer enrollment

1. Build and deploy only the company functions and isolated account Hosting site under final approval. Build with `node scripts/build-company-024.mjs` and `node scripts/build-controlled-customer-009c.mjs <private-config>` in a clean worktree. Use `firebase.release-007.functions.json` with `--only functions:company-024`, then `firebase.release-009c.customer-hosting.json` with `--only hosting`. Supply the private generated environment outside Git.
2. Review and apply `scripts/enable-controlled-enrollment-009c.mjs <approved-private-config>` with `--apply` only if the control is absent. It creates controlled-test mode with public enrollment and public age/privacy approvals false, using the reviewed published policies.
3. Review and apply `scripts/prepare-controlled-email-009c.mjs <private-input>` for the designated Google player. It creates a 24-hour-or-shorter email authorization only. The player opens the customer create page, chooses Google, selects the designated account, enters genuine eligibility details and accepts policies. The verified Google identity consumes the permit during normal company identity allocation.
4. Prepare the reviewer invitation using `scripts/prepare-registration-invite-009.mjs` with purpose `play-reviewer`, a maximum 24-hour invitation and separately approved permit expiry within 90 days. Review and apply with `scripts/apply-reviewer-invitation-009b.mjs`. It creates an email-bound invitation only. Deliver the invitation privately to the authorized mailbox holder.
5. The reviewer opens the same create page, enters the invitation, email, password and genuine eligibility/consent details. The server validates the invitation and stores the pending application. The browser creates the Firebase email/password user and sends verification. After email verification, the customer checks verification to initialize the company identity. No operator or backend provisioning script creates either user or company identity. The server never receives the password.
6. Successful initialization atomically consumes the permit and writes a durable UID/subject/company-ID binding and audit event. Preserve the permanent ID, username and history. The account remains protected from deletion during controlled access. The reviewer may complete Full membership using the same password. Verify sign-in across devices. No synthetic purchases, rewards or statistics are generated.
7. In a separate private browser session, sign in to the admin portal as the enrolled player and confirm denial and the audit event. Verify the administrator still uses Google and SMS. Never grant the player an admin role.

## Required signup setting decision

Read-only inspection found `client.permissions.disabledUserSignup=true` and password sign-in enabled. Identity Platform blocks all end-user signup when this setting is true. Native customer registration therefore requires a separately approved, temporary change to false. Deploy the fail-closed before-create guard first, verify its live revision and triggers, and prepare the two scoped permits before changing this setting. The guard admits only the verified Google email permit or the prepared reviewer password application. All other providers and unapproved signups are denied. The application public enrollment gate remains false.

The project-level setting affects all end-user signup methods. Confirm anonymous/custom authentication exposure and existing project consumers before approval. The operator needs `firebaseauth.configs.update` on the company project for the masked configuration update. Use existing authorized access if available. A read-only project permission check returned irebaseauth.configs.update for the current operator. No IAM grant is proposed. Set the field back to true after the enrollment window or immediately on failure. Keep all other Identity Platform settings unchanged. Verify existing administrator login and both player bindings afterward.

The [Identity Platform configuration reference](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config) describes the signup setting. The [blocking function documentation](https://docs.cloud.google.com/identity-platform/docs/blocking-functions) describes the guard.

## Reviewer premium access

The [RTA Writer issue](https://github.com/mieczdj-bit/RoadTripArcade/issues/2) requests the full feature/SKU inventory, enforcement points, keyless backend identity and audience, cache expiry and revocation behavior. RTA trusted access and linking remain disabled pending confirmation and separate approval. The prepared reviewer grant binds the verified Full identity and product link to explicit features/SKUs and expiry without purchase records. RTA must enforce the grant on its backend and preserve purchase verification and restoration. No RTA deployment is included.

## Final approval and rollback

Approve the permanent administrator transition, ongoing controlled player runtime, isolated customer Hosting release, the two bounded enrollment authorizations and the temporary Identity Platform signup setting change. Confirm genuine adult eligibility and consent for the reviewer mailbox holder. If that treatment is unsuitable, stop for a separately reviewed organizational enrollment design. Keep passwords, invitations, tokens and personal fields outside Git and chat.

After approval, populate the two authorization records in the private draft and run `scripts/prepare-controlled-activation-009c.mjs <private-approved-config> <new-private-env>` with Node 22. Stage the resulting environment privately. Recheck current IAM, budgets, revisions, guard, rollback artifacts and the project configuration before deployment. The local ADC quota project is configured and a read-only Identity Toolkit request succeeded. The company API does not need Auth-user creation permission for the native signup flow.

Capture current ready revisions and Hosting versions before execution. On failure, restore `disabledUserSignup=true`, disable affected controlled bindings or permits with audited operator access, and restore the saved function traffic and account Hosting version as needed. Preserve Auth users, company IDs and history. Use the approved scoped administrator rollback if necessary. Recheck public denial, administrator login and audit records.

## Verification

The isolated function and customer Hosting builds succeeded. All 137 local tests passed. Local tests cover scoped authorization, native-registration preparation without user creation, verified identity binding, expiry, session limits and denial. Live signup, account acceptance and non-administrator denial remain pending deployment and customer participation.
