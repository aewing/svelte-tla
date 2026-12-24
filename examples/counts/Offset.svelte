<script>
	// A mark is kept a little above the count, while the count goes on.
	let { next } = $props();
	let count = 0,
		mark = 0,
		past = $state(false);
	async function go() {
		for (;;) {
			if ((await next()) === 'mark') mark = count + 3;
			else count++;
			past = count > mark;
		}
	}
	go();
</script>

{#if past}<p>past</p>{/if}
