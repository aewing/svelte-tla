<script>
	// The button is taken out as it is pressed, and then the box that it was in. What was around both gets the focus.
	let box,
		taking = false,
		got = $state(false);
	const take = (b) => {
		b.onmousedown = () => {
			taking = true;
			b.remove();
			box.remove();
			setTimeout(() => (taking = false));
		};
	};
</script>

<svelte:window onpointerup={() => (taking = false)} />
<div tabindex="-1" onfocus={() => (got ||= taking)}><div bind:this={box}><button {@attach take}>take</button></div>text</div>
<p>{got}</p>
