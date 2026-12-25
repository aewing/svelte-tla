<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
</script>

<main style="position: absolute; inset: 0">
	<button style="position: absolute; left: 80px; top: 103px; width: 16px; height: 12px; padding: 0" aria-label="help" onmouseenter={() => (entered = true)} onmousemove={() => (moved = true)}></button>
	{#if shown}<div role="presentation" style="position: fixed; inset: 0" onclick={() => (shown = false)}></div>{/if}
</main>
