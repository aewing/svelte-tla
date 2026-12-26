<script>
	// A timer of no time at all can come before a message that was sent after it was started.
	let going = $state(false);
	let ran = $state(false);
	let late = $state(false);
	function go() {
		going = true;
		setTimeout(() => (ran = true), 0);
		const { port1, port2 } = new MessageChannel();
		port1.onmessage = () => (late = ran);
		port2.postMessage('now');
	}
</script>

<button disabled={going} onclick={go}>go</button>
