# Administrator access

The prepared administration Hosting target opens at `/admin/`. Its root
redirects to that entry point. Public and customer pages have no administrator
navigation link. The admin HTML and Hosting headers specify noindex; the
public sitemap excludes administration. Search directives do not authorize
access.

Google sign-in checks server-managed eligibility. A verified non-administrator
receives Access Denied and a home link. Eligible users must complete native
SMS MFA before the backend issues a session. The dashboard is displayed only
after the server authorizes the session. Existing permission, revocation,
recent-authentication, inactivity and audit checks remain in force.

Local preview uses synthetic identities. Open
http://127.0.0.1:18767/admin/ and use the synthetic administrator or
non-administrator test button. The public preview is on port 18769 and the
customer preview on port 18768. Run
`node tests/browser-admin-access-004.cjs` with the preview running.
The local test simulates MFA; real Google and SMS behavior requires separately
authorized staging verification. No cloud configuration or deployment is
performed by this change.
