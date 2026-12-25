<!-- What a scroll lock asks before it hides the scroll bar. -->
<script>
	let open = $state(false);
	$effect(() => {
		if (!open) return;
		const { scrollbarGutter } = getComputedStyle(document.documentElement);
		document.body.style.overflow = scrollbarGutter === 'stable' ? '' : 'hidden';
		return () => (document.body.style.overflow = '');
	});
	$effect(() => () => (document.body.style.overflow = ''));
</script>

<button onclick={() => (open = !open)}>{open ? 'Close' : 'Open'}</button>
