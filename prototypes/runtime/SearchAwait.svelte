<svelte:options runes customRenderer="./renderer.js" />
<script>
	let { submit } = $props();
	let q = $state('a');
	let words = $derived(q + '!');
</script>
<button name="a" onclick={() => (q = 'a')}>a</button>
<button name="b" onclick={() => (q = 'b')}>b</button>
<svelte:boundary>
	<query>{words[0]}</query>
	<result>{await submit(q)}</result>
	{#snippet pending()}<wait>loading</wait>{/snippet}
</svelte:boundary>
