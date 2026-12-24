<script>
	// The focus can come and go any number of times before the next frame.
	let which = $state('a');
</script>

<select bind:value={which}><option>a</option><option>b</option></select>
