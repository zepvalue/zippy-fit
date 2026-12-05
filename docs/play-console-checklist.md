# Google Play — first submission checklist

Ordered for the first release to the **Internal testing** track. Everything here is
Play Console work; the build side is in [RELEASE.md](RELEASE.md).

## 0. Before you touch Play Console

- [ ] `npx convex deploy` — pushes schema + functions to `wandering-marlin-902` (prod).
      **The build already points at prod**, so if you skip this, the app talks to an
      empty deployment with no functions and every screen fails.
- [ ] Host [privacy-policy.html](privacy-policy.html) at a public URL. GitHub Pages off
      `zepvalue/zippy-fit` is the quickest route. You need the URL in step 3.

## 1. Create the app

Play Console → **Create app**

| Field | Value |
|---|---|
| App name | ZippyFit |
| Default language | English (United States) |
| App or game | App |
| Free or paid | Free |

Declarations: confirm it meets Play policies and US export laws.

> The package name `com.zepvalue.zippyfit` is fixed by the first upload and can never be
> changed. Verify it before uploading.

## 2. Upload the build

**Testing → Internal testing → Create new release.**

- Upload `mobile/android/app/build/outputs/bundle/release/app-release.aab`
- Play will offer **Play App Signing** — accept it. Your `~/.zippyfit-upload.jks` stays
  the *upload* key; Google holds the app signing key. Losing the upload key is then
  recoverable; without Play App Signing it is not.
- Release name: `1.0.0 (1)`

## 3. App content (left nav) — every item must be green

- [ ] **Privacy policy** — the hosted URL from step 0
- [ ] **App access** — ⚠️ **the most common rejection.** ZippyFit is entirely behind a
      login, so reviewers cannot see anything without credentials. Choose
      *"All or some functionality is restricted"* and provide a working demo account
      (email + password) on the prod deployment. Create it *after* `convex deploy`.
- [ ] **Ads** — No ads. (No ad SDK is integrated; verified in `package.json`.)
- [ ] **Content rating** — complete the questionnaire. It's a fitness tracker with no
      user-generated content, no violence, no purchases. Expect Everyone / PEGI 3.
- [ ] **Target audience** — 18+ (or 13+). Do **not** select under-13; that triggers the
      Families policy and the privacy policy states the app isn't directed to children.
- [ ] **Data safety** — answers are pre-derived in
      [play-data-safety.md](play-data-safety.md). Deletion answers are now **Yes/Yes**
      (in-app deletion shipped).
- [ ] **Health apps** — ZippyFit logs workout duration but does **not** use Health Connect
      or read device health data. Declare accordingly; verify whether Play still asks for
      the health declaration given "Fitness info" is collected.
- [ ] **Government apps** — No
- [ ] **Financial features** — None

## 4. Store listing

**Where:** Play Console → **Grow users → Store presence → Main store listing**
(app category and contact email live one item below, under **Store settings**.)

| Field | Limit / spec | Where it comes from |
|---|---|---|
| App name | 30 chars | `ZippyFit` |
| Short description | 80 chars | below |
| Full description | 4000 chars | below |
| App icon | 512×512, 32-bit PNG, ≤1 MB | ✅ `store-assets/play/icon-512.png` |
| Feature graphic | 1024×500, PNG/JPEG | ⚠️ `store-assets/play/feature-graphic-1024x500.png` (placeholder) |
| Phone screenshots | 2–8, 320–3840 px per side | 6 exist at 1080×2400 in `/screenshots` |
| Tablet screenshots | optional on Play | skip |
| Promo video | optional YouTube URL | skip |

> The Play Console icon is **separate** from the icon inside the app. Uploading it here
> does not change the launcher icon, and vice versa.

### Short description (80 max)

```
Train with one partner. Share one streak. Don't be the one who breaks it.
```
_(73 characters)_

### Full description

```
Most fitness apps track you. ZippyFit ties you to someone else.

You pair with exactly one training partner and you share a single streak. Not two streaks
side by side — one. If either of you skips a day, you both lose it. That's the whole idea:
it's easy to let yourself down, and much harder to let a friend down.

HOW IT WORKS

• Create a duo and share your 4-character invite code, or join with theirs
• Log a workout in a couple of taps
• Watch your shared 30-day journey fill in, one day at a time
• See at a glance whether your partner has trained today
• Nudge them when they haven't
• Ask for a spot on the days you genuinely can't make it

BUILT FOR TWO

ZippyFit isn't a social network and there's no feed, no followers, no leaderboard against
strangers. One partner, one streak, one shared history.

YOUR DATA

We collect your email and the workouts you log — nothing else. No ads, no analytics, no
third-party trackers. You can permanently delete your account and your data at any time
from the Profile screen, right inside the app.
```

### Store settings

| Field | Value |
|---|---|
| App category | Health & Fitness |
| Tags | fitness, workout, habit tracking |
| Contact email | required, shown publicly on your listing |
| Website | optional — the privacy-policy host works |

### Notes on the assets

The **icon** is a straight 512×512 resize of `mobile/assets/images/icon.png` — correct and
final, nothing more to do.

The **feature graphic** is a stopgap: your icon centred on a matching cyan. It satisfies
Play's requirement and looks tidy, but a good feature graphic carries the app name and a
short tagline, which needs a real design tool. Worth replacing before a public launch;
fine for internal testing.

Regenerate either at any time:

```bash
sips -z 512 512 mobile/assets/images/icon.png --out store-assets/play/icon-512.png
```

The existing screenshots are real 1080×2400 device captures. Play's stated bounds are
320–3840 px per side; if the console rejects the 20:9 ratio, re-capture at 1080×1920.

## 5. Ship

Roll out to Internal testing, add your own account as a tester, install from the opt-in
link, and **verify the app talks to prod** — sign up fresh and confirm the account does
not exist on the dev deployment.

Then test account deletion end to end (Profile → Delete Account). It is irreversible and
has never been run against a real deployment.

## After the first release

`fastlane/play-store-key.json` (a Play service-account key) enables
`bundle exec fastlane android deploy` for every subsequent upload. Create it under
Play Console → Setup → API access, grant the service account release permissions, and drop
the JSON at `mobile/fastlane/play-store-key.json` (gitignored).
