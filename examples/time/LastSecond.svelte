<script>
	// Whoever counts to zero in three rounds never sees the last second.
	let left = $state(3),
		going = $state(false),
		missed = $state(false);
	function go() {
		going = true;
		setInterval(() => left--, 1000);
		setTimeout(() => {
			if (left === 0) missed = true;
		}, 3000);
	}
</script>

<button disabled={going} onclick={go}>{left}</button>
