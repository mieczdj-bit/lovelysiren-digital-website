# Developer correspondence address audit

Audit date 2026-12-19

The approved address is `developer@lovelysirendigital.com`. It is also the designated Google Play reviewer identity. This audit changes correspondence references only and does not provision or modify any account.

## Source findings

The repository search found the incorrect `developers@lovelysirendigital.com` in `company.html:56` (visible text and mailto) and `tests/legal-contact-020.test.cjs:18` (expected address). The browser test at `tests/browser-contact-020.cjs:64` also constructed the incorrect address from its local part. All three references were corrected. No other matching active policy, configuration, publishing or documentation references were found in the searched source tree.

The search covered tracked and untracked source, including ignored files outside dependency, Git, local work and Firebase cache directories. Encoded mailto forms were also searched. No matching historical audit documents were found. Git commits `c67eef1d9957ba4d90297e053df7de113bc82fd7` and `6264e242ee40a6bf0728856b76f26ca350cecb8d` retain the original company page and test references. Git history was left intact. This report preserves the original spelling as audit evidence.

## Published website

The HTTPS sitemap and its ten pages returned HTTP 200. The account index and sign-in pages were also checked and returned HTTP 200. The only incorrect address appeared on https://lovelysirendigital.com/company.html, in both visible text and the mailto link.

## Production correction

Following Website Producer authorization, production commit `65ddcd2bfff020ce23e40e037923d4a670846b7f` was pushed to `main`. It changes only `company.html`, replacing the developer address in the link and visible text. Before deployment, twelve live HTML pages matched the production branch after line-ending normalization.

The canonical HTTPS company page returned HTTP 200 and matched the production commit after line-ending normalization. Its visible developer address and mailto target both read `developer@lovelysirendigital.com`. The plural address was absent. The `contact`, `support`, `suggestions` and `privacy` mailto links and visible addresses remained unchanged. No account, Firebase, registration or reviewer settings were changed.

## Verification

The six legal contact tests passed. The browser contact suite passed 80 route, viewport, navigation, contact and keyboard checks with no missing assets or failed responses.
