<script>
	// All of this looks as if it was out of date, and none of it is.
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import Row from './Row.svelte';
	let { label } = $props();
	let item = $state({ name: 'one' });
	// Each time these are other objects, and each row keeps what it knows.
	const rows = $derived([1, 2].map((id) => ({ id, there: item !== null })));
	const picked = $derived(rows[0]);
	const at = $derived(item === null ? '' : `${new Date().getFullYear() > 2000} ${Math.random() < 2}`);
	let row = $state.raw();
</script>

<button onclick={() => (item = item === null ? { name: 'one' } : null)}>turn</button>
{#if item}<p transition:fade={{ duration: 100 }}>{item.name}</p>{/if}
{#each rows as x (x)}<Row bind:this={row} first={x === picked} />{/each}
<p>{label(item === null)} {untrack(() => item === null)} {at}</p>
