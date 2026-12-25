<script>
	let shown = $state(true), hot = $state(false);
</script>

<button class:gone={!shown} onclick={() => (shown = false)} onmouseenter={() => (hot = true)} onmouseleave={() => (hot = false)}>card</button>

<style>
	button { width: 300px; height: 200px; }
	.gone { display: none; }
</style>
