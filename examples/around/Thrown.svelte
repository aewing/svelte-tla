<script>
	// `busy` stays true if the parent throws and does not answer.
	let { save } = $props();
	let busy = $state(false);

	function go() {
		busy = true;
		try {
			save().finally(() => (busy = false));
		} catch {
			// Nothing was sent.
		}
	}
</script>

<button onclick={go} disabled={busy}>save</button>
