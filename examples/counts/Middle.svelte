<script>
	// The oldest and the newest move apart while one between them is kept.
	let { next } = $props();
	let count = 0,
		first = 0,
		kept = 0,
		what = $state('');
	async function go() {
		for (;;) {
			const how = await next();
			what = '';
			if (how === 'count') count++;
			else if (how === 'keep') kept = count;
			else if (how === 'first') first = kept - 1;
			else what = kept - 2 > first ? 'apart' : count === kept ? 'even' : 'near';
		}
	}
	go();
</script>

<p>{what}</p>
