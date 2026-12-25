/** Which lines of `now` are not in `before`, by the longest list of lines that both have in the same order. */
export function changed(before, now) {
	const a = before.split('\n').map((line) => line.trim()),
		b = now.split('\n').map((line) => line.trim()),
		most = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
	for (let i = a.length - 1; i >= 0; i--)
		for (let j = b.length - 1; j >= 0; j--)
			most[i][j] = a[i] === b[j] ? most[i + 1][j + 1] + 1 : Math.max(most[i + 1][j], most[i][j + 1]);
	const out = [];
	for (let i = 0, j = 0; j < b.length;) {
		if (i < a.length && a[i] === b[j]) {
			i++;
			j++;
		} else if (i < a.length && most[i + 1][j] >= most[i][j + 1]) i++;
		else out.push(++j);
	}
	return out;
}
