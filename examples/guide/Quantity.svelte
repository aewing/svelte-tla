<script lang="ts">
	let { max }: { max: number } = $props();
	let quantity = $state(1);
</script>

<button onclick={() => quantity--} disabled={quantity <= 1}>-</button>
<button onclick={() => quantity++} disabled={quantity >= max}>+</button>
<p>{quantity}</p>
