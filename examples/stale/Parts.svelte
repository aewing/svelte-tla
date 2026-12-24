<svelte:options runes />

<script>
	// Each part of the markup reads an object that Svelte does not watch.
	import One from './One.svelte';
	import Two from './Two.svelte';
	const o = { n: 1, all: new Map([[1, 1]]), list: [1], tag: 'i', part: One, shows: one, says: Promise.resolve('a') };
	const all = $derived(new Map(o.all)),
		some = $derived(new Set(o.list)),
		day = $derived(new Date(o.n));
	function change() {
		if (o.n > 1) return;
		Object.assign(o, { n: 2, tag: 'b', part: Two, shows: two, says: Promise.resolve('b') });
		o.all.set(2, 2);
		o.list.push(2);
	}
</script>

{#snippet one()}one{/snippet}
{#snippet two()}two{/snippet}
<button onclick={change}>change</button>
<h1>{#if o.n > 1}more{/if}</h1>
<h2>{#each o.list as x (x)}{x}{/each}</h2>
<h2>{#each o.all as [x] (x)}{x}{/each}</h2>
<h3>{#key o.n}key{/key}</h3>
<h4><o.part /></h4>
<h5><svelte:element this={o.tag} /></h5>
<h6>{@render o.shows()}</h6>
<pre>{@html o.n}</pre>
<div>{#await o.says then says}{says}{/await}</div>
<p>{o.n}</p>
<b>{all.size}</b>
<i>{some.size}</i>
<u>{day.getTime()}</u>
<svelte:head><title>{o.n}</title></svelte:head>
<p title={o.n}></p>
<p {...{ id: o.n }}></p>
<input type="number" bind:value={o.n} />
<input type="number" value={o.n} />
<input type="checkbox" value={2} bind:group={o.list} />
<details bind:open={() => o.n > 1, () => {}}></details>
