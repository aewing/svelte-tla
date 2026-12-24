<script>
	// Both sets count their changes at the same place, and nobody compares the two.
	import { SvelteSet } from 'svelte/reactivity';
	const left = new SvelteSet(),
		right = new SvelteSet();
	const turn = (set) => (set.has(1) ? set.delete(1) : set.add(1));
</script>

<button onclick={() => turn(left)}>left {left.size}</button>
<button onclick={() => turn(right)}>right {right.size}</button>
