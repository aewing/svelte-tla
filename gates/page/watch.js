// Runs inside a page before anything else, when Chrome is watched. Reports each use of something that the browser model
// refuses (section 5.3 of the design). What cannot be seen from inside is watched from outside, in chrome.mjs.
(() => {
	const seen = new Set(),
		tell = used;
	/** What the suite's own harness does is not the test's doing. The first line with an address is the caller's. */
	const report = (name) => {
		if (seen.has(name)) return;
		const lines = new Error().stack.split('\n'),
			caller = lines.find((l) => /https?:/.test(l));
		// Nor is it that the gate looks where to point.
		if (!caller && lines.some((l) => /__middle|__pointed|alone_at/.test(l))) return;
		if (caller && /\/resources\/(testharness|testharnessreport|testdriver[\w-]*)\.js/.test(caller)) return;
		(seen.add(name), tell(name));
	};
	const wrap = (object, key, name, when = () => true) => {
		const d = object && Object.getOwnPropertyDescriptor(object, key);
		if (!d?.configurable) return;
		const around = (f) =>
			f &&
			function (...args) {
				if (when.call(this, ...args)) report(name);
				return new.target ? Reflect.construct(f, args, new.target) : Reflect.apply(f, this, args);
			};
		if (typeof d.value === 'function') {
			const f = around(d.value);
			if (d.value.prototype) {
				f.prototype = d.value.prototype;
				Object.setPrototypeOf(f, d.value);
			}
			(Object.defineProperty(f, 'name', { value: d.value.name }), Object.defineProperty(f, 'length', { value: d.value.length }));
			Object.defineProperty(object, key, { ...d, value: f });
		} else Object.defineProperty(object, key, { ...d, get: around(d.get), set: /^scroll/.test(key) ? around(d.set) : d.set });
	};
	const all = (objects, keys, name, when) => {
		for (const o of objects) for (const k of keys) wrap(o?.prototype ?? o, k, name, when);
	};
	const box = ['Width', 'Height', 'Top', 'Left'];
	all(
		[Element, HTMLElement],
		[
			...box.flatMap((b) => [`offset${b}`, `client${b}`, `scroll${b}`]),
			'offsetParent',
			'getBoundingClientRect',
			'getClientRects',
			'scroll',
			'scrollTo',
			'scrollBy',
			'checkVisibility',
			'innerText',
			'outerText',
			'currentCSSZoom'
		],
		'layout'
	);
	all([Range], ['getBoundingClientRect', 'getClientRects'], 'layout');
	all(
		[Document, ShadowRoot],
		['elementFromPoint', 'elementsFromPoint', 'caretPositionFromPoint', 'caretRangeFromPoint', 'scrollingElement'],
		'layout'
	);
	all(
		[window],
		[
			'getComputedStyle',
			'matchMedia',
			'scrollX',
			'scrollY',
			'pageXOffset',
			'pageYOffset',
			'innerWidth',
			'innerHeight',
			'outerWidth',
			'outerHeight',
			'scroll',
			'scrollTo',
			'scrollBy',
			'IntersectionObserver',
			'ResizeObserver',
			'visualViewport'
		],
		'layout'
	);
	// Moving the caret by line or word depends on how text is laid out.
	all([Selection], ['modify'], 'layout');
	all([MouseEvent], ['offsetX', 'offsetY'], 'layout');
	all([HTMLImageElement], ['width', 'height', 'x', 'y'], 'layout');
	// Which of several files a picture shows, and whether a lazy one loads, depends on the window. That counts once a page
	// looks at the picture or waits for it.
	const waited_for = new Set(),
		was_lazy = new WeakSet(),
		is_lazy = (e) => e instanceof HTMLImageElement && e.isConnected && e.getAttribute('loading')?.toLowerCase() === 'lazy',
		sized = /\s\d+w\b/;
	const by_window = (e) => {
		const all = [
				e,
				...(e.parentNode instanceof HTMLPictureElement ? [...e.parentNode.children].filter((s) => s.localName === 'source') : [])
			],
			sets = all.map((x) => x.getAttribute('srcset') ?? '');
		return (
			is_lazy(e) ||
			was_lazy.has(e) ||
			all.some((x) => x !== e && x.hasAttribute('media')) ||
			sets.some((s) => sized.test(s)) ||
			sets.flatMap((s) => s.split(/,\s/)).filter((s) => s.trim()).length + (e.getAttribute('src') ? 1 : 0) > 1
		);
	};
	all([HTMLImageElement], ['naturalWidth', 'naturalHeight', 'decode', 'currentSrc', 'complete'], 'layout', function () {
		return by_window(this);
	});
	const lazy_before = (o, k, d, part, when) =>
		Object.defineProperty(o, k, {
			...d,
			[part]: Object.defineProperties(
				function (...args) {
					if (when(...args) && is_lazy(this)) was_lazy.add(this);
					return Reflect.apply(d[part], this, args);
				},
				{ name: { value: d[part].name }, length: { value: d[part].length } }
			)
		});
	lazy_before(
		HTMLImageElement.prototype,
		'loading',
		Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'loading'),
		'set',
		() => true
	);
	for (const k of ['setAttribute', 'removeAttribute'])
		lazy_before(Element.prototype, k, Object.getOwnPropertyDescriptor(Element.prototype, k), 'value', (name) =>
			/^loading$/i.test(name)
		);
	const arrives = (type) => type === 'load' || type === 'error',
		look = (e) => {
			if (by_window(e)) report('layout');
		};
	const listen = EventTarget.prototype.addEventListener;
	EventTarget.prototype.addEventListener = {
		addEventListener(type, ...rest) {
			if (this instanceof HTMLImageElement && arrives(type)) waited_for.add(this);
			return Reflect.apply(listen, this, [type, ...rest]);
		}
	}.addEventListener;
	Object.defineProperty(EventTarget.prototype.addEventListener, 'length', { value: 2 });
	for (const type of ['onload', 'onerror']) {
		const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, type);
		Object.defineProperty(HTMLElement.prototype, type, {
			...d,
			set: Object.defineProperty(
				function (f) {
					if (this instanceof HTMLImageElement) waited_for.add(this);
					d.set.call(this, f);
				},
				'name',
				{ value: `set ${type}` }
			)
		});
	}
	const hidden = (name, value) => Object.defineProperty(globalThis, name, { value });
	hidden('__pictures', () => {
		for (const e of [...waited_for, ...[...document.images].filter((e) => e.hasAttribute('onload') || e.hasAttribute('onerror'))])
			look(e);
	});
	// A pointer that goes down in text puts the caret where the layout says.
	let pointed = false;
	hidden('__pointed', () => {
		const e = document.activeElement,
			s = selection();
		pointed =
			(typeof e?.value === 'string' && typeof start.call(e) === 'number' && e.value.length > 0) ||
			(s?.anchorNode?.nodeType === 3 && s.anchorNode.data.length > 0);
	});
	const selection = getSelection.bind(globalThis),
		starts = [HTMLInputElement, HTMLTextAreaElement].map(
			(o) => Object.getOwnPropertyDescriptor(o.prototype, 'selectionStart').get
		),
		start = {
			call: (e) =>
				e instanceof HTMLInputElement ? starts[0].call(e) : e instanceof HTMLTextAreaElement ? starts[1].call(e) : null
		};
	const resets = (objects, keys) => {
		for (const o of objects)
			for (const k of keys) {
				const d = Object.getOwnPropertyDescriptor(o.prototype, k);
				if (d)
					Object.defineProperty(o.prototype, k, {
						...d,
						value: Object.defineProperties(
							function (...args) {
								pointed = false;
								return Reflect.apply(d.value, this, args);
							},
							{ name: { value: k }, length: { value: d.value.length } }
						)
					});
			}
	};
	all(
		[Selection],
		[
			'anchorOffset',
			'focusOffset',
			'baseOffset',
			'extentOffset',
			'getRangeAt',
			'toString',
			'isCollapsed',
			'type',
			'direction',
			'extend'
		],
		'layout',
		() => pointed
	);
	all([HTMLInputElement, HTMLTextAreaElement], ['selectionStart', 'selectionEnd', 'selectionDirection'], 'layout', () => pointed);
	resets([Selection], ['collapse', 'setPosition', 'selectAllChildren', 'removeAllRanges', 'empty', 'setBaseAndExtent']);
	resets([HTMLInputElement, HTMLTextAreaElement], ['select', 'setSelectionRange']);
	all([HTMLCanvasElement], ['getContext', 'toDataURL', 'toBlob', 'transferControlToOffscreen', 'captureStream'], 'canvas');
	all([window], ['createImageBitmap', 'OffscreenCanvas'], 'canvas');
	all([window], ['Worker', 'SharedWorker'], 'worker');
	all([self.Worklet], ['addModule'], 'worker');
	all([self.ServiceWorkerContainer], ['register', 'controller', 'ready', 'getRegistration', 'getRegistrations'], 'worker');
	all([window], ['WebSocket', 'EventSource', 'WebTransport'], 'network');
	all([Navigator], ['sendBeacon'], 'network');
	all(
		[HTMLIFrameElement, HTMLFrameElement, HTMLObjectElement, HTMLEmbedElement],
		['contentWindow', 'contentDocument', 'getSVGDocument'],
		'frame'
	);
	all([window], ['open'], 'frame');
	all(
		[HTMLMediaElement],
		[
			'play',
			'load',
			'currentTime',
			'duration',
			'readyState',
			'networkState',
			'captureStream',
			'videoWidth',
			'videoHeight',
			'buffered',
			'seekable',
			'played'
		],
		'media'
	);
	all([self.MediaDevices], ['getUserMedia', 'getDisplayMedia', 'enumerateDevices'], 'media');
	all([window], ['SharedArrayBuffer'], 'worker');
	// Text given to an attribute for a listener is run as code later.
	all(
		[Element],
		['setAttribute', 'toggleAttribute'],
		'eval',
		(name, value) => /^on/i.test(name) && value !== undefined && name.toLowerCase() in HTMLElement.prototype
	);
	all(
		[Element],
		['setAttributeNS'],
		'eval',
		(ns, name, value) => !ns && /^on/i.test(name) && value !== undefined && name.toLowerCase() in HTMLElement.prototype
	);
})();
