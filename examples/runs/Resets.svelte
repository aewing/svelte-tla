<script>
	// The message goes when somebody tries again, and comes back as long as the reason is there.
	let n = $state(0);
	const fail = () => {
		throw new Error('no');
	};
</script>

<button onclick={() => (n = (n + 1) % 3)}>next</button>
<svelte:boundary>
	{#if n === 1}{fail()}{/if}
	<p>{n}</p>
	{#snippet failed(error, reset)}<button onclick={reset}>{error.message}</button>{/snippet}
</svelte:boundary>
