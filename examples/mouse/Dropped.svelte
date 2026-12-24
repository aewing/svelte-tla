<script>
	// The mouse can be pressed on one button and let go on another, and nobody hears a click.
	let a = false, found = $state(false);
</script>
<button onmousedown={() => (a = true)} onclick={() => (a = false)}>a</button><button onmouseup={() => { if (a) found = true; }}>b</button>
