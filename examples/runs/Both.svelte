<script>
	// One call waits while another one is made again and again.
	let { save } = $props();
	let first = $state(false),
		n = $state(0);
	save('first').then(() => (first = true));
	async function again() {
		for (;;) {
			await save('again');
			n = 1 - n;
		}
	}
	again();
</script>

<p>{first} {n}</p>
