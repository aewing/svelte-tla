<script>
	// It asks again as often as that fails, so it can go on like that for ever.
	let { load } = $props();
	let found = $state(null);
	async function look() {
		for (;;)
			try {
				found = await load();
				return;
			} catch {}
	}
	look();
</script>

<p>{found}</p>
