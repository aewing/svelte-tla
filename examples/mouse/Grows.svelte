<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
</script>

<button style="position: absolute; top: 60px; width: 200px; height: 40px" onmouseenter={() => (entered = true)} onmousemove={() => (moved = true)}>under</button>
{#if shown}<button class="card" onclick={() => (shown = false)}>card</button>{/if}

<style>
	.card { position: absolute; top: 0; width: 200px; height: 30px; }
	.card:hover { height: 100px; }
</style>
