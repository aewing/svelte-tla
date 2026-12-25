<script>
	// One key is written here and the other is counted. Both stay, and nobody looks for either of them.
	let clicks = 1;
	let added = $state(false);
	let lost = $state(false);
	const seen = new Map([[1, 'first']]);
	function add() {
		added = true;
		seen.set(++clicks, 'later');
	}
</script>

<button disabled={added} onclick={add}>add</button>
<button disabled={!added} onclick={() => (lost = seen.size !== 2)}>count</button>
