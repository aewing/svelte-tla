<script>
	// The only thing in each box is a block, but one with a size of its own. So there is room beside it.
	let next = $state(0);
	const inside = (event) => event.stopPropagation();
</script>

{#if next === 0}
	<div title="button" onclick={() => next++}><button onclick={inside}>x</button></div>
{:else if next === 1}
	<div title="canvas" onclick={() => next++}><canvas width="20" height="20" onclick={inside}></canvas></div>
{:else if next === 2}
	<div title="textarea" onclick={() => next++}><textarea onclick={inside}></textarea></div>
{:else if next === 3}
	<div title="progress" onclick={() => next++}><progress onclick={inside}></progress></div>
{/if}

<style>
	div > * {
		display: block;
	}
</style>
