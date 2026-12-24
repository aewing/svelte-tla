<script>
	// The first one goes to the end as it is pressed. So it is taken out for a moment, and gets neither the focus nor a click.
	let list = $state(['a', 'b', 'c']),
		sorted = false,
		got = $state('');
	const sort = () => {
		if (!sorted) list = ['b', 'c', 'a'];
		sorted = true;
	};
	const note = (x) => () => {
		if (sorted) got ||= x;
	};
</script>

{#each list as x (x)}<button onmousedown={sort} onfocus={note(`focus ${x}`)} onclick={note(`click ${x}`)}>{x}</button>{/each}
<p>{got}</p>
