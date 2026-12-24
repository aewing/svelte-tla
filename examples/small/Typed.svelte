<script lang="ts">
	type Props = { most: number };
	let { most } = $props() as Props;
	let n = $state(0);
</script>

<button onclick={() => (n = (n + 1) % (most + 1))}>{n}</button>
