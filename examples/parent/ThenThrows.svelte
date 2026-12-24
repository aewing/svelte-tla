<script>
	// The parent can change a prop and throw in the same call.
	let { save, version } = $props();
	let wrong = $state(false);

	function send() {
		const sent = version;
		try {
			save(sent).catch(() => {});
		} catch {
			if (sent !== version) wrong = true;
		}
	}
</script>

<button onclick={send}>save</button>
