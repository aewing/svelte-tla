<script lang="ts">
	// Each order has a number, which the server charges only once, and what was sent cannot change any more.
	let { submit, order }: { submit: (order: string, amount: number) => Promise<boolean>; order: string } = $props();
	let quantity = $state(1),
		status = $state('open'),
		paid = $state(0);
	const total = $derived(quantity * 5),
		fixed = $derived(status !== 'open');

	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		const amount = total;
		try {
			if (await submit(order, amount)) {
				status = 'done';
				paid = amount;
			} else status = 'failed';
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
