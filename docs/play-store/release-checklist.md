# Play Store release checklist

Status for version 1.2.0. "Done" items are in the repo; the rest need the Play Console or a decision.

## Build

- [x] Signed release bundle: `npm run release:aab` (bumps the patch version, prebuilds, builds the bundle and keeps a copy as `dist/wellth-<version>.aab`). Use `npm run release:aab -- minor` for a bigger release, `-- none` to rebuild the same version.
- [x] versionCode rises on every build (minutes since 1970, `plugins/withAppHardening.js`), so uploads never clash.
- [x] Screenshots blocked in release builds (FLAG_SECURE) to protect money screens. Store screenshots come from a debug build.
- [ ] **Play App Signing**: on first upload, let Google manage the app signing key and keep the key in `credentials/` as the **upload key**. Back it up somewhere safe outside this computer; losing it means asking Google for an upload key reset.

## Policy blockers

- [ ] **Account deletion (required).** Play requires apps that let people create an account (Google sign-in here) to offer deletion of the account and its data, both inside the app and from a web page. The app has no "Delete account" yet. Needed: a Settings action that deletes `users/{uid}` in Firestore and the Firebase Auth user, and a web page or form for the same request.
- [ ] **Privacy policy URL**: host `privacy-policy.md` on a public page (GitHub Pages, Google Sites or similar), fill in the bracketed contact details, and paste the URL into Play Console and the Data safety form.
- [ ] **Financial features declaration**: Play Console asks finance-category apps whether they offer loans or other financial services. Answer that the app is a personal budgeting tool that does not offer or arrange loans.
- [ ] **Health apps declaration**: answer the Health apps form (fitness tracking and nutrition; not a medical device).

## Play Console forms

- [ ] Data safety: answers in `data-safety.md`.
- [ ] Content rating questionnaire (no violence or user-to-user content; expected rating: Everyone).
- [ ] Target audience: 18+ (finance), not designed for children.
- [ ] Ads: No ads.
- [ ] App access: the app works without sign-in, so reviewers need no login. Mention that cloud backup needs a Google account.

## Store listing

- [ ] Text: `store-listing.md`.
- [ ] Screenshots: `screenshots/` (1080 × 2400 phone screenshots).
- [ ] Feature graphic 1024 × 500.

## Testing track

- [ ] New personal developer accounts must run a closed test with at least 12 testers for 14 days before production access. Start with Internal testing, then Closed testing.
