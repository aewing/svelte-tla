<script>
	// The value is only checked when the focus leaves the field.
	let value = $state(''),
		wrong = $state(false);
</script>

<input bind:value onchange={() => (wrong = value.length < 2)} />
