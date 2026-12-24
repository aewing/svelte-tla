<script>
	// Chrome tells an element that it loses the focus when it is taken out of the page. Firefox and Safari do not.
	let there = $state(true),
		inside = $state(false);
</script>

{#if there}
	<button onfocus={() => (inside = true)} onblur={() => (inside = false)} onclick={() => (there = false)}>remove</button>
{/if}
