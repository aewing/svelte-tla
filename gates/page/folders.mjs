// Which item runs which folder of the web platform tests.
export const folders = {
	5: ['url'],
	7: [
		'dom',
		'domparsing',
		'html/syntax',
		'html/dom',
		'html/infrastructure',
		'html/the-xhtml-syntax',
		'html/obsolete',
		'css/selectors',
		'shadow-dom',
		'custom-elements',
		'trusted-types'
	],
	8: [
		'dom/events',
		'uievents',
		'input-events',
		'selection',
		'focus',
		'inert',
		'accname',
		'html-aam',
		'wai-aria',
		'html/semantics',
		'html/interaction',
		'html/editing',
		'html/rendering',
		'html/user-activation',
		'html/browsers',
		'intersection-observer',
		'resize-observer',
		'fullscreen',
		'pointerlock',
		'page-visibility',
		'css/mediaqueries',
		'css/cssom-view',
		'webstorage',
		'FileAPI',
		'close-watcher'
	],
	9: ['dom/abort', 'html/webappapis', 'web-animations', 'hr-time', 'requestidlecallback']
};

/** Folders of tests for what the design covers and only Chrome ships. Chrome alone decides what is asked there. */
export const chrome_decides = ['customizable-select', 'customizable-select-listbox', 'customizable-select-multiple-popup'].map(
	(f) => `html/semantics/forms/the-select-element/${f}`
);

/** Folders of the checkout that no item runs, and why. */
export const folders_left_out = {
	'html/canvas': 'drawing on a canvas is refused',
	'html/anonymous-iframe': 'documents in frames are refused',
	'html/capability-delegation': 'documents in frames are refused',
	'html/cross-origin-embedder-policy': 'response headers',
	'html/cross-origin-opener-policy': 'response headers',
	'html/document-isolation-policy': 'response headers',
	'html/iana': 'media types of files',
	'html/links': 'following links leaves the page',
	'html/meta': 'metadata of the suite',
	'html/resources': 'files used by other tests',
	'html/tools': 'files used by other tests'
};

/** The item that runs a test. The longest folder decides, so dom/events is not part of dom. */
export function item_of(path) {
	let best = [0, null];
	for (const [item, names] of Object.entries(folders))
		for (const f of names) if (path.startsWith(`${f}/`) && f.length > best[0]) best = [f.length, +item];
	return best[1];
}
