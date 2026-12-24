<script>
	// The focus goes on while a frame is under way. Whether that scrolls the page is known one frame later, and somebody listens by then.
	let dialog, first, last,
		heard = $state(false);
	$effect(() => {
		dialog.showModal();
		setTimeout(() => {
			dialog.close();
			first.focus();
		}, 100);
	});
	const closed = () => {
		last.focus();
		setTimeout(() => document.addEventListener('scroll', () => (heard = true), true), 0);
	};
</script>

<dialog bind:this={dialog} onclose={closed}>text</dialog>
<button bind:this={first}>first</button>
<div style="height: 9000px">{heard}</div>
<button bind:this={last}>last</button>
