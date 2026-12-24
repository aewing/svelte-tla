<script lang="ts">
	let { send }: { send: () => Promise<void> } = $props();
	let status = $state('draft');

	async function submit() {
		try {
			await send();
			status = 'sent';
		} catch {
			status = 'failed';
		}
	}
</script>

<button onclick={submit}>Send</button>
<p>{status}</p>
