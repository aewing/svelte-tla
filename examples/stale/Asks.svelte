<script>
	// The title asks for the time behind a getter. The timer changes another block.
	const clock = {
		get second() {
			return Math.floor(performance.now() / 1000);
		}
	};
	let ready = $state(false);
	setTimeout(() => (ready = true), 3000);
</script>

<p title={clock.second}>{clock.second}</p>
{#if ready}<b>ready</b>{/if}
