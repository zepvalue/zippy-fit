# Release notes

Play Console's "What's new" field caps at **500 characters** per language. App Store Connect
allows 4000 for "What's New in This Version". Keep the Play one tight; it truncates hard.

---

## 1.0.0 (build 1) — Internal testing

```
First internal build of ZippyFit.

Pair up with one training partner and keep a shared streak alive.

• Create a duo, or join one with a 4-character invite code
• Log a workout and watch your team's 30-day journey fill in
• See at a glance whether you and your partner have trained today
• Nudge your partner when they haven't
• Ask for a spot on days you can't make it
• Delete your account any time from Profile

Please report anything broken or confusing.
```
_(431 characters)_

## 1.0.0 — Public first release

```
Training alone is easy to quit. ZippyFit pairs you with one partner and gives you a single
shared streak — if either of you skips, you both feel it.

• Create a duo, or join with a 4-character invite code
• Log workouts and watch your 30-day journey fill in
• See whether your partner has trained today
• Nudge them when they haven't
• Ask for a spot on the days you can't make it

Built for two people who'd rather not let each other down.
```
_(438 characters)_

---

## Template for later releases

Lead with what changed for the user, not what changed in the code. Skip version numbers —
the store shows those. Three to five lines is plenty.

```
• <the thing people asked for>
• <the visible fix>
• <the smaller improvement>

Fixed a handful of smaller bugs.
```

**Don't** ship "bug fixes and performance improvements" alone — it's the most-skipped line
in app stores and tells a returning user nothing.

---

## Before publishing either of the above

Two features are still placeholder content and are deliberately **not** mentioned:

- **Challenge of the Day** — `challenges.ts` returns a hardcoded "Complete 30 minutes of
  cardio" every day. The `challenges` table is never read.
- **Grimoire** — every unlocked fact renders the same sentence with a different number
  ("Ancient wisdom regarding fragment 3...").

The Grimoire is user-visible, and both stores reject builds with obvious placeholder
content under their minimum-functionality policies. Either write real fact copy or hide the
Grimoire entry point before a public release. Internal testing is fine as-is.
