<script>
	// The parent plays the transitions when it takes the component away.
	let left = $state(false);

	function fade() {
		left = true;
		return { duration: 100 };
	}
</script>

<p out:fade|global>text</p>
