<script>
	let rows = $state(['a', 'b']), entered = $state(false), moved = $state(false);
	const swap = () => { rows = [rows[1], rows[0]]; entered = moved = false; };
</script>
<svelte:window onmousemove={() => (moved = true)} />
{#each rows as row (row)}
	<button style="display:block;width:300px;height:80px" onmousedown={swap} onmouseenter={() => (entered = true)}>{row}</button>
{/each}
