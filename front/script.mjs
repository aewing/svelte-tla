// Takes the types out of TypeScript. Every other character stays where it is, so positions need no map.
import { stripTypeScriptTypes } from 'node:module';

// Node says each time that this may change. The gates would notice.
const { emitWarning } = process;
process.emitWarning = (warning, ...rest) => {
	if (!String(warning).includes('stripTypeScriptTypes')) emitWarning.call(process, warning, ...rest);
};

export const is_typescript = (path) => /\.[mc]?tsx?$/.test(path);
export function without_types(text) {
	try {
		return stripTypeScriptTypes(text);
	} catch (e) {
		throw Object.assign(new SyntaxError(e.message), { cannot_compile: true });
	}
}
