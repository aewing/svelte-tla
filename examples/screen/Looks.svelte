<!-- Only the looks depend on the screen, so one is enough. -->
<script>
	let n = $state(0);
</script>

<button disabled={n > 0} onclick={() => n++}>{n}</button>

<style>
	@media (max-width: 600px) {
		button {
			color: red;
		}
	}
	@media (prefers-color-scheme: dark) {
		button {
			background: black;
		}
	}
</style>
