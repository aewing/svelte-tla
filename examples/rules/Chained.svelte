<script>
	let { save } = $props();
	let n = $state(0);
	(async () => {
		await save('a');
		n = 1;
		await save('b');
		n = 2;
	})();
</script>

<p>{n}</p>
