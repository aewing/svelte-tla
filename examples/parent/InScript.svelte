<script>
	// The script of the component calls the parent, which changes a prop before the component is there.
	let { user, note } = $props();
	const before = user;
	note();
	let changed = $state(user !== before);
</script>

<p>{user}</p>
