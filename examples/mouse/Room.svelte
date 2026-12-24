<script>
	// Inside of each box is another one that would fill it, but the style leaves room beside it.
	const names = ['path', 'self', 'gutter', 'columns', 'contain'];
	let next = $state(0);
	const inside = (event) => event.stopPropagation();
</script>

{#each names as name, i (name)}
	{#if i === next}
		<div class="outer {name}" title={name} onclick={() => next++}><div class="inner" onclick={inside}>x</div></div>
	{/if}
{/each}

<style>
	.path .inner {
		offset-path: path('M 100 5 L 200 5');
		offset-distance: 50%;
	}
	.self .inner {
		justify-self: center;
	}
	.gutter {
		overflow: auto;
		scrollbar-gutter: stable;
	}
	.columns {
		columns: 3;
	}
	.contain {
		contain: size;
		contain-intrinsic-height: 200px;
	}
</style>
