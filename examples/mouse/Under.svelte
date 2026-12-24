<script>
	// Something covers the button until the mouse is in the room.
	let paid = $state(false);
</script>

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
	.room:hover .cover {
		display: none;
	}
</style>
