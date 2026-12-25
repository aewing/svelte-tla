<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
	const close = () => (shown = false),
		enter = () => (entered = true),
		move = () => (moved = true);
</script>

<main><button class="u" onmouseenter={enter} onmousemove={move}>u</button>{#if shown}<div class="back" role="presentation" onclick={close}></div>{/if}</main>

<style>
	main{position:absolute;inset:0}
	.u{position:absolute;top:300px;left:100px;width:100px;height:40px}
	.back{position:fixed;inset:0}
</style>
