#!/bin/sh
# Produces every proof in section 3.6 of the design and checks each one with Ethos.
# Usage: check.sh ETHOS CPC_DIR, with cvc5 1.5.0 importable from python3.
set -eu
ethos=$1
cpc=$2
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$here"/*.py "$here"/*.cpc "$here"/*.smt2 "$work"
cd "$work"
failed=0

# expect NAME WANTED COMMAND...: the last line of output must contain WANTED. Ethos stops with an
# abort when it rejects a proof, and some shells add a line about that, which is ignored.
expect() {
	name=$1 wanted=$2
	shift 2
	got=$("$@" 2>&1 | grep -v -e '^$' -e 'Aborted' | tail -1) || true
	case $got in
	*"$wanted"*) echo "ok    $name: $wanted" ;;
	*) echo "FAIL  $name: wanted '$wanted', got '$got'"; failed=1 ;;
	esac
}

check() { "$ethos" --require-proof-of-false --include="$cpc/Cpc.eo" "$@"; }

python3 prove.py | tee prove.txt
if grep -q '^DIFF' prove.txt; then echo 'FAIL  a solver answer changed'; failed=1; fi
python3 prove_init.py
expect 'any maximum has a counterexample' 'sat m=0' sh -c 'python3 prove_init.py | head -1'

for p in start_maximum_at_least_1 more less; do
	expect "$p, against its problem" correct check --reference="$p.smt2" "$p.cpc"
done
expect 'forged certificate, on its own' correct check forged.cpc
expect 'forged certificate, against the problem' 'not part of the referenced assertions' check --reference=problem.smt2 forged.cpc

# emit.py names files after the length of each claim. Strip the outer parentheses.
python3 emit.py >/dev/null
for f in pf_*.eo; do sed '1{/^($/d}; ${/^)$/d}' "$f" >"${f%.eo}.cpc"; done
expect 'whole numbers' correct check pf_34.cpc
expect 'strings and whole numbers' correct check pf_35.cpc
expect 'floating point' incomplete check --include="$cpc/expert/CpcExpert.eo" pf_27.cpc
exit $failed
