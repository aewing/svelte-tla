<script>
	// The other one goes behind the one that is pressed, which is not under the mouse any more then. A hand can go after it.
	let list = $state(['a', 'b']),
		turned = false,
		clicked = $state('');
	const turn = () => {
		if (!turned) list = ['b', 'a'];
		turned = true;
	};
</script>

{#each list as x (x)}<button onmousedown={turn} onclick={() => (clicked ||= x)}>{x}</button>{/each}
<p>{clicked}</p>
