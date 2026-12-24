<script>
	// Only a click before the answer gives the button the focus.
	let { next } = $props();
	let found = $state(false);
	next().then(() => {
		found = document.activeElement.localName === 'button';
	});
</script>

<button>a</button>
{#if found}<p>it has the focus</p>{/if}
