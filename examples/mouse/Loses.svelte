<script>
	// Something covers the button until the field beside it has the focus. But to press the button takes the focus away, so the
	// cover is back before the click.
	let paid = $state(false);
</script>

<input />
<div class="room">
	<button onclick={() => (paid = true)}>pay</button>
	<div class="cover"></div>
</div>

<style>
	.room {
		position: relative;
		width: 100px;
		height: 40px;
		padding: 20px;
	}
	.cover {
		position: absolute;
		inset: 20px;
		background: white;
	}
	input:focus + .room .cover {
		display: none;
	}
</style>
