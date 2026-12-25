<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
	const close = () => (shown = false),
		enter = () => (entered = true),
		move = () => (moved = true);
</script>

<main><button class="u" onmouseenter={enter} onmousemove={move}>u</button>{#if shown}<div class="card" role="presentation" onclick={close}></div>{/if}</main>

<style>
	main{position:absolute;inset:0}
	.card{position:absolute;top:0;left:60px;width:300px;height:200px}
	.u{position:absolute;left:10px;top:20px;width:30px;height:30px}
	.u::after{content:'tip';position:absolute;left:100px;top:40px;width:40px;height:20px}
</style>
