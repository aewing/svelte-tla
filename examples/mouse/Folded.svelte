<script>
	// The browser opens it first and tells the program a task later.
	let open = $state(false);
</script>

<details {open} ontoggle={(e) => (open = e.currentTarget.open)}>
	<summary>More</summary>
	<p>Text</p>
</details>
<a href="#top">Up</a>
