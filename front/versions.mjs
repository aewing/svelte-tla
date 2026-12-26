/** Some of the checks know how Svelte works inside (DESIGN.md section 12). All of them were tried with the first and the last of
 * these versions, and with some between them. */
export const tested = { first: '5.56.0', last: '5.63.0' };
const numbers = (version) => version.split(/[.-]/).slice(0, 3).map(Number);
const compare = (a, b) => {
	const [x, y] = [numbers(a), numbers(b)],
		at = x.findIndex((n, i) => n !== y[i]);
	return at < 0 ? 0 : x[at] - y[at];
};
/** Whether components of this version are checked: with one of the versions above, or with a newer one of the same kind. */
export const is_taken = (version) => compare(version, tested.first) >= 0 && numbers(version)[0] === numbers(tested.last)[0];
export const is_newer = (version) => is_taken(version) && compare(version, tested.last) > 0;
