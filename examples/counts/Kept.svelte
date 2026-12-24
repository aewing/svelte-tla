<script>
	// What is kept here is read later, each time in another way: from a round of a loop, a class, a function that waits, and one
	// that is only made when it is needed.
	let said = $state('');
	let kept = $state(false);
	const all = [];
	function keep() {
		kept = true;
		const own = said.length;
		for (let i = 0; i < 2; i++) {
			const name = i + 1;
			all.push(() => (() => `${own}${name}`)());
		}
		class Box {
			value = own;
			read() {
				return `${this.value}${own}`;
			}
		}
		all.push(() => new Box().read());
	}
	function* rounds() {
		const word = 'round';
		for (const n of [1, 2]) yield () => `${word} ${n}`;
	}
	const round = rounds();
	async function later() {
		const word = 'late';
		await null;
		said = (() => word)();
	}
</script>

<button onclick={keep} disabled={kept}>keep</button>
<button onclick={() => (said = all.map((f) => f()).join(' '))}>read</button>
<button onclick={() => (said = round.next().value?.() ?? 'none')}>round</button>
<button onclick={later}>late</button>
<p>{said}</p>
