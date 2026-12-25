<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
</script>

<button style="position: absolute; top: 0; left: 200px; width: 60px; height: 30px" onmouseenter={() => (entered = true)} onmousemove={() => (moved = true)}>under</button>
{#if shown}<div role="presentation" style="position: absolute; top: 0; left: 0; width: 20px; height: 30px; white-space: nowrap" onclick={() => (shown = false)}>a long text that is much wider than its element is</div>{/if}
