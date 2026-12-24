<script>
	// Only a click before the answer leaves the mouse on the button.
	let { next } = $props();
	let found = $state(false);
	next().then(() => {
		found = document.querySelector('button').matches(':hover');
	});
</script>

<button>a</button>
{#if found}<p>the mouse is there</p>{/if}
