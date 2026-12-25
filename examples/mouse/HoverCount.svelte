<script>
	let inside = $state(0);
</script>
<button onmouseenter={() => (inside += 1)} onmouseleave={() => (inside -= 1)}>Info</button>
{#if inside > 0}<span role="tooltip" onmouseenter={() => (inside += 1)} onmouseleave={() => (inside -= 1)}>Help</span>{/if}
