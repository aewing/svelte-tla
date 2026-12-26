<!-- With !important it is the other way round: the first layer wins. -->
<script>
	let n = $state(0);
</script>

<button class="more small" onclick={() => n++}>More</button>

<style>
	@layer first, second;
	@layer second {
		.more.small {
			display: none !important;
		}
	}
	@layer first {
		.more {
			display: inline-block !important;
		}
	}
</style>
