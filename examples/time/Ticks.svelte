<!-- In two and a half seconds a clock ticks two or three times. It depends on when they begin. -->
<script>
	let ticks = $state(0),
		three = $state(false),
		used = $state(false);
	$effect(() => {
		const id = setInterval(() => (ticks = (ticks + 1) % 4), 1000);
		return () => clearInterval(id);
	});
	function begin() {
		used = true;
		const from = ticks;
		setTimeout(() => {
			if ((ticks - from + 4) % 4 === 3) three = true;
		}, 2500);
	}
</script>

<button disabled={used} onclick={begin}>Begin</button>
{ticks}
