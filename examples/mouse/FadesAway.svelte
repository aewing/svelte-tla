<script>
	let shown = $state(true), moved = $state(false), told = $state(false);
	const stop = () => { if (!shown) moved = true; };
</script>

<svelte:window onmousemove={stop} onmousedown={stop} onmouseup={stop} />

<main>
	<button class="under" onmouseenter={() => (told = !shown && !moved)}>under</button>
	<button class="card" class:out={!shown} onclick={() => (shown = false)}>card</button>
</main>

<style>
	main { position: absolute; inset: 0; }
	button { position: absolute; top: 0; left: 0; width: 300px; height: 200px; }
	.card { z-index: 1; }
	.out { animation: out 0.2s forwards; }
	@keyframes out { to { visibility: hidden; } }
</style>
