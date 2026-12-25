<script>
	let open = $state(false), shown = $state(true);
</script>
<div role="group" onmouseenter={() => (open = true)} onmouseleave={() => (open = false)}>
	{#if shown}<button onclick={() => (shown = false)}>Close</button>{/if}
	{#if open}<span role="tooltip">Help</span>{/if}
</div>
