<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
</script>

<main>
	<button class="under" onmouseenter={() => (entered = true)} onmousemove={() => (moved = true)}>under</button>
	<div class:skipped={!shown}><button class="card" onclick={() => (shown = false)}>card</button></div>
</main>

<style>
	main { position: absolute; inset: 0; }
	button { position: absolute; top: 0; left: 0; width: 300px; height: 200px; }
	.card { z-index: 1; }
	.skipped { content-visibility: hidden; }
</style>
