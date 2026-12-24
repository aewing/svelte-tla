<script>
	// A dialog says that it was closed in a task of its own. A click may come before that.
	let dialog,
		shut = $state(false),
		bad = $state(false);
	const click = () => {
		if (dialog.open) dialog.close();
		else if (!shut) bad = true;
	};
</script>

<dialog open bind:this={dialog} onclose={() => (shut = true)}>text</dialog>
<button onclick={click}>close</button>
