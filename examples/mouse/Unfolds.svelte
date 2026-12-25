<script>
	let shown = $state(true), entered = $state(false), moved = $state(false);
	const close = () => (shown = false),
		enter = () => (entered = true),
		move = () => (moved = true);
</script>

<main><div class="a">first</div><button class="u" onmouseenter={enter} onmousemove={move}>second</button>{#if shown}<div class="card" role="presentation" onclick={close}></div>{/if}</main>

<style>
	main{position:absolute;inset:0}
	.card{position:absolute;top:0;left:0;width:300px;height:200px}
	.a{height:120px;width:300px}
	.a:hover{height:200px}
	.u{display:block;height:80px;width:300px}
</style>
