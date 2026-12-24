<script lang="ts">
	let { submit }: { submit: (total: number) => Promise<boolean> } = $props();
	let qty = $state(1);
	let status = $state<'idle' | 'sending' | 'done' | 'failed'>('idle');
	let total = $derived(qty * 5);

	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		try {
			status = (await submit(total)) ? 'done' : 'failed';
		} catch {
			status = 'failed';
		}
	}
</script>

<button onclick={() => { if (qty < 3) qty += 1; }}>+</button>
{#if status !== 'done'}<button onclick={pay}>pay</button>{:else}<p>thanks</p>{/if}
