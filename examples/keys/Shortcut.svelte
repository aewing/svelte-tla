<script>
	// Escape closes, also while it is being saved.
	let { save } = $props();
	let open = $state(true),
		saving = $state(false);

	async function go() {
		saving = true;
		await save();
		saving = false;
	}
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (open = false)} />
{#if open}<button onclick={go} disabled={saving}>save</button>{/if}
