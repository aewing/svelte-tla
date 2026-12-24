<script>
	// The button goes as it is pressed. What it was in is the host, and not the box around the slot.
	let there = $state(true),
		inner = $state(false),
		outer = $state(false);
	const shade = (host) => {
		const root = host.attachShadow({ mode: 'open' });
		root.innerHTML = '<div tabindex="-1"><slot></slot></div>';
		root.firstChild.onfocus = () => (inner = true);
	};
</script>

<div tabindex="-1" onfocus={() => (outer = !there)}>
	<div {@attach shade}>
		{#if there}<button onmousedown={() => (there = false)}>take</button>{/if}
	</div>
</div>
<p>{inner} {outer}</p>
