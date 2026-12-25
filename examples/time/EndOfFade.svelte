<!-- To wait for the end of an animation is one step, however long it is. -->
<script>
	let away = $state(false),
		ended = $state(false);
</script>

<button class:away onclick={() => (away = true)} onanimationend={() => (ended = true)}>Close</button>

<style>
	.away {
		animation: out 0.2s forwards;
	}
	@keyframes out {
		to {
			opacity: 0;
		}
	}
</style>
