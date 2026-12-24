<script>
	// Nobody compares the two until they are asked to. States seen before that were taken for the same.
	let { next } = $props();
	let count = 0,
		mark = 0,
		what = $state('');
	async function go() {
		for (;;) {
			const how = await next();
			what = '';
			if (how === 'mark') mark = count;
			else if (how === 'count') count++;
			else what = count > mark + 1 ? 'ahead' : 'near';
		}
	}
	go();
</script>

<p>{what}</p>
