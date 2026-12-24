<svelte:options runes />

<script>
	// Each part of the markup reads an object that Svelte does not watch.
	import One from './One.svelte';
	import Two from './Two.svelte';
	const o = { n: 1, list: [1], tag: 'i', part: One, shows: one };
	function change() {
		if (o.n === 1) Object.assign(o, { n: 2, tag: 'b', part: Two, shows: two }).list.push(2);
	}
</script>

{#snippet one()}one{/snippet}
{#snippet two()}two{/snippet}
<button onclick={change}>change</button>
<h1>{#if o.n > 1}more{/if}</h1>
<h2>{#each o.list as x (x)}{x}{/each}</h2>
<h3>{#key o.n}key{/key}</h3>
<h4><o.part /></h4>
<h5><svelte:element this={o.tag} /></h5>
<h6>{@render o.shows()}</h6>
<pre>{@html o.n}</pre>
<p>{o.n}</p>
<p title={o.n}></p>
<p {...{ id: o.n }}></p>
<input type="number" bind:value={o.n} />
<input type="number" value={o.n} />
