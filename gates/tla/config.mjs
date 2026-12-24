// Reads the configuration files of TLC: which part says what, and the same file with other parts.

/** A module or configuration without its comments. Comments can be nested, and strings can hold what looks like one. */
export function strip(text) {
	let out = '',
		depth = 0;
	for (let i = 0; i < text.length;) {
		const two = text.slice(i, i + 2);
		if (two === '(*') (depth++, (i += 2));
		else if (depth) {
			if (two === '*)') (depth--, (i += 2));
			else {
				if (text[i] === '\n') out += '\n';
				i++;
			}
		} else if (two === '\\*') while (i < text.length && text[i] !== '\n') i++;
		else if (text[i] === '"') {
			const [string] = /^"(?:[^"\\\n]|\\.)*"?/.exec(text.slice(i, i + 10000));
			((out += string), (i += string.length));
		} else out += text[i++];
	}
	return out;
}

const key =
	/^(SPECIFICATION|INIT|NEXT|INVARIANT|PROPERTY|CONSTRAINT|ACTION_CONSTRAINT|CONSTANT|POSTCONDITION|CHECK_DEADLOCK|SYMMETRY|VIEW|ALIAS|_POSSIBLE|_PERIODIC|_RL_REWARD)$/;
const singular = (word) =>
	word === 'PROPERTIES' ? 'PROPERTY' : word.replace(/^(INVARIANT|(?:ACTION_)?CONSTRAINT|CONSTANT|POSTCONDITION)S$/, '$1');

/** The parts of a configuration, in order, as [key, what follows]. */
export function parts_of(config) {
	const parts = [];
	for (const [word] of strip(config).matchAll(/"[^"\n]*"?|\S+|\n/g)) {
		if (key.test(singular(word))) parts.push([singular(word), '']);
		else if (parts.length) parts.at(-1)[1] += word === '\n' ? word : ` ${word}`;
	}
	return parts;
}
/** What is named under a key, over all its parts. */
export const named = (parts, name) => parts.filter(([k]) => k === name).flatMap(([, rest]) => rest.split(/\s+/).filter(Boolean));
export const has = (parts, name) => parts.some(([k]) => k === name);
/** The same configuration without some keys, and with other lines at its end. */
export const changed = (parts, without, lines = []) =>
	[...parts.filter(([k]) => !without.includes(k)).map(([k, rest]) => k + rest.trimEnd()), ...lines, ''].join('\n');
