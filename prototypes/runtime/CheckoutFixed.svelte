<svelte:options runes customRenderer="./renderer.js" />
<script>
	let { submit, order } = $props();
	let qty = $state(1);
	let status = $state('idle');
	let total = $derived(qty * 5);
	// Once an order may have been charged, it cannot change. A second try sends the same order.
	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		const ok = await submit(total, order);
		status = ok ? 'done' : 'failed';
	}
</script>
<button name="more" onclick={() => { if (status === 'idle' && qty < 3) qty += 1; }}>+</button>
<button name="less" onclick={() => { if (status === 'idle' && qty > 1) qty -= 1; }}>-</button>
<label>{total}</label>
{#if status !== 'done'}
	<button name="pay" onclick={pay}>pay {status}</button>
{:else}
	<label>thanks</label>
{/if}
