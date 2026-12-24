<script>
	// The question covers the button until somebody answers it. No attribute says whether it is open.
	let paid = $state(false),
		question;
	$effect(() => question.showPopover());
</script>

<button onclick={() => (paid = true)}>pay</button>
<div popover="manual" bind:this={question}><button onclick={() => question.hidePopover()}>accept</button></div>

<style>
	[popover]:popover-open {
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
	}
</style>
