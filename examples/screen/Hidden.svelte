<!-- The second button is there on small screens only. -->
<script>
	let n = $state(0);
</script>

<button disabled={n > 0} onclick={() => n++}>one</button>
<button class="more" onclick={() => (n = 2)}>two</button>

<style>
	.more {
		display: none;
	}
	@media (max-width: 600px) {
		.more {
			display: block;
		}
	}
</style>
