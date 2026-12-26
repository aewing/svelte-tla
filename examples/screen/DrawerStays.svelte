<!-- The drawer locks the page. If the window gets wide while it is open, the button that closes it goes away. -->
<script>
	import { MediaQuery } from 'svelte/reactivity';
	const large = new MediaQuery('min-width: 800px');
	let open = $state(false);
	const wide = $derived(large.current);
</script>

{#if wide}
	<nav>Home</nav>
{:else}
	<button onclick={() => (open = !open)}>Menu</button>
{/if}
