<script>
	// Which user it is can change while the name is on its way.
	let { user, find } = $props();
	let shown = $state('');

	async function show() {
		const name = await find(user);
		shown = `${user}: ${name}`;
	}
</script>

<button onclick={show}>who is it</button>
<p>{shown}</p>
