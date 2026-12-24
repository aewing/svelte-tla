<script>
	// The remainder needs the number itself, so the search has to keep it.
	let { next } = $props();
	let count = 0,
		third = $state(false);
	async function go() {
		for (;;) {
			await next();
			count++;
			third = count % 3 === 0;
			if (count % 6 === 0) count = 0;
		}
	}
	go();
</script>

{#if third}<p>third</p>{/if}
