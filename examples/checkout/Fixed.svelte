<script lang="ts">
	// The server charges each order number only once. What was sent cannot change any more.
	let { submit, order }: { submit: (order: string, amount: number) => Promise<boolean>; order: string } = $props();
	let quantity = $state(1);
	let status = $state('open');
	let paid = $state(0);
	let total = $derived(quantity * 5);
	let fixed = $derived(status !== 'open');

	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		const amount = total;
		try {
			const accepted = await submit(order, amount);
			status = accepted ? 'done' : 'failed';
			if (accepted) paid = amount;
		} catch {
			status = 'failed';
		}
	}
</script>

{#if status === 'done'}
	<p>Thanks, you paid {paid}</p>
{:else}
	<button onclick={() => quantity++} disabled={fixed || quantity === 3}>+</button>
	<button onclick={() => quantity--} disabled={fixed || quantity === 1}>-</button>
	<button onclick={pay}>Pay {total}</button>
{/if}
