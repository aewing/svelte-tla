<script>
	// Only a click before the answer puts the caret into the text.
	let { next } = $props();
	let found = $state(false);
	next().then(() => {
		found = getSelection().rangeCount > 0;
	});
</script>

<p>text</p>
{#if found}<p>it is selected</p>{/if}
