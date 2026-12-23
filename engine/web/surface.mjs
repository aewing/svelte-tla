// node surface.mjs OUT.json
// Lists what a page finds in Chromium, Firefox and WebKit: every global, and every member of every interface, with its
// kind and flags. bind.mjs gives the model what at least two of them have.
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';

/** Runs in the page. */
function look() {
	const kind = (d) => {
		const flags = `${d.enumerable ? 'e' : ''}${d.configurable ? 'c' : ''}${d.writable ? 'w' : ''}`;
		if (d.get || d.set) return `${d.get ? 'get' : ''}${d.set ? 'set' : ''} ${flags}`;
		if (typeof d.value === 'function') return `method ${d.value.length} ${flags}`;
		return `${typeof d.value} ${flags}${/^(number|boolean)$/.test(typeof d.value) ? ` ${d.value}` : ''}`;
	};
	const members = (o) =>
		Object.fromEntries(Reflect.ownKeys(o).map((k) => [String(k), kind(Object.getOwnPropertyDescriptor(o, k))]));
	const globals = {},
		interfaces = {};
	const place = (o, name) => {
		for (let p = o; p; p = Object.getPrototypeOf(p))
			for (const k of Reflect.ownKeys(p)) {
				const d = Object.getOwnPropertyDescriptor(p, k),
					key = String(k);
				globals[key] ??= `${name(p)} ${kind(d)}`;
				if (p !== window || typeof d.value !== 'function' || !/^[A-Z]/.test(key)) continue;
				const f = d.value,
					proto = f.prototype;
				if (!proto) {
					interfaces[key] = { statics: members(f) };
					continue;
				}
				const up = Object.getPrototypeOf(proto);
				interfaces[key] = {
					parent: up?.constructor?.name ?? null,
					tag: String(proto[Symbol.toStringTag] ?? ''),
					length: f.length,
					statics: members(f),
					members: members(proto)
				};
				let made = false;
				try {
					new f();
					made = true;
				} catch (e) {
					made = !/illegal constructor/i.test(e.message);
				}
				interfaces[key].constructs = made;
			}
	};
	place(window, (p) => (p === window ? 'own' : (p.constructor?.name ?? '?')));
	const own = { document: members(document), location: members(location) };
	// Which interface each element has.
	const names =
		`a abbr acronym address applet area article aside audio b base basefont bdi bdo bgsound big blink blockquote body br button canvas caption center cite code col colgroup command
		data datalist dd del details dfn dialog dir div dl dt element em embed fencedframe fieldset figcaption figure font footer form frame frameset geolocation h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe image
		img input ins isindex kbd keygen label legend li link listing main map mark marquee math menu menuitem meta meter model multicol nav nextid nobr noembed noframes noscript object ol optgroup option output p param permission
		picture plaintext portal pre progress q rb rbc rp rt rtc ruby s samp script search section select selectedcontent shadow slot small source spacer span strike strong style sub summary sup svg table tbody td template textarea
		tfoot th thead time title tr track tt u ul var video wbr xmp x-y unknown`.split(/\s+/);
	const elements = Object.fromEntries(names.map((n) => [n, document.createElement(n).constructor.name]));
	const svg_names =
		`a animate animateMotion animateTransform circle clipPath defs desc discard ellipse feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap
		feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence filter foreignObject g
		image line linearGradient marker mask metadata mpath path pattern polygon polyline radialGradient rect script set stop style svg switch symbol text textPath title tspan use view unknown`.split(
			/\s+/
		);
	const svg = Object.fromEntries(
		svg_names.map((n) => [n, document.createElementNS('http://www.w3.org/2000/svg', n).constructor.name])
	);
	const math = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'mi').constructor.name;
	const style = getComputedStyle(document.body),
		known = [];
	for (const k in document.body.style) if (typeof document.body.style[k] === 'string') known.push(k);
	return {
		agent: navigator.userAgent,
		globals,
		interfaces,
		own,
		elements,
		svg,
		math,
		style_properties: known,
		computed: [...style]
	};
}

const server = createServer((_, r) => {
	r.setHeader('content-type', 'text/html; charset=utf-8');
	r.end('<!DOCTYPE html><html lang="en"><title>surface</title><body></body></html>');
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const found = {};
for (const [name, browser] of Object.entries({ chromium, firefox, webkit })) {
	const b = await browser.launch(),
		page = await b.newPage();
	await page.goto(`http://localhost:${server.address().port}/`);
	found[name] = await page.evaluate(look);
	console.log(
		name,
		b.version(),
		Object.keys(found[name].globals).length,
		'globals',
		Object.keys(found[name].interfaces).length,
		'interfaces'
	);
	await b.close();
}
server.close();
writeFileSync(process.argv[2], JSON.stringify(found, null, '\t') + '\n');
