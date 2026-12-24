<script>
	// Nobody thought of the third one.
	const prices = { small: 1, large: 2 };
	let size = $state('small');
	let price = $derived(prices[size]);
</script>

<select bind:value={size}>
	<option>small</option>
	<option>large</option>
	<option>huge</option>
</select>
<p>{price}</p>
