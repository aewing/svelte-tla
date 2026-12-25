<script>
	let shown = $state(true), there = $state(true), preview = $state(false), timer;

	const enter = () => { if (!shown) timer = setTimeout(() => (preview = true), 500); };
	const stop = () => clearTimeout(timer);
	const close = () => { shown = false; setTimeout(() => (there = false), 300); };
</script>

<svelte:window onmousemove={stop} onmousedown={stop} onmouseup={stop} />

<main>
	<button class="under" onmouseenter={enter}>under</button>
	{#if there}<button class="card" class:clear={!shown} onclick={close}>card</button>{/if}
</main>

<style>
	main { position: absolute; inset: 0; }
	button { position: absolute; top: 0; left: 0; width: 300px; height: 200px; }
	.card { z-index: 1; }
	.clear { visibility: hidden; }
</style>
