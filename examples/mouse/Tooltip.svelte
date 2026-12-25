<script lang="ts">
	let open = $state(false);
</script>
<button onmouseenter={() => (open = true)} onmouseleave={() => (open = false)}>Info</button>
{#if open}<span role="tooltip">Help</span>{/if}
