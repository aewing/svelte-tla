<script>
	// The answer comes together with another user. The effect that notes the new one has not run by then.
	let { save, user } = $props();
	let wrong = $state(false);
	let noted = '';

	$effect(() => {
		noted = user;
	});
	async function send() {
		await save();
		if (noted !== user) wrong = true;
	}
</script>

<button onclick={send}>save</button>
