<!-- At 768 pixels both queries hold, so neither menu is there. -->
<script>
	import { MediaQuery } from 'svelte/reactivity';
	const small = new MediaQuery('max-width: 768px'),
		large = new MediaQuery('min-width: 768px');
	let open = $state(false);
	const folded = $derived(small.current && !large.current),
		wide = $derived(large.current && !small.current);
</script>

{#if folded}<button onclick={() => (open = !open)}>Menu</button>{/if}
{#if wide || open}<nav>Home</nav>{/if}
