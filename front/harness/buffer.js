// The parts of Node's Buffer that Svelte's server code uses.
const { btoa, atob, TextEncoder, TextDecoder } = globalThis;

export class Buffer extends Uint8Array {
	static from(given, encoding = 'utf8') {
		if (typeof given === 'string') {
			if (encoding === 'base64') return Buffer.from(Array.from(atob(given), (c) => c.charCodeAt(0)));
			if (encoding !== 'utf8') throw new Error(`Buffer has no ${encoding} here`);
			return Buffer.from(new TextEncoder().encode(given));
		}
		if (given instanceof ArrayBuffer) return new Buffer(given);
		const made = new Buffer(given.length);
		made.set(given);
		return made;
	}
	toString(encoding = 'utf8') {
		if (encoding === 'base64') return btoa(Array.from(this, (n) => String.fromCharCode(n)).join(''));
		if (encoding !== 'utf8') throw new Error(`Buffer has no ${encoding} here`);
		return new TextDecoder().decode(this);
	}
}
globalThis.Buffer = Buffer;
