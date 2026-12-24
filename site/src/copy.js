// Puts a button on each block of commands that copies them. Without this script the commands can still be selected.
for (const block of document.querySelectorAll('.commands')) {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'copy';
	button.textContent = 'Copy';
	button.setAttribute('aria-live', 'polite');
	button.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(block.querySelector('code').textContent);
			button.textContent = 'Copied';
		} catch {
			button.textContent = 'Not copied';
		}
		setTimeout(() => (button.textContent = 'Copy'), 2000);
	});
	block.append(button);
}
