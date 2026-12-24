<script>
	// What components do every day, and the page is right each time.
	import { setContext } from 'svelte';
	import Reads from './Reads.svelte';
	setContext('colors', { name: 'dark' });
	let list = $state(['a']),
		liked = $state(false),
		tasks = $state.raw([{ done: false }]);
	// The program can assign it, and it stays so until `liked` changes.
	let shown = $derived(liked);
	const plain = { text: '' };
	// Works its total out when somebody asks for it.
	class Cart {
		constructor(items) {
			this.items = items;
		}
		get total() {
			return (this.sum ??= this.items.length);
		}
	}
	const cart = $derived(new Cart([...list]));
	function change() {
		if (list.length === 1) list.push('b');
		else list[0] = 'c';
	}
</script>

<button onclick={change}>change</button>
{#each list as x (x)}<i>{x}</i>{/each}
<button onclick={() => (shown = !shown)}>{shown} {cart.total}</button>
<input bind:value={plain.text} />
{#each tasks as task, i (task)}
	<input
		type="checkbox"
		bind:checked={
			() => tasks[i].done,
			(v) => {
				if (v) tasks = tasks.toSpliced(i, 1);
			}
		}
	/>
{/each}
<Reads n={list.length} />
