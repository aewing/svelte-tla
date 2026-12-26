<!-- What covers the button moves away half of the time. The tool cannot follow that, so it does not say Verified. -->
<script>
	let n = $state(0);
</script>

<button onclick={() => n++}>Buy</button>
<div></div>

<style>
	div {
		position: fixed;
		inset: 0;
		animation: blinds 4s steps(1) infinite;
	}
	@keyframes blinds {
		50% {
			transform: translateY(100%);
		}
	}
</style>
