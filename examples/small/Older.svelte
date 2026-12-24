<script module lang="ts">
	let shared = 1;
</script>

<script lang="ts">
	export let n = 0;
	$: double = n * 2;
</script>

<button on:click={() => (n = (n + 1) % 3)}>{double + shared}</button>
