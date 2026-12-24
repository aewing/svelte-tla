<script>
	// Something covers the button until a class of the root element says that it is open.
	let paid = $state(false);
</script>

<button onclick={() => document.documentElement.classList.add('open')}>open</button>
<div class="room">
	<button onclick={() => (paid = true)}>pay</button>
	<div class="cover"></div>
</div>

<style>
	.room {
		position: relative;
		width: 100px;
		height: 40px;
	}
	.cover {
		position: absolute;
		inset: 0;
		background: white;
	}
	:global(html.open) .cover {
		display: none;
	}
</style>
