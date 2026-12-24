<script>
	let n = $state(0);
	let twice = $derived(n * 2);
</script>

<button onclick={() => (n = (n + 1) % 3)}>{n} {twice}</button>
