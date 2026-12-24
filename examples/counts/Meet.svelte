<script>
	// Each counts at the same place, and whether both are as far is only seen when somebody looks.
	class Side {
		times = 0;
		add() {
			this.times++;
		}
	}
	const left = new Side(),
		right = new Side();
	let level = $state(false);
</script>

<button onclick={() => left.add()}>left</button>
<button onclick={() => right.add()}>right</button>
<button onclick={() => (level = left.times === right.times)}>look {level}</button>
