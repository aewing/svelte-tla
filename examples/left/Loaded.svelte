<script>
	let early = $state(false);
</script>

<button onclick={() => (early = document.readyState !== 'complete')}>look</button>
<p>{early ? 'early' : 'fine'}</p>
