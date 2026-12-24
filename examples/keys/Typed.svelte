<script>
	// The answer for `a` can come after the one for `ab`.
	let { find } = $props();
	let text = $state(''),
		shown = $state('');

	async function look() {
		shown = await find(text);
	}
</script>

<input bind:value={text} oninput={look} />
<p>{shown}</p>
