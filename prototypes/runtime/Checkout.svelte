<svelte:options runes customRenderer="./renderer.js" />
<script>
	let { submit, guarded } = $props();
	let qty = $state(1);
	let status = $state('idle');
	let total = $derived(qty * 5);
	async function pay() {
		if (guarded && status === 'sending') return;
		status = 'sending';
		const ok = await submit(total);
		status = ok ? 'done' : 'failed';
	}
</script>
<button name="more" onclick={() => { if (qty < 3) qty += 1; }}>+</button>
<button name="less" onclick={() => { if (qty > 1) qty -= 1; }}>-</button>
<label>{total}</label>
{#if status !== 'done'}
	<button name="pay" onclick={pay}>pay {status}</button>
{:else}
	<label>thanks</label>
{/if}
