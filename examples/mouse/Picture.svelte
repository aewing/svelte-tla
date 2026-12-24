<script>
	let { file } = $props();
	let n = $state(0);
</script>

<img src={file} alt="a picture" />
<a href="https://svelte.dev/" target="_blank">elsewhere</a>
<button onclick={() => (n = 1 - n)}>{n}</button>
