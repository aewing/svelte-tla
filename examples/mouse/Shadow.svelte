<script>
	// What is in a shadow tree can be clicked too.
	let { next } = $props();
	let found = $state(false);
	function up(node) {
		const r = node.attachShadow({ mode: 'open' });
		r.innerHTML = '<button>a</button><button>b</button>';
		r.lastChild.addEventListener('click', () => (found = true));
	}
</script>
<div {@attach up}></div>
