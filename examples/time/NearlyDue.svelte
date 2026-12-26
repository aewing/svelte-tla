<script>
	// Browsers are a few milliseconds late with long timers, and not with short ones.
	let ready = $state(false),
		tooSoon = $state(false),
		going = $state(false);
	function go() {
		going = true;
		let round = 0;
		setTimeout(() => (ready = true), 35);
		const rounds = setInterval(() => {
			if (++round < 4) return;
			clearInterval(rounds);
			if (!ready) tooSoon = true;
		}, 10);
	}
</script>

<button disabled={going} onclick={go}>Go</button>
