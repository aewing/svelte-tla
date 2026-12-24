<script>
	// Tab does not lead to the button. But who clicks it can press Enter after that, and then no pointer goes down.
	let n = 0,
		twice = $state(false);
	function click() {
		n += 1;
		if (n > 1) twice = true;
	}
</script>

<button tabindex="-1" onpointerdown={() => (n = 0)} onclick={click}>save</button>
