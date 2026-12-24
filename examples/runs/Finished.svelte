<script>
	// An answer that comes late takes back what was done.
	let { save } = $props();
	let status = $state('idle');
	async function click() {
		status = 'sending';
		try {
			await save();
			status = 'done';
		} catch {
			status = 'failed';
		}
	}
</script>

<button onclick={click}>save</button><p>{status}</p>
