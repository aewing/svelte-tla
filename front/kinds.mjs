// The nodes of a program image. A node is eight 32-bit words: kind, flags, start, end, and four fields named a to d.
// The order of the names is their number. engine/tree.blood has the same list, and gates/selftest.mjs compares the two.
// "list" is an offset into the lists of the image, where a length and then the items are. "text" is the number of a
// string, "text?" is that plus one, or 0 for none. A node is given by its number, and 0 is no node.
export const kinds = [
	'None',
	// Statements
	'Program', // a: list of statements. flags: strict
	'ExprStmt', // a: expression
	'Block', // a: list
	'Empty',
	'If', // a: test, b: then, c: else
	'For', // a: declaration or expression, b: test, c: update, d: body
	'ForIn', // a: left, b: right, c: body
	'ForOf', // a: left, b: right, c: body. flags: await
	'While', // a: test, b: body
	'DoWhile', // a: test, b: body
	'Return', // a: expression
	'Throw', // a: expression
	'Try', // a: block, b: pattern, c: handler, d: finalizer
	'Switch', // a: value, b: list of Case
	'Case', // a: test or nothing for the default, b: list
	'Break', // a: text?
	'Continue', // a: text?
	'Labeled', // a: text, b: statement
	'With', // a: object, b: body
	'Debugger',
	'Var', // a: list of Declarator. flags: which kind of variable
	'Declarator', // a: pattern, b: initial value
	'FunctionDecl', // a: Function
	'ClassDecl', // a: Class
	'Import', // a: list of ImportSpec, b: text of the module, c: list of attributes, name and value in turn. flags: phase
	'ImportSpec', // a: text?, or 0 for the whole namespace, b: Ident
	'ExportNamed', // a: declaration, b: list of ExportSpec, c: text? of the module, d: list of attributes
	'ExportSpec', // a: text of the inner name, b: text of the outer one
	'ExportDefault', // a: declaration or expression
	'ExportAll', // a: text? of the outer name, b: text of the module, c: list of attributes
	// Functions and classes
	'Function', // a: Ident or nothing, b: list of patterns, c: Block or expression. flags: see function_flags
	'Class', // a: Ident or nothing, b: parent class, c: list of members, d: the constructor's Function
	'Method', // a: key, b: Function. flags: see member_flags
	'Field', // a: key, b: value. flags: see member_flags
	'StaticBlock', // a: list of statements
	// Expressions
	'Ident', // a: text. flags: 1 if it stands in parentheses
	'Num', // a: number of the literal
	'Str', // a: text
	'Template', // a: list of text, b: list of expressions
	'Tagged', // a: tag, b: list of text?, c: list of text, d: list of expressions
	'Regex', // a: text of the pattern, b: text of the flags
	'BigInt', // a: text in decimal digits
	'True',
	'False',
	'Null',
	'This',
	'Super',
	'Array', // a: list, with 0 for a hole
	'Spread', // a: expression
	'Object', // a: list of Prop or Spread
	'Prop', // a: key, b: value. flags: see member_flags
	'Unary', // a: operand. flags: which operator
	'Update', // a: target. flags: 1 for --, 2 if it stands before the target
	'Binary', // a, b: operands. flags: which operator
	'Logical', // a, b: operands. flags: 0 for &&, 1 for ||, 2 for ??
	'Assign', // a: target, b: value. flags: 0 for =, or 1 plus the binary operator, or 101 to 103 for the logical ones
	'Cond', // a: test, b, c: values
	'Call', // a: callee, b: list of arguments. flags: 1 if optional
	'New', // a: callee, b: list of arguments
	'Member', // a: object, b: key. flags: 1 if optional, 2 if the key is computed
	'PrivateName', // a: text without the #
	'Chain', // a: expression in which ?. leaves the whole
	'Seq', // a: list
	'Yield', // a: value. flags: 1 for yield*
	'Await', // a: value
	'ImportCall', // a: module, b: options. flags: phase
	'NewTarget',
	'ImportMeta',
	// Patterns
	'ArrayPat', // a: list, with 0 for a hole
	'ObjectPat', // a: list of Prop or Rest
	'Rest', // a: pattern
	'Default' // a: pattern, b: value
];

export const function_flags = {
	async: 1,
	generator: 2,
	arrow: 4,
	strict: 8,
	expression: 16,
	method: 32,
	getter: 64,
	setter: 128,
	constructor: 256,
	derived: 512,
	simple: 1024
};
export const member_flags = { get: 1, set: 2, computed: 4, static: 8, method: 16, shorthand: 32 };
export const variables = ['var', 'let', 'const', 'using', 'await using'];
export const unary = ['-', '+', '!', '~', 'typeof', 'void', 'delete'];
export const binary = [
	'+',
	'-',
	'*',
	'/',
	'%',
	'**',
	'<<',
	'>>',
	'>>>',
	'&',
	'|',
	'^',
	'<',
	'>',
	'<=',
	'>=',
	'==',
	'!=',
	'===',
	'!==',
	'instanceof',
	'in'
];
export const phases = [null, 'source', 'defer'];
