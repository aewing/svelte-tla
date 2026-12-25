<script>
	// These two waits began first. A few milliseconds of work before the other timer, and they are over before it.
	let going = $state(false);
	let done = $state(false);
	let early = $state(false);
	function go() {
		going = true;
		setTimeout(() => setTimeout(() => (done = true), 200), 100);
		setTimeout(() => (early = done), 300);
	}
</script>

<button disabled={going} onclick={go}>go</button>
