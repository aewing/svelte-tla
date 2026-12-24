<script>
	// Something covers the button until the box is checked. The markup stays the same.
	let off = $state(false),
		paid = $state(false);
</script>

<input type="checkbox" bind:checked={off} />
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
	input:checked + .room .cover {
		display: none;
	}
</style>
