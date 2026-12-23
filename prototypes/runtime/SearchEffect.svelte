<svelte:options runes customRenderer="./renderer.js" />
<script>
	let { submit } = $props();
	let q = $state('a');
	let result = $state('');
	$effect(() => { submit(q).then((r) => { result = r; }); });
</script>
<button name="a" onclick={() => (q = 'a')}>a</button>
<button name="b" onclick={() => (q = 'b')}>b</button>
<query>{q}</query>
<result>{result}</result>
