<script>
	let done = $state(false),
		more = true;
	function go() {
		while (more);
		done = true;
	}
</script>

<button onclick={go}>{done}</button>
