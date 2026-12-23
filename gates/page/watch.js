// Runs inside a page before anything else, when Chrome is watched. Reports each use of something that the browser model
// refuses (section 5.3 of the design). What cannot be seen from inside is watched from outside, in chrome.mjs.
(() => {
	const seen = new Set(), tell = used;
	/** What the suite's own harness does is not the test's doing. The first line with an address is the caller's. */
	const report = (name) => {
		if (seen.has(name)) return;
		const lines = new Error().stack.split('\n'), caller = lines.find((l) => /https?:/.test(l));
		// Nor is it that the gate looks where to point.
		if (!caller && lines.some((l) => l.includes('__middle'))) return;
		if (caller && /\/resources\/(testharness|testharnessreport|testdriver[\w-]*)\.js/.test(caller)) return;
		seen.add(name), tell(name);
	};
	const wrap = (object, key, name, when = () => true) => {
		const d = object && Object.getOwnPropertyDescriptor(object, key);
		if (!d?.configurable) return;
		const around = (f) => f && function (...args) { if (when.call(this, ...args)) report(name); return new.target ? Reflect.construct(f, args, new.target) : Reflect.apply(f, this, args); };
		if (typeof d.value === 'function') {
			const f = around(d.value);
			if (d.value.prototype) { f.prototype = d.value.prototype; Object.setPrototypeOf(f, d.value); }
			Object.defineProperty(f, 'name', { value: d.value.name }), Object.defineProperty(f, 'length', { value: d.value.length });
			Object.defineProperty(object, key, { ...d, value: f });
		} else Object.defineProperty(object, key, { ...d, get: around(d.get), set: /^scroll/.test(key) ? around(d.set) : d.set });
	};
	const all = (objects, keys, name, when) => { for (const o of objects) for (const k of keys) wrap(o?.prototype ?? o, k, name, when); };
	const box = ['Width', 'Height', 'Top', 'Left'];
	all([Element, HTMLElement], [...box.flatMap((b) => [`offset${b}`, `client${b}`, `scroll${b}`]), 'offsetParent', 'getBoundingClientRect', 'getClientRects', 'scroll', 'scrollTo', 'scrollBy', 'checkVisibility', 'innerText', 'outerText', 'currentCSSZoom'], 'layout');
	all([Range], ['getBoundingClientRect', 'getClientRects'], 'layout');
	all([Document, ShadowRoot], ['elementFromPoint', 'elementsFromPoint', 'caretPositionFromPoint', 'caretRangeFromPoint', 'scrollingElement'], 'layout');
	all([window], ['getComputedStyle', 'matchMedia', 'scrollX', 'scrollY', 'pageXOffset', 'pageYOffset', 'innerWidth', 'innerHeight', 'outerWidth', 'outerHeight', 'scroll', 'scrollTo', 'scrollBy', 'IntersectionObserver', 'ResizeObserver', 'visualViewport'], 'layout');
	// Moving the caret by line or word depends on how text is laid out.
	all([Selection], ['modify'], 'layout');
	all([MouseEvent], ['offsetX', 'offsetY'], 'layout');
	all([HTMLImageElement], ['width', 'height', 'naturalWidth', 'naturalHeight', 'x', 'y', 'decode'], 'layout');
	all([HTMLCanvasElement], ['getContext', 'toDataURL', 'toBlob', 'transferControlToOffscreen', 'captureStream'], 'canvas');
	all([window], ['createImageBitmap', 'OffscreenCanvas'], 'canvas');
	all([window], ['Worker', 'SharedWorker'], 'worker');
	all([self.Worklet], ['addModule'], 'worker');
	all([self.ServiceWorkerContainer], ['register', 'controller', 'ready', 'getRegistration', 'getRegistrations'], 'worker');
	all([window], ['WebSocket', 'EventSource', 'WebTransport'], 'network');
	all([Navigator], ['sendBeacon'], 'network');
	all([HTMLIFrameElement, HTMLFrameElement, HTMLObjectElement, HTMLEmbedElement], ['contentWindow', 'contentDocument', 'getSVGDocument'], 'frame');
	all([window], ['open'], 'frame');
	all([HTMLMediaElement], ['play', 'load', 'currentTime', 'duration', 'readyState', 'networkState', 'captureStream', 'videoWidth', 'videoHeight', 'buffered', 'seekable', 'played'], 'media');
	all([self.MediaDevices], ['getUserMedia', 'getDisplayMedia', 'enumerateDevices'], 'media');
	all([window], ['SharedArrayBuffer'], 'worker');
	// Text given to an attribute for a listener is run as code later.
	all([Element], ['setAttribute', 'toggleAttribute'], 'eval', (name, value) => /^on/i.test(name) && value !== undefined && name.toLowerCase() in HTMLElement.prototype);
	all([Element], ['setAttributeNS'], 'eval', (ns, name, value) => !ns && /^on/i.test(name) && value !== undefined && name.toLowerCase() in HTMLElement.prototype);
})();
