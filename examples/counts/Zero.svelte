<script>
	// -0 is not the same as 0 for Object.is, however often something was counted.
	let { next } = $props();
	let n = 0, found = $state(false);
	next().then(() => { n++; n--; found = !Object.is(n, -0); });
</script>
<p>x</p>
