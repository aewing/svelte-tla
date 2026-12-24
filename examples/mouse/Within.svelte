<script>
	// Something covers the button until something in the room has the focus.
	let paid = $state(false);
</script>

<div class="room">
	<button onclick={() => (paid = true)}>pay</button>
	<div class="cover"></div>
	<input />
</div>

<style>
	.room {
		position: relative;
		width: 300px;
		height: 40px;
		padding: 20px;
	}
	.cover {
		position: absolute;
		inset: 20px auto auto 20px;
		width: 50px;
		height: 25px;
		background: white;
	}
	.room:focus-within .cover {
		display: none;
	}
</style>
