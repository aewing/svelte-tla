<!-- At first the card is too small to be clicked, and a moment later it is not. -->
<script>
	let open = $state(false),
		deleted = $state(false);
</script>

<button onclick={() => (open = true)}>Open</button>
{#if open}<div><button onclick={() => (deleted = true)}>Delete</button></div>{/if}

<style>
	div {
		animation: pop 0.3s;
	}
	@keyframes pop {
		from {
			transform: scale(0);
		}
	}
</style>
