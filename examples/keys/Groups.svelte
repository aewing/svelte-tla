<script>
	// Somebody clicked before two dialogs came. So Escape closes only the last one.
	let first,
		last,
		begun = $state(false),
		shut = $state('');
	const go = () => {
		begun = true;
		setTimeout(() => first.show(), 20);
		setTimeout(() => last.show(), 40);
	};
	const hears = (name) => (e) => {
		if (e.newState === 'closed') shut += name;
	};
</script>

<button onclick={go} disabled={begun}>go</button>
<dialog closedby="closerequest" bind:this={first} onbeforetoggle={hears('a')}>first</dialog>
<dialog closedby="closerequest" bind:this={last} onbeforetoggle={hears('b')}>last</dialog>
