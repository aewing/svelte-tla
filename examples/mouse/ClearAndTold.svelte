<script>
	let shown = $state(true), preview = $state(false), timer;

	const enter = () => { if (!shown) timer = setTimeout(() => (preview = true), 500); };
	const stop = () => clearTimeout(timer);
	const close = () => { shown = false; };
</script>

<svelte:window onmousemove={stop} onmousedown={stop} onmouseup={stop} />

<main>
	<button class="under" onmouseenter={enter}>under</button>
	<button class="card" class:clear={!shown} onclick={close}>card</button>
	<p>{shown ? 'open' : 'closed'}</p>
</main>

<style>
	main { position: absolute; inset: 0; }
	button { position: absolute; top: 0; left: 0; width: 300px; height: 200px; }
	.card { z-index: 1; }
	.clear { visibility: hidden; }
	p { margin-top: 220px; }
</style>
