<script>
	// A click next to the only thing in the backdrop closes it, without asking whether something is unsaved.
	let unsaved = $state(true),
		open = $state(true);
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="backdrop" onclick={(e) => e.target === e.currentTarget && (open = false)}><p>unsaved text</p></div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
	}
	p {
		width: 100px;
	}
</style>
