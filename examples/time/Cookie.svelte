<script>
	// The cookie ends before the timer looks for it.
	let lost = $state(false);

	document.cookie = 'draft=1; max-age=2';
	setTimeout(() => (lost = document.cookie === ''), 3000);
</script>

<p>draft</p>
