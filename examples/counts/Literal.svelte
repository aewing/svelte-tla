<script>
	// The count itself matters, but only up to 4.
	let { next } = $props();
	let count = 0,
		what = $state('few');
	async function go() {
		for (;;) {
			if ((await next()) === 'again') count = 0;
			else count++;
			what = count === 4 ? 'four' : count > 4 ? 'many' : 'few';
		}
	}
	go();
</script>

<p>{what}</p>
