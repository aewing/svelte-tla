<script>
	let text = $state('');
	async function load() {
		text = await (await fetch('/text')).text();
	}
</script>

<button onclick={load}>load</button>
<p>{text}</p>
