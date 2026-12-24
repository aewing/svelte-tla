<script>
	let { save } = $props();
	let a = $state(false),
		b = $state(false);
	save(1).then(() => (a = true));
	save(2).then(() => (b = true));
</script>

<p>{a} {b}</p>
