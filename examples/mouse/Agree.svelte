<script>
	// The box is disabled as soon as somebody clicks it. Chrome still says that it changed.
	let told = $state(0);
</script>

<label>
	<input type="checkbox" onclick={(e) => (e.currentTarget.disabled = true)} onchange={() => told++} />
	I agree
</label>
