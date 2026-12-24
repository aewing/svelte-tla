<script>
	// It can be opened and closed any number of times, by the buttons and by Escape.
	let dialog;
</script>

<button onclick={() => dialog.showModal()}>open</button>
<dialog bind:this={dialog}><button onclick={() => dialog.close()}>close</button></dialog>
