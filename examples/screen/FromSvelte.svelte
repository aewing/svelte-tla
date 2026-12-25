<!-- `svelte/reactivity/window` asks for the exact number of pixels to hear when it changes. -->
<script>
	import { devicePixelRatio, innerWidth } from 'svelte/reactivity/window';
	const wide = $derived(innerWidth.current >= 700),
		sharp = $derived(devicePixelRatio.current > 1);
</script>

<p>{wide} {sharp}</p>
