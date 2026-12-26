<script>
	// Timers of no time that start one another take 4 ms each after the fifth.
	let late = $state(false),
		slow = $state(false),
		going = $state(false);
	function step(left) {
		if (left > 0) setTimeout(() => step(left - 1), 0);
		else if (late) slow = true;
	}
	function go() {
		going = true;
		setTimeout(() => (late = true), 12);
		step(20);
	}
</script>

<button disabled={going} onclick={go}>Go</button>
