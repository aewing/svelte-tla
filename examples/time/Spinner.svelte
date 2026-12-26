<!-- What only looks different adds no states: here a spinner turns for as long as it waits. -->
<script>
	let waits = $state(false),
		done = $state(false);
	function load() {
		waits = true;
		done = false;
		setTimeout(() => {
			waits = false;
			done = true;
		}, 1000);
	}
</script>

<button disabled={waits} onclick={load}>Load</button>
{#if waits}<i>…</i>{/if}

<style>
	i {
		animation: turn 1s linear infinite;
	}
	button {
		transition: opacity 0.2s;
	}
	button:disabled {
		opacity: 0.5;
	}
	@keyframes turn {
		to {
			transform: rotate(1turn);
		}
	}
</style>
