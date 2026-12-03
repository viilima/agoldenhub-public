#!/usr/bin/env bash
# Builds an aGolden Android app, starts it in an emulator (or on the device adb sees) and checks that it runs.
# The dev shell puts it on PATH as `try-app` (docs/android-testing.md); run it anywhere inside the repo:
#   try-app                  # a menu: pick an app (any folder with apps/<app>/android), or stop the emulator
#   try-app golden-timer     # that app, no menu
#   try-app --stop           # shut the emulator down
# What it leaves in apps/<app>/android/app/build/try/: screen.png, logcat.txt (the app's process), console.txt (the
# page's console messages from the WebView). Exits 1 when the APK doesn't build, install or keep running.
# The page itself is checked by the page's own tests; this proves the shell loads it on a real Android.
set -euo pipefail

AVD=agolden-34
# the emulator's console port (adb takes the next one): TRY_PORT=5584 when something else holds 5554/5555
PORT="${TRY_PORT:-5554}"
IMAGE="system-images;android-34;google_apis;x86_64"
STOP="stop the emulator"

: "${ANDROID_HOME:?run this inside: nix develop ./nix/android}"
# every path below is from the repo root (or the worktree's)
cd "$(git rev-parse --show-toplevel)"

app="${1:-}"
if [[ -z "$app" ]]; then
	[[ -t 0 && -t 1 ]] || { echo "usage: try-app [<app folder under apps/, e.g. golden-timer> | --stop]" >&2; exit 2; }
	mapfile -t apps < <(find apps -mindepth 2 -maxdepth 2 -type d -name android | cut -d/ -f2 | sort)
	((${#apps[@]})) || { echo "no apps/*/android here" >&2; exit 2; }
	# Esc or Ctrl-C: gum exits non-zero with nothing chosen, so nothing runs
	app="$(gum choose --header "Try which app on Android?" "${apps[@]}" "$STOP")" || exit 0
	[[ "$app" == "$STOP" ]] && app=--stop
fi

if [[ "$app" == "--stop" ]]; then
	adb emu kill 2>/dev/null || true
	exit 0
fi
# also take the folder as a path (apps/golden-timer, ./apps/golden-timer/): keep only its name
app="${app%/}"
app="${app##*/}"
android="apps/$app/android"
[[ -d "$android" ]] || { echo "no $android" >&2; exit 2; }
out="$android/app/build/try"
mkdir -p "$out"

# 0. workspaces linked: after a pull or merge that adds a workspace (or changes the lockfile), node_modules lacks
#    its link and the page build can't resolve it (`failed to resolve import "@agoldenhub/…"`)
if [[ ! -e "node_modules/@agoldenhub/$app-svelte-app" || package-lock.json -nt node_modules/.package-lock.json ]]; then
	echo "node_modules is older than package-lock.json: npm install"
	npm install --no-audit --no-fund
fi

# 1. the page, then a debug APK (signed with the SDK's debug key: no release keystore needed)
npx turbo run build --filter="@agoldenhub/$app-svelte-app" --output-logs=errors-only
gradle -p "$android" --quiet :app:assembleDebug
apk="$(find "$android/app/build/outputs/apk/debug" -name '*.apk' | head -1)"
appid="$(sed -nE "s/^\s*applicationId\s+'([^']+)'.*/\1/p" "$android/app/build.gradle" | head -1)"
echo "built $apk ($appid)"

# 2. a device: ANDROID_SERIAL if set, else the one device adb sees, else our emulator (created once, in
#    ~/.android/avd, on console port $PORT so its serial is always emulator-$PORT)
if [[ -z "${ANDROID_SERIAL:-}" ]]; then
	mapfile -t devices < <(adb devices | awk 'NR > 1 && $2 == "device" { print $1 }')
	if ((${#devices[@]} > 1)); then
		echo "several devices: set ANDROID_SERIAL to one of: ${devices[*]}" >&2
		exit 2
	fi
	export ANDROID_SERIAL="${devices[0]:-emulator-$PORT}"
fi
if [[ "$(adb get-state 2>/dev/null)" != device ]]; then
	if ! avdmanager list avd -c | grep -qx "$AVD"; then
		echo no | avdmanager create avd -n "$AVD" -k "$IMAGE" -d pixel_5 >/dev/null
	fi
	if ! pgrep -f "qemu-system.*-avd $AVD" >/dev/null; then
		# headless, software GPU (works without a desktop GL driver), 2 GB of memory; it keeps running for the next try
		nohup emulator -avd "$AVD" -port "$PORT" -no-window -no-audio -no-boot-anim -no-snapshot-save \
			-gpu swiftshader_indirect -memory 2048 >"$out/emulator.log" 2>&1 &
		echo "starting the emulator (first boot takes a minute or two)…"
	fi
	adb wait-for-device
	until [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do sleep 2; done
fi
echo "device: $ANDROID_SERIAL"

# 3. install over any earlier copy, start it, give the page time to load
adb install -r "$apk" >/dev/null
adb logcat -c
adb shell monkey -p "$appid" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 8

# 4. what happened
pid="$(adb shell pidof "$appid" | tr -d '\r' || true)"
adb exec-out screencap -p >"$out/screen.png"
adb logcat -d -v brief >"$out/logcat-all.txt"
grep -E "\b$pid\b|AndroidRuntime" "$out/logcat-all.txt" >"$out/logcat.txt" || true
grep -E 'chromium.*(CONSOLE|Console)|I/chromium' "$out/logcat-all.txt" >"$out/console.txt" || true
if [[ -z "$pid" ]] || grep -q 'FATAL EXCEPTION' "$out/logcat.txt"; then
	echo "FAILED: $appid is not running; see $out/logcat.txt" >&2
	exit 1
fi
echo "OK: $appid runs (pid $pid). Screenshot $out/screen.png, page console $out/console.txt"
