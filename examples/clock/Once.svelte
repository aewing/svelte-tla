<script>
	let { send } = $props();
	let sent;
	function click() {
		if (sent !== undefined) return;
		sent = Date.now();
		send();
	}
</script>

<button onclick={click}>send</button>
