<script>
	import { MediaQuery } from 'svelte/reactivity';
	const large = new MediaQuery('min-width: 800px');
	let pressed = $state(false);
	const wide = $derived(large.current),
		open = $derived(pressed && !wide);
</script>

{#if wide}
	<nav>Home</nav>
{:else}
	<button onclick={() => (pressed = !pressed)}>Menu</button>
{/if}
