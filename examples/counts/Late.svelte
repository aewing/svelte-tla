<script>
	// Nobody compares the two until they are asked to. States seen before that were taken for the same.
	let { next } = $props();
	let a = 0,
		b = 0,
		what = $state('');
	async function go() {
		for (;;) {
			const how = await next();
			what = '';
			if (how === 'a') a++;
			else if (how === 'b') b++;
			else what = a > b + 1 ? 'ahead' : 'near';
		}
	}
	go();
</script>

<p>{what}</p>
