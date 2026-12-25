<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
	const close = () => (shown = false),
		enter = () => (entered = true),
		move = () => (moved = true);
</script>
<div class="a">a</div>
<button class="u" onmouseenter={enter} onmousemove={move}>u</button>{#if shown}<button class="card" onmouseenter={close}>card</button>{/if}

<style>
	.card{position:absolute;top:0;left:0;width:300px;height:200px}
	.a{position:absolute;left:140px;top:90px;width:20px;height:20px}
	.u{position:absolute;left:20px;top:20px;width:80px;height:40px}
</style>
