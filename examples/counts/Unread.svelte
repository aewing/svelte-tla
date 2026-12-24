<script>
	// Each one keeps the one before in a variable that nothing left can read.
	function make(before) {
		const look = () => before;
		const first = look() === null;
		return () => first;
	}
	let now = $state.raw(make(null));
</script>

<button onclick={() => (now = make(now))}>next</button>
<p>{now() ? 'first' : 'later'}</p>
