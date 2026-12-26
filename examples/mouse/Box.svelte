<script>
	// Svelte hears of the change at the root of the page. Without a keyboard, clicks bring about every one.
	let on = $state(false);
</script>

<input type="checkbox" checked={on} onchange={(e) => (on = e.currentTarget.checked)} />
