<script>
	// Three seconds are counted down, and then it starts. The third round comes just before the end of three seconds.
	let left = $state(3),
		going = $state(false),
		early = $state(false),
		started = $state(false);
	function go() {
		going = true;
		const rounds = setInterval(() => {
			left--;
			if (left === 0) clearInterval(rounds);
		}, 1000);
		setTimeout(() => {
			started = true;
			if (left > 0) early = true;
		}, 3000);
	}
</script>

<button disabled={going} onclick={go}>{started ? 'Go!' : left}</button>
