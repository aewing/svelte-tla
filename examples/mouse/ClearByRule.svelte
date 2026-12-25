<script>
	let shown = $state(true), preview = $state(false), changed = false, sheet, timer;

	const enter = () => { if (changed) timer = setTimeout(() => (preview = true), 500); };
	const stop = () => clearTimeout(timer);
	const close = () => {
		shown = false;
		setTimeout(() => { changed = true; sheet.sheet.insertRule('p { height: 90px; }'); }, 300);
	};
</script>

<svelte:window onmousemove={stop} onmousedown={stop} onmouseup={stop} />

<main>
	<button class="under" onmouseenter={enter}>under</button>
	<button class="card" class:clear={!shown} onclick={close}>card</button>
	<p>text</p>
	<svelte:element this={'style'} bind:this={sheet}></svelte:element>
</main>

<style>
	main { position: absolute; inset: 0; }
	button { position: absolute; top: 0; left: 0; width: 300px; height: 200px; }
	.card { z-index: 1; }
	.clear { visibility: hidden; }
	p { margin-top: 220px; }
</style>
