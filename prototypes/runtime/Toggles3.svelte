<svelte:options runes customRenderer="./renderer.js" />
<script>
let { submit, guarded } = $props();
let s1 = $state(false);
let s2 = $state(false);
let s3 = $state(false);
</script>
<button name="t1" onclick={() => (s1 = !s1)}>{s1}</button>
<button name="t2" onclick={() => (s2 = !s2)}>{s2}</button>
<button name="t3" onclick={() => (s3 = !s3)}>{s3}</button>
