<script>
	import Lists from './Lists.svelte';
	import { setContext } from 'svelte';
	const o = { n: 1 };
	let all = $state([1, 2, 3]);
	setContext('all', all);
	// Nothing makes another iterator when the list grows, and this one is used up. So all rows go away.
	const odd = $derived(all.values().filter((x) => x % 2));
	function add() {
		if (all.length < 4) all.push(5);
		o.n = 2;
	}
</script>

<button onclick={add}>add</button>
<ul>{#each odd as x (x)}<li>{x}</li>{/each}</ul>
<p>{o.n}</p>
<Lists />
