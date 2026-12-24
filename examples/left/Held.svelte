<script>
	// Nobody listens for the halves of a click at first. Then an answer can come between them.
	let { next } = $props();
	let held = false,
		found = $state(false);
	async function go() {
		await next();
		addEventListener('mousedown', () => (held = true));
		addEventListener('mouseup', () => (held = false));
		await next();
		found = held;
	}
	go();
</script>

<button>a</button>
{#if found}<p>it came in between</p>{/if}
