<script>
	// A function that returns at once can change props too.
	let { allowed, user } = $props();
	let wrong = $state(false);

	function remove() {
		const asked = user;
		if (allowed(asked) && user !== asked) wrong = true;
	}
</script>

<button onclick={remove}>remove</button>
