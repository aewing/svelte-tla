<script lang="ts">
	let { send }: { send: (text: string) => Promise<void> } = $props();
	let open = $state(true);
	let text = $state('');

	async function submit() {
		await send(text);
		text = '';
		open = false;
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="backdrop"
		onclick={(e) => e.target === e.currentTarget && (open = false)}
	>
		<div class="dialog">
			<textarea name="feedback" bind:value={text}></textarea>
			<button onclick={submit}>Send</button>
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
	}
	.dialog {
		width: 300px;
	}
</style>
