<!-- The script takes the size itself. It is read once, although it changes. -->
<script>
	let first = $state(innerWidth),
		now = $state(innerWidth);
</script>

<svelte:window onresize={() => (now = innerWidth)} />
<p>{first} {now}</p>
