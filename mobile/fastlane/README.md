fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

### bump

```sh
[bundle exec] fastlane bump
```

Increment the shared build number in app.json (drives both stores)

### check_env

```sh
[bundle exec] fastlane check_env
```

Verify the release env won't ship a dev backend

----


## Android

### android build

```sh
[bundle exec] fastlane android build
```

Regenerate native project and build a signed release .aab locally

### android deploy

```sh
[bundle exec] fastlane android deploy
```

Build, then upload to the Play Store internal track (listing must already exist)

### android distribute_beta

```sh
[bundle exec] fastlane android distribute_beta
```

Build, then upload to Firebase App Distribution for testers

----


## iOS

### ios register

```sh
[bundle exec] fastlane ios register
```

One-time: register the App ID and create the App Store Connect app record

### ios build

```sh
[bundle exec] fastlane ios build
```

Regenerate native project and build a signed release .ipa locally

### ios deploy

```sh
[bundle exec] fastlane ios deploy
```

Build, then upload to TestFlight

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
