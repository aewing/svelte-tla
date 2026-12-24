<script>
	// The time goes on while the timer runs, and no page has to follow it.
	const { now } = Date;
	let n = $state(0);
	const at = $derived(`${n} ${new Date().getTime() % 7}`);
	setTimeout(() => (n = 1), 2000);
</script>

<button onclick={() => (n = 0)}>{now() % 7}</button>
<p>{at}</p>
