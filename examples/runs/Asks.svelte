<script>
	// Asks in each microtask whether the answer is there. So the task never ends, and no answer can come.
	let { load } = $props();
	let done = $state(false);
	async function look() {
		let ready = false;
		load().then(() => (ready = true));
		while (!ready) await null;
		done = true;
	}
	look();
</script>

<p>{done}</p>
