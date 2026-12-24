<script>
	import { onDestroy } from 'svelte';
	// The parent still has the props after the component is gone, and can change them.
	let { user, load, save } = $props();
	let last;
	onDestroy(() => (last = user));
	async function start() {
		await load();
		if (last !== undefined && last !== user) save(user);
	}
</script>

<button onclick={start}>load</button>
