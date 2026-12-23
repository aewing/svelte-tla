#!/usr/bin/env bash
# Runs one part of the web platform tests in one browser and writes the runner's report.
# run-browser.sh BROWSER PART PARTS SUITE OUT
set -euo pipefail
browser=$1 part=$2 parts=$3 suite=$4 out=$5 root=$PWD
mkdir -p "$out"
tests=$(node --input-type=module -e "import { folders } from './gates/page/folders.mjs'; console.log([...new Set(Object.values(folders).flat())].sort().filter((f, _, all) => !all.some((g) => f.startsWith(g + '/'))).join(' '))")
options=(--yes --no-pause --no-manifest-download --test-types testharness --chunk-type hash --this-chunk "$part" --total-chunks "$parts"
	--no-fail-on-unexpected --no-restart-on-unexpected --log-wptreport "$out/report.json" --log-mach - --log-mach-level warning)
tool() { node "$root/toolchain/get.mjs" "$1"; }
case $browser in
	# Ubuntu keeps programs from making the sandbox that Chrome needs.
	chrome) sudo sysctl -q -w kernel.apparmor_restrict_unprivileged_userns=0; options+=(--channel stable --headless --processes 4 --binary "$(tool chrome)/chrome-linux64/chrome" --webdriver-binary "$(tool chromedriver)/chromedriver-linux64/chromedriver") ;;
	firefox) options+=(--channel stable --headless --processes 4 --binary "$(tool firefox)/firefox/firefox") ;;
	safari) sudo safaridriver --enable; export SYSTEM_VERSION_COMPAT=0; options+=(--channel stable --kill-safari) ;;
esac
cd "$suite"
./wpt make-hosts-file | sudo tee -a /etc/hosts > /dev/null
./wpt manifest --no-download
# shellcheck disable=SC2086
./wpt run "${options[@]}" "$browser" $tests
