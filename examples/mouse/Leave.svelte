<script>
	// The mouse can leave a button that was never pressed.
	let pressed = false, found = $state(false);
</script>
<button onmouseleave={() => { if (!pressed) found = true; }} onmousedown={() => (pressed = true)}>a</button><button>b</button>
