<script>
	let { save } = $props();
	let saved = $state(false);
	let gone = $state(false);

	function send() {
		save();
		setTimeout(() => (gone = true), 2000);
	}
	async function check() {
		await save();
		saved = !gone;
	}
</script>

<button onclick={send}>send</button>
{#if !gone}<button onclick={check}>check</button>{/if}
<p>{saved}</p>
