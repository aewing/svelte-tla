<script>
	// Two waits in a row are never over before one that began with them and takes as long as both.
	const wait = (ms) => new Promise((done) => setTimeout(done, ms));
	let going = $state(false);
	let done = $state(false);
	let early = $state(false);
	async function go() {
		going = true;
		setTimeout(() => (early = done), 300);
		await wait(100);
		await wait(200);
		done = true;
	}
</script>

<button disabled={going} onclick={go}>go</button>
