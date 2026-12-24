<script>
	// To wait for ever is not to wait at all: browsers keep 32 bits of the time.
	let first = $state('');
	setTimeout(() => (first ||= 'forever'), Infinity);
	setTimeout(() => (first ||= 'soon'), 100);
</script>

<p>{first}</p>
