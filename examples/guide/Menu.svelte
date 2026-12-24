<script lang="ts">
	let open = $state(false);

	$effect(() => {
		addEventListener('keydown', (e) => {
			if (e.key === 'Escape') open = false;
		});
	});
</script>

<button onclick={() => (open = !open)}>Menu</button>
{#if open}<nav>Home</nav>{/if}
