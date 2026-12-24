<script>
	// A dialog may keep itself open once. If nobody did anything since then, the next Escape closes it all the same.
	let dialog,
		asked = 0,
		shut = $state(false);
	const cancel = (e) => {
		asked++;
		e.preventDefault();
	};
</script>

<button onclick={() => dialog.showModal()}>open</button>
<dialog bind:this={dialog} oncancel={cancel} onbeforetoggle={(e) => (shut = e.newState === 'closed' && asked === 2)}>text</dialog>
