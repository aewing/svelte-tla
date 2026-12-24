<script>
	// The first half of a click makes a page active. The answer can come before the second half.
	let { next } = $props();
	let clicked = false, found = $state(false);
	next().then(() => { found = navigator.userActivation.hasBeenActive && !clicked; });
</script>
<svelte:window onclick={() => (clicked = true)} />
<button>a</button>
