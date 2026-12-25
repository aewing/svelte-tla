<script>
	let rows = $state(['a', 'b']), left = $state(false), moved = $state(false);
	const swap = () => { rows = [rows[1], rows[0]]; moved = left = false; };
</script>
<svelte:window onmousemove={() => (moved = true)} />
{#each rows as row (row)}
	<button style="display:block;width:300px;height:80px" onclick={swap} onmouseleave={() => (left = true)}>{row}</button>
{/each}
