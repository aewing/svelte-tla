<script>
	// While `note` runs, the parent answers `load` and then changes `user`. What waits for the answer comes before the effect.
	let { user, load, note } = $props();
	let shown,
		moved = false,
		late = $state(false);
	$effect(() => {
		shown = user;
		moved = false;
	});
	async function start() {
		await load();
		if (moved && shown !== user) late = true;
	}
	function tell() {
		const before = user;
		note();
		if (user !== before) moved = true;
	}
</script>

<button onclick={start}>load</button>
<button onclick={tell}>note</button>
