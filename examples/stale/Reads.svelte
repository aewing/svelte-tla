<script>
	import { getContext } from 'svelte';
	let { n } = $props();
	const name = $derived(getContext('colors').name + n);
</script>

<p>{name} {$effect.tracking()}</p>
