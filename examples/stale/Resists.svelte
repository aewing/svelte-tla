<script>
	// What nobody can copy or read twice, and the page is right.
	import { SvelteMap } from 'svelte/reactivity';
	const all = new SvelteMap([['a', 1]]),
		given = { on: true };
	let n = $state(0);
	// Each of these can only be gone through once.
	const values = $derived(all.values());
	const once = [1, 2].values();
	const strict = $derived.by(() => {
		const has = { n };
		return new Proxy(has, {
			get(target, name) {
				if (name in target) return target[name];
				throw new Error(`no ${String(name)}`);
			}
		});
	});
	class Early {
		get nodeType() {
			throw new Error('too early');
		}
	}
	const early = $derived(new Early(n));
	// Deeper than anybody looks.
	const chain = $derived.by(() => {
		let next = { n };
		for (let i = 0; i < 5000; i++) next = { next };
		return next;
	});
</script>

<button onclick={() => (n = 1)}>{strict.n} {early instanceof Early} {typeof chain.next}</button>
<button onclick={() => all.set('b', 2)}>add</button>
{#each values as x}<i>{x}</i>{/each}
{#each once as x}<b>{x}</b>{/each}
<input type="checkbox" bind:checked={given.on} />
