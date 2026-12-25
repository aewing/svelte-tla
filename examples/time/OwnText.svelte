<script>
	let asked = $state(false), started = $state(false);

	const start = () => {
		started = true;
		const f = () => {};
		f.toString = () => { asked = true; return ''; };
		setTimeout(f);
	};
</script>

<button onclick={start} disabled={started}>{asked ? 'asked' : 'start'}</button>
