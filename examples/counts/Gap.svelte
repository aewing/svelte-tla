<script>
	// A count goes on from where it was marked. What is shown depends on how far it is ahead, up to 3.
	let { next } = $props();
	let count = 0,
		mark = 0,
		far = $state(false);
	async function go() {
		for (;;) {
			if ((await next()) === 'mark') mark = count;
			else count++;
			far = count > mark + 2;
		}
	}
	go();
</script>

{#if far}<p>far</p>{/if}
