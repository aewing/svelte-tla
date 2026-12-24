<script>
	let { submit } = $props();
	let quantity = $state(1);
	let status = $state('open');
	let total = $derived(quantity * 5);

	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		try {
			const accepted = await submit(total);
			status = accepted ? 'done' : 'failed';
		} catch {
			status = 'failed';
		}
	}
</script>

{#if status === 'done'}
	<p>Thanks!</p>
{:else}
	<button onclick={() => quantity++} disabled={quantity === 3}>
		+
	</button>
	<button onclick={pay}>Pay {total}</button>
{/if}
