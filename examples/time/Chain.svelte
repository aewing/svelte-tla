<!-- One timer starts another. Whoever begins in between can end after both, although each of them takes less. -->
<script>
	let first = $state(false),
		between = $state(false),
		done = $state(false),
		after = $state(false),
		used = $state(false);
	function start() {
		first = true;
		setTimeout(() => {
			between = true;
			setTimeout(() => (done = true), 200);
		}, 100);
	}
	function begin() {
		used = true;
		setTimeout(() => (after = done), 250);
	}
</script>

<button disabled={first} onclick={start}>Start</button>
<button disabled={!first || between || used} onclick={begin}>Begin</button>
