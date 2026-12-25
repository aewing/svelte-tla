<script>
	let asked = $state(false);

	const start = () => {
		const f = () => {};
		f.toString = () => { asked = true; return ''; };
		setTimeout(f);
	};
</script>

<button onclick={start}>{asked ? 'asked' : 'start'}</button>
