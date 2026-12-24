<script>
	// Remembers only one change of its two props at a time.
	let { page, size } = $props();
	let skipped = $state(false);
	let known = { page, size };

	$effect(() => {
		if (page !== known.page && size !== known.size) skipped = true;
		known = { page, size };
	});
</script>

<p>{page} {size}</p>
