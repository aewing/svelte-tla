// Turns JavaScript into a program image, the only form in which the engine takes a program. acorn, which Svelte uses too,
// does the parsing. This file only changes the shape of its trees. The layout is described in kinds.mjs.
import { Parser, tokTypes } from 'acorn';
import import_phases from 'acorn-import-phases';
import { binary, function_flags as F, kinds, member_flags as M, phases, unary, variables } from './kinds.mjs';

const number_of = Object.fromEntries(kinds.map((k, i) => [k, i]));
const without_parentheses = (n) => (n.type === 'ParenthesizedExpression' ? without_parentheses(n.expression) : n);
const not_called = new Set(
	'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return switch this throw true try typeof var void while with'.split(
		' '
	)
);
/** Two rules that acorn lacks. `new import.source(x)` is an error, as `new import(x)` is. And outside strict code
 *  `f() = 1` is no syntax error: f is called, and then a ReferenceError is thrown. */
const missing_rules = (Base) =>
	class extends Base {
		inside_pattern = false;
		parseExprImport(in_new) {
			const made = super.parseExprImport(in_new);
			if (in_new && made.type === 'ImportExpression') this.raise(made.start, 'Cannot use new with import()');
			return made;
		}
		/** `import source from from 'x'` names what it imports `from`. */
		parseImportSpecifiers() {
			const space = '(?:\\s|//.*|/\\*[^]*?\\*/)+';
			if (
				!this.isContextual('source') ||
				!new RegExp(`^${space}from${space}from(?![\\p{ID_Continue}$])`, 'u').test(this.input.slice(this.end))
			)
				return super.parseImportSpecifiers();
			this.next();
			this._phase = 'source';
			return Parser.prototype.parseImportSpecifiers.call(this);
		}
		/** Where V8 says that a call is: at the name just before the arguments, or else at the arguments. */
		parseSubscript(base, ...rest) {
			const before = this.input.slice(this.lastTokStart, this.lastTokEnd),
				named = this.type === tokTypes.parenL && /^[\p{ID_Start}$_#\\]/u.test(before) && !not_called.has(before);
			let from = named ? this.lastTokStart : this.start;
			if (!named && this.type === tokTypes.questionDot) {
				from = this.pos;
				while (/\s/.test(this.input[from])) from++;
			}
			const made = super.parseSubscript(base, ...rest);
			if (made !== base && made.type === 'CallExpression') made.from = from;
			return made;
		}
		is_call_target(node, binding) {
			return !this.strict && !binding && !this.inside_pattern && without_parentheses(node).type === 'CallExpression';
		}
		toAssignable(node, binding, errors) {
			if (node && this.is_call_target(node, binding)) return node;
			const outer = this.inside_pattern;
			this.inside_pattern = true;
			try {
				return super.toAssignable(node, binding, errors);
			} finally {
				this.inside_pattern = outer;
			}
		}
		checkLValSimple(node, binding, clashes) {
			if (this.is_call_target(node, binding) && !/^(&&|\|\||\?\?)=$/.test(this.value)) return;
			super.checkLValSimple(node, binding, clashes);
		}
	};
const JavaScript = Parser.extend(import_phases(), missing_rules);

export const parse = (text, module) =>
	JavaScript.parse(text, {
		ecmaVersion: 'latest',
		sourceType: module ? 'module' : 'script',
		allowHashBang: true,
		preserveParens: true
	});

/** Collects the nodes, lists, strings and numbers of an image. Files share strings. */
export class Image {
	nodes = [0, 0, 0, 0, 0, 0, 0, 0];
	lists = [0];
	texts = [];
	text_numbers = new Map();
	numbers = [];
	files = [];

	text(s) {
		let n = this.text_numbers.get(s);
		if (n === undefined) this.text_numbers.set(s, (n = this.texts.push(s) - 1));
		return n;
	}

	list(items) {
		if (!items.length) return 0;
		const at = this.lists.length;
		this.lists.push(items.length);
		for (const x of items) this.lists.push(x);
		return at;
	}

	node(kind, from, flags = 0, a = 0, b = 0, c = 0, d = 0) {
		this.nodes.push(number_of[kind], flags, from.start, from.end, a, b, c, d);
		return this.nodes.length / 8 - 1;
	}

	/** One file. `tree` is what acorn made of it, or the error it gave. `found` has names of modules that it asks for, each
	 *  followed by the path of the file that is meant. */
	add(path, module, text, tree, found = []) {
		const at = {
			path: this.text(path),
			kind: module ? 1 : 0,
			source: this.text(text),
			root: 0,
			error: 0,
			found: this.list(found.map((s) => this.text(s)))
		};
		if (tree instanceof Error) at.error = this.text(tree.message) + 1;
		else at.root = new Shape(this, text).program(tree, module);
		this.files.push(at);
	}

	/** A file that is no program, and one that is not there. */
	add_data(path, kind, text) {
		const number = { json: 2, text: 4, css: 5 }[kind];
		this.files.push({ path: this.text(path), kind: number, source: this.text(text), root: 0, error: 0, found: 0 });
	}
	add_missing(path) {
		this.files.push({ path: this.text(path), kind: 3, source: this.text(''), root: 0, error: 0, found: 0 });
	}

	/** Everything in 32-bit words, except the characters of strings, which come last. */
	encode() {
		const files = this.files.flatMap((f) => [f.path, f.kind, f.source, f.root, f.error, f.found]);
		const wide = this.texts.map((t) => /[^\x00-\xff]/.test(t)),
			sizes = this.texts.map((t, i) => ((t.length << 1) | wide[i]) >>> 0);
		const head = [
			0x314c5453,
			kinds.length,
			this.files.length,
			this.texts.length,
			this.numbers.length,
			this.lists.length,
			this.nodes.length / 8
		];
		const words = (w) => Buffer.from(Uint32Array.from(w).buffer);
		return Buffer.concat([
			words(head),
			words(files),
			words(sizes),
			Buffer.from(Float64Array.from(this.numbers).buffer),
			words(this.lists),
			words(this.nodes),
			...this.texts.map((t, i) => Buffer.from(t, wide[i] ? 'utf16le' : 'latin1'))
		]);
	}
}

const is_strict = (body) => body.some((s) => s.directive === 'use strict');

/** Changes one tree. Whether code is strict is worked out here, because acorn does not say. */
class Shape {
	strict = false;
	constructor(image, source) {
		this.image = image;
		this.source = source;
	}

	program(tree, module) {
		this.strict = module || is_strict(tree.body);
		return this.image.node('Program', tree, +this.strict, this.all(tree.body));
	}

	all(nodes) {
		return this.image.list(nodes.map((n) => (n ? this.node(n) : 0)));
	}
	maybe(node) {
		return node ? this.node(node) : 0;
	}
	name(node) {
		return this.image.text(node.type === 'Literal' ? node.value : node.name);
	}
	attributes(list = []) {
		return this.image.list(list.flatMap((a) => [this.name(a.key), this.image.text(a.value.value)]));
	}

	node(n) {
		const make = this[n.type];
		if (!make) throw new Error(`no shape for ${n.type}`);
		return make.call(this, n);
	}

	ExpressionStatement(n) {
		return this.image.node('ExprStmt', n, 0, this.node(n.expression));
	}
	BlockStatement(n) {
		return this.image.node('Block', n, 0, this.all(n.body));
	}
	EmptyStatement(n) {
		return this.image.node('Empty', n);
	}
	DebuggerStatement(n) {
		return this.image.node('Debugger', n);
	}
	IfStatement(n) {
		return this.image.node('If', n, 0, this.node(n.test), this.node(n.consequent), this.maybe(n.alternate));
	}
	ForStatement(n) {
		return this.image.node('For', n, 0, this.maybe(n.init), this.maybe(n.test), this.maybe(n.update), this.node(n.body));
	}
	ForInStatement(n) {
		return this.image.node('ForIn', n, 0, this.node(n.left), this.node(n.right), this.node(n.body));
	}
	ForOfStatement(n) {
		return this.image.node('ForOf', n, +n.await, this.node(n.left), this.node(n.right), this.node(n.body));
	}
	WhileStatement(n) {
		return this.image.node('While', n, 0, this.node(n.test), this.node(n.body));
	}
	DoWhileStatement(n) {
		return this.image.node('DoWhile', n, 0, this.node(n.test), this.node(n.body));
	}
	ReturnStatement(n) {
		return this.image.node('Return', n, 0, this.maybe(n.argument));
	}
	ThrowStatement(n) {
		return this.image.node('Throw', n, 0, this.node(n.argument));
	}
	TryStatement(n) {
		return this.image.node(
			'Try',
			n,
			0,
			this.node(n.block),
			this.maybe(n.handler?.param),
			this.maybe(n.handler?.body),
			this.maybe(n.finalizer)
		);
	}
	SwitchStatement(n) {
		return this.image.node('Switch', n, 0, this.node(n.discriminant), this.all(n.cases));
	}
	SwitchCase(n) {
		return this.image.node('Case', n, 0, this.maybe(n.test), this.all(n.consequent));
	}
	BreakStatement(n) {
		return this.image.node('Break', n, 0, n.label ? this.name(n.label) + 1 : 0);
	}
	ContinueStatement(n) {
		return this.image.node('Continue', n, 0, n.label ? this.name(n.label) + 1 : 0);
	}
	LabeledStatement(n) {
		return this.image.node('Labeled', n, 0, this.name(n.label), this.node(n.body));
	}
	WithStatement(n) {
		return this.image.node('With', n, 0, this.node(n.object), this.node(n.body));
	}
	VariableDeclaration(n) {
		return this.image.node('Var', n, variables.indexOf(n.kind), this.all(n.declarations));
	}
	VariableDeclarator(n) {
		return this.image.node('Declarator', n, 0, this.node(n.id), this.maybe(n.init));
	}
	FunctionDeclaration(n) {
		return this.image.node('FunctionDecl', n, 0, this.function(n));
	}
	ClassDeclaration(n) {
		return this.image.node('ClassDecl', n, 0, this.class(n));
	}

	ImportDeclaration(n) {
		return this.image.node(
			'Import',
			n,
			phases.indexOf(n.phase ?? null),
			this.all(n.specifiers),
			this.name(n.source),
			this.attributes(n.attributes)
		);
	}
	ImportSpecifier(n) {
		return this.image.node('ImportSpec', n, 0, this.name(n.imported) + 1, this.node(n.local));
	}
	ImportDefaultSpecifier(n) {
		return this.image.node('ImportSpec', n, 0, this.image.text('default') + 1, this.node(n.local));
	}
	ImportNamespaceSpecifier(n) {
		return this.image.node('ImportSpec', n, 0, 0, this.node(n.local));
	}
	ExportNamedDeclaration(n) {
		return this.image.node(
			'ExportNamed',
			n,
			0,
			this.maybe(n.declaration),
			this.all(n.specifiers),
			n.source ? this.name(n.source) + 1 : 0,
			this.attributes(n.attributes)
		);
	}
	ExportSpecifier(n) {
		return this.image.node('ExportSpec', n, 0, this.name(n.local), this.name(n.exported));
	}
	ExportDefaultDeclaration(n) {
		return this.image.node('ExportDefault', n, 0, this.node(n.declaration));
	}
	ExportAllDeclaration(n) {
		return this.image.node(
			'ExportAll',
			n,
			0,
			n.exported ? this.name(n.exported) + 1 : 0,
			this.name(n.source),
			this.attributes(n.attributes)
		);
	}

	/** `from` is where the function's text starts, which for a method is its name. */
	function(n, flags = 0, from = n) {
		const outer = this.strict,
			body = n.body.type === 'BlockStatement' ? n.body.body : null;
		this.strict ||= !!body && is_strict(body);
		if (n.async) flags |= F.async;
		if (n.generator) flags |= F.generator;
		if (n.type === 'ArrowFunctionExpression') flags |= F.arrow;
		if (this.strict) flags |= F.strict;
		if (!body) flags |= F.expression;
		if (n.params.every((p) => p.type === 'Identifier')) flags |= F.simple;
		const made = this.image.node('Function', from, flags, this.maybe(n.id), this.all(n.params), this.node(n.body));
		this.strict = outer;
		return made;
	}
	FunctionExpression(n) {
		return this.function(n);
	}
	ArrowFunctionExpression(n) {
		return this.function(n);
	}

	class(n) {
		const outer = this.strict,
			members = [];
		this.strict = true;
		const id = this.maybe(n.id),
			parent = this.maybe(n.superClass);
		let constructor = 0;
		for (const m of n.body.body) {
			if (m.type === 'MethodDefinition' && m.kind === 'constructor')
				constructor = this.function(m.value, F.method | F.constructor | (n.superClass ? F.derived : 0), n);
			else members.push(this.node(m));
		}
		this.strict = outer;
		return this.image.node('Class', n, 0, id, parent, this.image.list(members), constructor);
	}
	ClassExpression(n) {
		return this.class(n);
	}

	/** A key that is written as a name becomes text. The engine turns a number into text. */
	key(n) {
		return !n.computed && n.key.type === 'Identifier'
			? this.image.node('Str', n.key, 0, this.image.text(n.key.name))
			: this.node(n.key);
	}
	MethodDefinition(n) {
		const kind = { get: M.get, set: M.set, method: 0 }[n.kind],
			f = F.method | { get: F.getter, set: F.setter, method: 0 }[n.kind];
		return this.image.node(
			'Method',
			n,
			kind | M.method | (n.computed && M.computed) | (n.static && M.static),
			this.key(n),
			this.function(n.value, f, n.static ? { start: this.after_static(n), end: n.end } : n)
		);
	}
	/** The text of a static method starts at the first word after `static`. */
	after_static(n) {
		const gap = /(?:\s|\/\/.*|\/\*[^]*?\*\/)*/y;
		gap.lastIndex = n.start + 'static'.length;
		gap.test(this.source);
		return gap.lastIndex;
	}
	PropertyDefinition(n) {
		return this.image.node('Field', n, (n.computed && M.computed) | (n.static && M.static), this.key(n), this.maybe(n.value));
	}
	StaticBlock(n) {
		return this.image.node('StaticBlock', n, 0, this.all(n.body));
	}

	Identifier(n) {
		return this.image.node('Ident', n, 0, this.image.text(n.name));
	}
	PrivateIdentifier(n) {
		return this.image.node('PrivateName', n, 0, this.image.text(n.name));
	}
	Literal(n) {
		if (n.regex) return this.image.node('Regex', n, 0, this.image.text(n.regex.pattern), this.image.text(n.regex.flags));
		if (n.bigint !== undefined) return this.image.node('BigInt', n, 0, this.image.text(String(BigInt(n.bigint))));
		if (typeof n.value === 'number') return this.image.node('Num', n, 0, this.image.numbers.push(n.value) - 1);
		if (typeof n.value === 'string') return this.image.node('Str', n, 0, this.image.text(n.value));
		return this.image.node(n.value === null ? 'Null' : n.value ? 'True' : 'False', n);
	}
	TemplateLiteral(n) {
		return this.image.node(
			'Template',
			n,
			0,
			this.image.list(n.quasis.map((q) => this.image.text(q.value.cooked))),
			this.all(n.expressions)
		);
	}
	TaggedTemplateExpression(n) {
		const { quasis, expressions } = n.quasi;
		return this.image.node(
			'Tagged',
			n,
			0,
			this.node(n.tag),
			this.image.list(quasis.map((q) => (q.value.cooked == null ? 0 : this.image.text(q.value.cooked) + 1))),
			this.image.list(quasis.map((q) => this.image.text(q.value.raw))),
			this.all(expressions)
		);
	}
	/** Parentheses only matter around a name, which then does not name the function assigned to it. */
	ParenthesizedExpression(n) {
		const inner = this.node(n.expression);
		if (this.image.nodes[inner * 8] === number_of.Ident) this.image.nodes[inner * 8 + 1] = 1;
		return inner;
	}
	ThisExpression(n) {
		return this.image.node('This', n);
	}
	Super(n) {
		return this.image.node('Super', n);
	}
	ArrayExpression(n) {
		return this.image.node('Array', n, 0, this.all(n.elements));
	}
	SpreadElement(n) {
		return this.image.node('Spread', n, 0, this.node(n.argument));
	}
	ObjectExpression(n) {
		return this.image.node('Object', n, 0, this.all(n.properties));
	}
	Property(n) {
		const kind = { get: M.get, set: M.set, init: 0 }[n.kind],
			special = n.method || n.kind !== 'init';
		const value = special
			? this.function(n.value, F.method | { get: F.getter, set: F.setter, init: 0 }[n.kind], n)
			: this.node(n.value);
		return this.image.node(
			'Prop',
			n,
			kind | (n.method && M.method) | (n.computed && M.computed) | (n.shorthand && M.shorthand),
			this.key(n),
			value
		);
	}
	UnaryExpression(n) {
		return this.image.node('Unary', n, unary.indexOf(n.operator), this.node(n.argument));
	}
	UpdateExpression(n) {
		return this.image.node('Update', n, (n.operator === '--' ? 1 : 0) | (n.prefix ? 2 : 0), this.node(n.argument));
	}
	BinaryExpression(n) {
		return this.image.node('Binary', n, binary.indexOf(n.operator), this.node(n.left), this.node(n.right));
	}
	LogicalExpression(n) {
		return this.image.node('Logical', n, ['&&', '||', '??'].indexOf(n.operator), this.node(n.left), this.node(n.right));
	}
	AssignmentExpression(n) {
		const operator = n.operator.slice(0, -1),
			logical = ['&&', '||', '??'].indexOf(operator);
		return this.image.node(
			'Assign',
			n,
			logical >= 0 ? 101 + logical : operator ? 1 + binary.indexOf(operator) : 0,
			this.node(n.left),
			this.node(n.right)
		);
	}
	ConditionalExpression(n) {
		return this.image.node('Cond', n, 0, this.node(n.test), this.node(n.consequent), this.node(n.alternate));
	}
	CallExpression(n) {
		return this.image.node('Call', n, +!!n.optional, this.node(n.callee), this.all(n.arguments), n.from ?? n.start);
	}
	NewExpression(n) {
		return this.image.node('New', n, 0, this.node(n.callee), this.all(n.arguments));
	}
	MemberExpression(n) {
		return this.image.node(
			'Member',
			n,
			(n.optional ? 1 : 0) | (n.computed ? 2 : 0),
			this.node(n.object),
			this.key({ computed: n.computed, key: n.property })
		);
	}
	ChainExpression(n) {
		return this.image.node('Chain', n, 0, this.node(n.expression));
	}
	SequenceExpression(n) {
		return this.image.node('Seq', n, 0, this.all(n.expressions));
	}
	YieldExpression(n) {
		return this.image.node('Yield', n, +n.delegate, this.maybe(n.argument));
	}
	AwaitExpression(n) {
		return this.image.node('Await', n, 0, this.node(n.argument));
	}
	ImportExpression(n) {
		return this.image.node('ImportCall', n, phases.indexOf(n.phase ?? null), this.node(n.source), this.maybe(n.options));
	}
	MetaProperty(n) {
		return this.image.node(n.meta.name === 'new' ? 'NewTarget' : 'ImportMeta', n);
	}

	ArrayPattern(n) {
		return this.image.node('ArrayPat', n, 0, this.all(n.elements));
	}
	ObjectPattern(n) {
		return this.image.node('ObjectPat', n, 0, this.all(n.properties));
	}
	RestElement(n) {
		return this.image.node('Rest', n, 0, this.node(n.argument));
	}
	AssignmentPattern(n) {
		return this.image.node('Default', n, 0, this.node(n.left), this.node(n.right));
	}
}
