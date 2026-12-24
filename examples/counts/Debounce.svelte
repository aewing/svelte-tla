<script>
	// Each click starts the wait again. The numbers of the timers only go up.
	let rows = $state(['a', 'b']),
		saved = $state(false);
</script>

{#each rows.map((name) => ({ name, timer: 0 })) as row}
	<button
		onclick={() => {
			clearTimeout(row.timer);
			row.timer = setTimeout(() => (saved = true), 10);
		}}>{row.name}</button
	>
{/each}
<p>{saved}</p>
