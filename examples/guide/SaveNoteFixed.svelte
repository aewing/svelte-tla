<script lang="ts">
	let { save }: { save: () => Promise<void> } = $props();
	let saving = $state(false);
	let error = $state('');

	async function submit() {
		saving = true;
		error = '';
		try {
			await save();
		} catch {
			error = 'Could not save';
		} finally {
			saving = false;
		}
	}
</script>

<button onclick={submit} disabled={saving}>Save</button>
<p>{error}</p>
