<script>
	// Nobody pastes in a search yet, so this one is not known to be right.
	let pasted = $state(false);
</script>

<div onpaste={() => (pasted = true)}>{pasted}</div>
