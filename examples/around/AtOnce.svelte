<script>
	// If the answer is there already, `sending` stays true.
	let { send } = $props();
	let sending = $state(false),
		sent = $state(false);

	function go() {
		send().then(() => {
			sending = false;
			sent = true;
		});
		Promise.resolve().then(() => (sending = true));
	}
</script>

<button onclick={go} disabled={sending || sent}>{sending ? 'wait' : 'send'}</button>
