# Release 009A — Android OAuth conflict resolution

## Status and recommendation

Read-only configuration inspection completed on 19 December 2026. No credentials, Firebase settings, signing keys, registrations, identities or product data were changed. Native authentication and Play-distributed authentication remain untested.

Keep the existing RTA Android OAuth client and both Firebase Android registrations. Use the documented cross-project Google sign-in arrangement. Request a Google ID token for the RTA Web OAuth client associated with the existing Android client, safelist that Web client in the company Google provider, then exchange the Google credential with the named company Firebase Auth instance. The company issues the Firebase ID token used for Release 009. RTA retains its own Firebase services and sessions.

This avoids disrupting RTA's existing Android OAuth client. Moving it to the company project is not recommended. Google documents the same package/SHA-1 pair as globally unique. A transfer would require a coordinated deletion and recreation with potential downtime and a separate approval. It is outside this release.

The Google documentation describes both the external-client safelist and the multi-project pattern. The exact proposed configuration still requires a device test. The company Web client remains the company web portal audience. The Android client ID is never the serverClientId.

## Read-only findings

| Item | Observed |
| --- | --- |
| Package | com.lovelysirendigital.roadtriparcade |
| Company Android app | 1:338166736333:android:584d0d4769158ccd8a5084 |
| RTA Android app | 1:64562967612:android:1c464ace439f25de997f39 |
| Legacy RTA app | com.lovelysirenstudios.roadtriparcade, preserved |
| Conflicting RTA Android OAuth client | 64562967612-soiki4duothdvcfe6eg78dqd1u5uejkv.apps.googleusercontent.com |
| RTA Web OAuth client | 64562967612-1ureijf0dmja316gh8hml4k19qtp29c7.apps.googleusercontent.com |
| Company Web OAuth client | 338166736333-lb46jpiq60nlhdajchd6fisrpq32f1d3.apps.googleusercontent.com |

The RTA Android configuration contains the type 1 client for the new package and SHA-1 below. The company configuration contains its type 3 Web client and no matching type 1 client. Both Google providers were enabled with their respective Web client IDs. The RTA legacy registration and its distinct Android client were also present. These observations come from Firebase Management app and SHA inventory, generated config files, and Identity Platform provider reads. Cloud Console client details and the existing external safelist should be checked before any approved change. The provider read did not establish the safelist contents. No client secret was captured.

## Certificates

Both new Firebase registrations list the following classical fingerprints.

- SHA-1 CC:FA:FF:6B:AC:1C:39:E9:AE:0C:F4:40:D0:7A:85:5A:BE:AB:1B:F1
- SHA-256 AE:1A:D8:E9:3F:62:7B:C1:14:62:AF:A9:B5:5B:B0:56:3F:3A:2F:6C:12:A4:1A:BB:AF:16:98:F6:7D:79:8E:BE

The directive supplies an additional Digital Asset Links SHA-256 of 39:37:ED:8E:21:14:12:66:F0:64:FE:FA:78:A5:72:44:DD:D7:F5:99:74:5B:01:EA:5A:21:D2:46:EE:2E:2A:E2. It was absent from the two observed Firebase SHA inventories. Its certificate role and SHA-1 cannot be derived from this hash. The original DAL JSON and Play Console certificate inventory were not independently available.

Google Play documents quantum-ready hybrid signing with a classical key for older devices and separate classical and post-quantum keys for newer devices. Obtain all applicable public certificates and fingerprints from Play Console App integrity. Compare the additional hash against the certificates and DAL statements. Register fingerprints as required by each API provider and maintain Digital Asset Links for all applicable signing certificates through a separately approved change. Do not create an Android OAuth client from a SHA-256 alone.

The Play app-signing certificate identifies Play-delivered APKs. The upload certificate identifies uploads and generally does not identify the installed Play APK. Debug and locally signed builds need their actual signing fingerprints if those builds use Google sign-in. The historical RTA migration document records a machine-specific debug SHA-1 of 77:C5:A2:F7:2F:45:80:5B:66:9B:BC:68:FB:C3:B4:49:28:2C:D9:6D. Recheck each actual build with signingReport. Obtain upload and hybrid certificate details from Play Console. No signing key changes are proposed.

## Corrective procedure after Executive Producer approval

1. Ask RTA Writer to confirm whether any production flow uses the existing Android client, RTA Web client, native plugin, Play Games, phone auth or other services requiring the package/SHA pair. Confirm the intended Google token audience and consent branding. Record the current settings and rollback owner.
2. In Google Cloud Console select road-trip-arcade, open Google Auth Platform > Clients and verify the exact Android client and its package/SHA-1. Verify the RTA Web client in the same project. Preserve both clients, the legacy registration and both new app registrations.
3. In Firebase Console select lovelysirendigital-4efeb, Authentication > Sign-in method > Google. Preserve its existing Web SDK client and secret. Under Safelist client IDs from external projects, add the RTA Web client ID above for the proposed ID-token audience. Google Firebase support also describes safelisting the conflicting Android client ID. Confirm with the console or Firebase support whether that additional ID is needed for this flow and approve it separately before adding it. Save only after approval. Do not replace the company Web client or expose secrets.
4. Obtain refreshed public google-services.json files from the appropriate projects through the approved channel. Keep RTA as the default app configuration for existing RTA services. For a company named JS Firebase app use the company public SDK options from its configuration. Explicitly configure the Google token audience to the RTA Web client for the native flow. Avoid overwriting the RTA configuration with the company file. Verify generated default_web_client_id and package matching for the chosen build.
5. In the Capacitor app request the native Google credential using the existing plugin or Credential Manager. The server client ID is the RTA Web ID above. With the plugin, use the native credential with skipNativeAuth enabled and exchange its Google ID token through GoogleAuthProvider.credential and signInWithCredential on the named company Auth instance. Verify that the plugin version actually uses the intended web ID. Link on the existing company user for provider linking. Use the company Firebase ID token for Release 009 APIs. Keep RTA Auth, database and product sessions isolated.
6. Keep company password registration, verification and recovery on company Auth. Resolve the same permanent company ID after either sign-in method. Do not link or merge by email. Preserve guest saves and product ownership. Keep controlled permits and all server gates in force.
7. Following separate Release 009 deployment approval, test a controlled identity on a Play-signed installation and each supported certificate/device class. Verify the Google audience, company Firebase issuer and UID, identity resolution, password sign-in, provider linking, cross-device persistence and RTA service continuity. Record only redacted evidence. Test rejection of unapproved identities and wrong-project tokens. Use disposable identities for deletion.

## RTA Writer coordination

The RTA default branch currently uses Capacitor 8 with @capacitor-firebase/authentication 8.5.2, skipNativeAuth enabled and Google configured as a provider. Its Gradle configuration keeps the selected RTA registration aligned with the web environment. The existing JavaScript Firebase client uses a named RTA app. These settings make a separate company Auth adapter feasible.

The Writer should confirm the actual Google sign-in call sites, generated default_web_client_id, current Play-signed behavior, and any dependency on RTA Firebase Auth or other certificate-bound services. The proposed bridge uses the native plugin credential with GoogleAuthProvider.credential and signInWithCredential on the named company Auth instance. Provider linking uses linkWithCredential on the existing company user after recent authentication. Confirm the plugin returns a Google ID token for the RTA Web audience. Keep tokens out of logs and never send a Google token to the company API in place of a company Firebase ID token.

The review request is tracked in [RTA issue 1](https://github.com/mieczdj-bit/RoadTripArcade/issues/1). Writer confirmation is pending. The source inspection establishes configuration and available components, not the deployed runtime behavior. The Writer can use the procedure above to review the proposed bridge without changing production infrastructure.

## Proposed client adapter

The following illustrates the intended boundary for the existing Capacitor plugin. The Writer must confirm the installed plugin behavior and generated Web client resource before implementation. Company public options come from the approved company SDK configuration.

    const companyApp = initializeApp(companyPublicOptions, "lovelysiren-company");
    const companyAuth = getAuth(companyApp);
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error("Google credential unavailable");
    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(companyAuth, credential);

Use getIdToken on the resulting company Firebase user for the company API. Do not change the default RTA app or use its Firebase token as company proof. For password-first linking, obtain the company link grant after password reauthentication, link the Google credential to the existing company user, reauthenticate and complete the grant as specified in the Release 009 contract. Handle credential conflicts through the existing ownership recovery flow.

## Independent Release 009 preparation

The read-only administrator verification listener was started for the designated account at localhost:8765. Google selection and verification remain manual. No role or account was provisioned.

The isolated registration suite passed 5 of 5 cases. The isolated Auth emulator passed the password-first case and skipped Google-first password linking because of the known emulator limitation. The private deployment review remains incomplete pending RTA caller and audience, IAM, isolation, identity and MFA, policy, budget and rollback evidence. No deployment or activation was performed.

## Executive Producer authorization checkpoint

The Executive Producer authorized the company Google provider Web-client safelist addition only after RTA Writer confirmation. The [RTA coordination issue](https://github.com/mieczdj-bit/RoadTripArcade/issues/1) had zero comments and remained open at the 19 December 2026 check. No confirmation was found in connected mail. The change is therefore pending.

A repeat read-only inventory confirmed the company Web client and both RTA OAuth client IDs remain present. The provider API inventory does not establish the external safelist contents. No provider write, IAM change, credential transfer, registration change, user modification, deployment or native sign-in test was performed.

### Procedure once the Writer confirms

1. Record the Writer confirmation and review the exact requested scope. Open the company Firebase Authentication Google provider in the company project. Record the enabled state, company Web client ID, and existing external-client safelist in a secure operator record. Preserve the existing secret without copying it into the record or Git.
2. Add only the RTA Web OAuth client listed above to the external-client safelist. Preserve existing entries and the company Web client and secret. If the console requires the RTA Android client ID, another permission, or any other configuration change, stop and report the exact requirement for separate authorization.
3. Save the single approved change. Reopen the provider and verify the new entry, existing entries, enabled state and unchanged company Web client. Record the timestamp and operator reference. Confirm the RTA clients and registrations remain unchanged using the read-only inventory.
4. If verification fails, remove only the newly added Web entry under the authorized rollback plan and verify the prior state. Keep all existing OAuth clients and registrations intact. Escalate any unexpected difference.
5. Coordinate the native adapter with the RTA Writer. Run authentication only after separate controlled deployment approval. Public enrollment and Release 009 production services remain disabled.

## Rollback

Before approval, record the existing company Google provider configuration and the RTA build configuration securely. If the approved safelist change fails, remove only the newly added external client entry and restore the prior app configuration. Revert the proposed RTA code change through its normal review process. Verify existing RTA authentication and services. Keep all OAuth clients, registrations, signing keys and user records intact. Escalate to Firebase support if the supported flow fails.

## Blockers and independent work

Executive Producer approval is required for the company provider safelist change and any configuration or distribution work. RTA Writer confirmation and actual Play certificate evidence remain pending. Release 009 activation remains separately gated. Continue administrator read-only verification, private deployment review and controlled email/password testing preparation independently. No live native authentication is claimed.

## Sources

- [Firebase OAuth conflict guidance](https://support.google.com/firebase/answer/6401008)
- [Firebase multi-project Android pattern](https://firebase.blog/posts/2016/12/working-with-multiple-firebase-projects-in-an-android-app)
- [Firebase Android Google authentication](https://firebase.google.com/docs/auth/android/google-signin)
- [Identity Platform Google provider](https://docs.cloud.google.com/identity-platform/docs/web/google)
- [Play App Signing and quantum-ready keys](https://support.google.com/googleplay/android-developer/answer/9842756)
- [Capacitor Firebase JS SDK credential exchange](https://github.com/capawesome-team/capacitor-firebase/blob/main/packages/authentication/docs/firebase-js-sdk.md)
