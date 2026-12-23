<svelte:options runes customRenderer="./renderer.js" />
<script>
	import { setContext } from 'svelte';
	import Row from './RowPlain.svelte';
	let { submit } = $props();
	const log = setContext('log', { live: 0 });
	let rows = $state(['a', 'b']);
	let count = $derived(rows.length);
</script>
<button name="flip" onclick={() => rows.reverse()}>flip</button>
<button name="add" onclick={() => { for (const k of ['a', 'b']) if (!rows.includes(k)) { rows.push(k); break; } }}>add</button>
{#each rows as id (id)}<Row {id} drop={(k) => { rows = rows.filter((r) => r !== k); }} />{/each}
<count>{count}</count>
