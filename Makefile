.PHONY: help dev backend convex mobile mobile-lan mobile-usb android-dev ios-device install install-backend install-mobile test lint clean kill reset-password check-user assign-team screenshot reel-record reel-frame aab aab-info android-build android-deploy release-check

.DEFAULT_GOAL := help

# Windows: run recipes in Git Bash, found next to git, so make works from PowerShell and cmd.
ifeq ($(OS),Windows_NT)
GIT_ROOT := $(abspath $(shell git --exec-path)/../../..)
SHELL := $(GIT_ROOT)/bin/bash.exe
export PATH := $(GIT_ROOT)/usr/bin;$(PATH)
endif

help: ## Show this menu
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} \
		/^[a-zA-Z0-9_-]+:.*?##/ { printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2 } \
		/^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) }' $(MAKEFILE_LIST)

##@ Development
dev: ## Full stack — ngrok tunnel + backend + mobile
	bash start.sh

backend: backend/.venv/bin/uvicorn ## Python backend + Convex dev database (installs Python packages if needed)
	cd backend && bash dev.sh

convex: ## Convex only, always the dev database
	cd mobile && CONVEX_DEPLOY_KEY= CONVEX_DEPLOYMENT_TOKEN= CONVEX_DEPLOYMENT=dev:fast-chickadee-600 npx convex dev

mobile: ## Mobile only (Expo with tunnel)
	cd mobile && bash dev.sh

mobile-lan: ## Mobile only (Expo over LAN, no tunnel — use for local recording)
	cd mobile && npx expo start

mobile-usb: ## Mobile over USB cable (adb reverse + localhost, no ngrok) — best for recording
	@ADB=$$(command -v adb || echo $$HOME/Library/Android/sdk/platform-tools/adb); $$ADB reverse tcp:8081 tcp:8081 && echo "✅ USB forward set"
	cd mobile && npx expo start --localhost

android-dev: ## Regenerate android/ and build + install the development app on a connected device (run after a native package or app.json change; Expo Go does not work)
	cd mobile && npx expo prebuild -p android --clean
	cd mobile && npx expo run:android

ios-device: ## Build + install the development app on a paired iPhone, by Wi-Fi or cable (run after a native package or app.json change)
	@bash scripts/utils/ios_device.sh

##@ Setup
install: install-backend install-mobile ## Install all dependencies (backend + mobile)

install-backend: backend/.venv/bin/uvicorn ## Create backend venv and install Python deps

backend/.venv/bin/uvicorn: backend/requirements.txt
	cd backend && python3 -m venv --clear .venv && .venv/bin/python -m pip install -r requirements.txt
	@touch $@

install-mobile: ## Install mobile npm deps
	cd mobile && npm install

##@ Quality
test: ## Run all mobile tests (app + scripts via jest, convex via vitest)
	cd mobile && npx jest
	cd mobile && npx vitest run

lint: ## Lint mobile code
	cd mobile && npx expo lint

##@ Utilities
reset-password: ## Reset a user's password — EMAIL=… PASSWORD=…
	@bash scripts/utils/reset_password.sh "$(EMAIL)" "$(PASSWORD)"

check-user: ## Show a user's Convex state (team_id, etc.) — EMAIL=…
	@bash scripts/utils/check_user.sh "$(EMAIL)"

assign-team: ## Force-assign a user to a team — EMAIL=… CODE=…
	@bash scripts/utils/assign_team.sh "$(EMAIL)" "$(CODE)"

##@ Social media (see social_media/README.md)
screenshot: ## Capture a device screenshot — optional OUT=path/to/file.png
	@bash scripts/utils/screenshot.sh "$(OUT)"

reel-record: ## Record device → frame as 9:16 reel + stamp DAY badge + scaffold post — SLUG=… [DAY=…]
	@bash social_media/scripts/reel-record.sh "$(OUT)"

reel-frame: ## Frame an existing video onto the 9:16 canvas — IN=clip.mp4 [OUT=…] [DAY=…]
	@bash social_media/scripts/reel-frame.sh "$(IN)" "$(OUT)"

##@ Release (Android — local, no EAS Build)
aab: ## Bump the build number, rebuild the signed .aab, then verify it (use after "version code already used")
	cd mobile && bundle exec fastlane bump
	cd mobile && bundle exec fastlane android build
	@$(MAKE) --no-print-directory aab-info

aab-info: ## Show what the .aab on disk actually is — version, signing key, backend URL
	@bash scripts/utils/aab-info.sh

android-build: ## Rebuild the .aab WITHOUT bumping the build number
	cd mobile && bundle exec fastlane android build

android-deploy: ## Build + upload to Play Store internal track (needs play-store-key.json)
	cd mobile && bundle exec fastlane android deploy

release-check: ## Verify the release env won't ship the dev backend
	cd mobile && npm run check-release-env

##@ Maintenance
kill: ## Kill all dev processes and free ports 8000/8081
	@pkill -f "uvicorn" 2>/dev/null || true
	@pkill -f "convex dev" 2>/dev/null || true
	@pkill -f "expo start" 2>/dev/null || true
	@pkill -f "ngrok" 2>/dev/null || true
	@lsof -ti:8000 | xargs kill -9 2>/dev/null || true
	@lsof -ti:8081 | xargs kill -9 2>/dev/null || true
	@echo "Done."

clean: kill ## Kill everything and remove node_modules, venv, caches
	rm -rf mobile/node_modules mobile/.expo
	rm -rf backend/.venv
	rm -f /tmp/ngrok-api.log
