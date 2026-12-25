<!-- A timer in the middle of a fade reads how far it is. -->
<script>
	let on = $state(false),
		half = $state(false),
		box;
	function go() {
		on = true;
		setTimeout(() => {
			const { opacity } = getComputedStyle(box);
			half = opacity > 0.3 && opacity < 0.7;
		}, 100);
	}
</script>

<button disabled={on} onclick={go}>Go</button>
<div class:on bind:this={box}>Box</div>

<style>
	.on {
		animation: fade 0.2s linear;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
</style>
