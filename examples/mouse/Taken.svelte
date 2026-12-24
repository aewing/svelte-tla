<script>
	// The button goes away as it is pressed. The focus still leaves the field, for the box or for nothing.
	let there = $state(true),
		boxed = $state(''),
		left = $state('');
	const take = () => (there = false);
</script>

<input onblur={() => (left = there ? 'before' : 'after')} />
<div tabindex="-1" onfocus={() => (boxed = left)}>
	{#if there}<button onmousedown={take}>take</button>{/if}
	<p>text</p>
</div>
