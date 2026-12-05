# Releasing ZippyFit

Local-only pipeline — no EAS Build, no CI. Everything runs from `mobile/` on your Mac.

> Do not put a runbook in `mobile/fastlane/README.md` — Fastlane regenerates that file
> on every run and will overwrite it.

## Prerequisites

| | Android | iOS |
|---|---|---|
| Credentials | Upload keystore (`~/.zippyfit-upload.jks`) | App Store Connect API key (`.p8`) |
| Env vars | `ZIPPYFIT_UPLOAD_*` | `ASC_*`, `APPLE_TEAM_ID` |
| Service account | `fastlane/play-store-key.json` | — (API key covers it) |

All of it goes in `mobile/fastlane/.env` (gitignored). See `fastlane/.env.example`.

The Apple vars are unprefixed because they're **account-level** — one App Store Connect
key covers every app on the team. The Android keystore is ZippyFit-specific and must not
be swapped for another app's: Play permanently binds an app to its first upload key.

Credentials live in `/secrets/` at the repo root, which is gitignored along with `*.p8`,
`*.jks`, `*.p12`, `*.mobileprovision` and `*.cer`. Never commit them.

## The one rule

**A release build must never point at the dev Convex deployment.** Every build lane runs
`scripts/release-env.js` first and refuses to proceed if it would.

The trap it guards: Expo loads `.env.local` in *production* builds too, and `.env.local`
outranks `.env.production`. So prod values must live in **`.env.production.local`**, which
is the only file that outranks `.env.local`.

Precedence (later wins): `.env` → `.env.production` → `.env.local` → `.env.production.local`

Check it any time:

```bash
cd mobile && npm run check-release-env
```

## Build numbers

`app.json` is the source of truth. One counter drives both stores — `android.versionCode`
and `ios.buildNumber` always move together. Gaps are fine; reuse is rejected by both stores.

```bash
npm run version:current   # read it
npm run version:bump      # increment (also: bundle exec fastlane bump)
```

`expo.version` (the marketing version users see) is **never** bumped automatically — that
stays a human decision. Edit it in `app.json` when you want a new public version.

`deploy` bumps automatically. `build` does not, so you can rebuild without burning a number.

## First release — Android

1. `npx convex deploy` — creates the prod deployment. Copy the URL it prints.
2. Create `mobile/.env.production.local`:
   ```
   EXPO_PUBLIC_CONVEX_URL=https://<your-prod>.convex.cloud
   EXPO_PUBLIC_CONVEX_SITE_URL=https://<your-prod>.convex.site
   ```
3. `npm run check-release-env` — must pass.
4. `bundle exec fastlane android build`
5. Create the app in Play Console, complete the listing (see "Store listing" below), and
   **upload `app-release.aab` by hand**. Fastlane can't create the first release.
6. Afterwards: `bundle exec fastlane android deploy` handles build + upload to the
   internal track as a draft.

## First release — iOS

1. Same prod Convex env as above (shared).
2. `bundle exec fastlane ios register` — creates the App ID in the Developer Portal.
3. **Create the App Store Connect record by hand** at
   [appstoreconnect.apple.com/apps](https://appstoreconnect.apple.com/apps) → **+** → New App
   (iOS / ZippyFit / English (U.S.) / `com.zepvalue.zippyfit` / SKU `zippyfit`).

   This step cannot be automated with an API key. The public App Store Connect API exposes
   `apps` as GET and UPDATE only — there is no CREATE, for any key or role. Fastlane's
   `produce` works around it by driving Apple's legacy Apple-ID web session, which means an
   interactive 2FA login; not worth wiring up for a one-time, one-minute task.
4. Re-run `bundle exec fastlane ios register` to confirm it's linked.
5. `bundle exec fastlane ios deploy` — bumps, builds, uploads to TestFlight.
6. Complete the listing in App Store Connect, then submit for review.

## Store listing assets

| Asset | Play | App Store | Status |
|---|---|---|---|
| App icon | 512×512 | 1024×1024 | ✅ `assets/images/icon.png` is 1024×1024 |
| Feature graphic | 1024×500 | — | ❌ missing |
| Phone screenshots | 2–8 | up to 10, 6.9" (1290×2796) | ⚠️ Android-only shots exist |
| iPad screenshots | — | required if `supportsTablet` | ❌ missing |
| Privacy policy URL | required | required | ❌ `docs/privacy-policy.html` is not hosted |

`docs/play-data-safety.md` has the Play Data safety answers derived from the schema.

## Reference

```bash
bundle exec fastlane lanes          # all lanes
bundle exec fastlane check_env      # verify prod env
bundle exec fastlane bump           # increment build number
bundle exec fastlane android build  # signed .aab
bundle exec fastlane android deploy # build + upload to Play internal track
bundle exec fastlane ios register   # one-time App ID + ASC record
bundle exec fastlane ios build      # signed .ipa
bundle exec fastlane ios deploy     # build + upload to TestFlight
```
