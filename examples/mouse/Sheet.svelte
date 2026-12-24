<script>
	// The sheet that puts the cover over the button is switched off after a while. No element changes.
	let paid = $state(false),
		sheet;
	$effect(() => {
		const id = setTimeout(() => (sheet.disabled = true), 100);
		return () => clearTimeout(id);
	});
</script>

<button onclick={() => (paid = true)}>pay</button>
<div class="cover"></div>
<svelte:element this={'style'} bind:this={sheet}>{'.cover { position: fixed; inset: 0; background: white; }'}</svelte:element>
