// Svelte's compiler. The front end runs it, in V8.
const { ask } = globalThis.__host;
const plain = (value) => {
	if (typeof value === 'function') return { $function: String(value) };
	if (Array.isArray(value)) return value.map(plain);
	if (!value || typeof value !== 'object') return value;
	return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
};
/** A warning as the compiler gives it. Its parts come over as they are, and its methods are here. */
class CompileWarning {
	toString() {
		return `${this.code}: ${this.message}${this.filename ? `\n${this.filename}${this.start ? `:${this.start.line}:${this.start.column}` : ''}` : ''}${this.frame ? `\n${this.frame}` : ''}`;
	}
	toJSON() {
		const { code, message, filename, start, end, position, frame } = this;
		return { code, message, filename, start, end, position, frame };
	}
}
const run =
	(kind) =>
	(source, options = {}) => {
		const made = ask('compile', kind, source, plain(options));
		return { ...made, warnings: made.warnings.map((w) => Object.assign(new CompileWarning(), w)) };
	};

export const VERSION = ask('version');
export const compile = run('compile');
export const compileModule = run('compileModule');
export const preprocess = () => {
	throw new Error('no test that runs components preprocesses them');
};
