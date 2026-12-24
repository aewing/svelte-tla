<svelte:options runes />

<script>
	// Lists that stay as long as they were, and what is in them does not.
	import { SvelteSet } from 'svelte/reactivity';
	const cart = new Map([['tea', 1]]),
		o = { n: 1, list: [{ n: 1 }], sizes: { a: 1 } };
	let rows = $state.raw([{ id: 2 }, { id: 1 }]);
	// Its own set is nothing that the page was made of.
	const some = $derived.by(() => {
		const all = new SvelteSet();
		for (let i = 0; i < o.n; i++) all.add(i);
		return all;
	});
	function change() {
		cart.set('tea', 2);
		rows.sort((a, b) => a.id - b.id);
		o.n = 2;
		o.list[0] = { n: 2 };
		o.sizes.a = 2;
	}
</script>

<button onclick={change}>change</button>
<ul>{#each cart as [name, count] (name)}<li>{name} {count}</li>{/each}</ul>
<ol>{#each rows as row (row.id)}<li>{row.id}</li>{/each}</ol>
<h1>{#each o.list as x}{x.n}{/each}</h1>
<h2>{#each Object.entries(o.sizes) as [key, size]}{key}{size}{/each}</h2>
<p>{some.size}</p>
