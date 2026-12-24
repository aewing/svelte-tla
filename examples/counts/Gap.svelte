<script>
	// Two numbers that only grow. What is shown depends on how far one is ahead, up to 3.
	let { next } = $props();
	let a = 0,
		b = 0,
		far = $state(false);
	async function go() {
		for (;;) {
			if ((await next()) === 'a') a++;
			else b++;
			far = a > b + 2;
		}
	}
	go();
</script>

{#if far}<p>far</p>{/if}
