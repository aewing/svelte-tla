// Text of a page that becomes nodes: what is left out of it, and whether its scripts run.

// A configuration is { elements, removeElements, replaceWithChildrenElements, attributes, removeAttributes, processingInstructions,
// removeProcessingInstructions } with a table each or undefined, and { comments, dataAttributes, javascriptURLs }. The key of a table is
// the namespace, a space and the name. An element has a table `attributes` and one `removeAttributes`, or undefined.
const sanitizer_key = (ns, name) => `${ns ?? ''} ${name}`;
/** Elements that a safe sanitizer never lets through, and what it lets through unless it is told more. */
const unsafe_elements = [
	[HTML, 'base embed frame iframe object script'],
	[SVG, 'script use']
];
const unsafe_attributes = words(
	'onabort onactivate onafterprint onanimationcancel onanimationend onanimationiteration onanimationstart onautofill onauxclick onbeforecopy onbeforecut onbeforefilter onbeforeinput onbeforepaste onbeforeprint onbeforetoggle onbeforeunload onbegin onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncommand oncontentvisibilityautostatechange oncontextlost oncontextmenu oncontextrestored oncopy oncuechange oncut ondblclick ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onend onended onerror onfocus onfocusin onfocusout onformdata ongotpointercapture onhashchange oninput oninstallresult oninvalid onkeydown onkeypress onkeyup onlanguagechange onload onloadeddata onloadedmetadata onloadstart onlocation onlostpointercapture onmessage onmessageerror onmousedown onmouseenter onmouseleave onmousemove onmouseout onmouseover onmouseup onmousewheel onmove onoffline ononline onorientationchange onpagehide onpageshow onpaste onpause onplay onplaying onpointercancel onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerrawupdate onpointerup onpopstate onprogress onpromptaction onpromptdismiss onratechange onrepeat onreset onresize onscroll onscrollend onscrollsnapchange onscrollsnapchanging onsearch onsecuritypolicyviolation onseeked onseeking onselect onselectionchange onselectstart onshow onslotchange onstalled onstorage onstream onsubmit onsuspend ontimeupdate ontimezonechange ontoggle ontouchcancel ontouchend ontouchmove ontouchstart ontransitionend onunload onvalidationstatuschange onvolumechange onwaiting onwebkitanimationend onwebkitanimationiteration onwebkitanimationstart onwebkitfullscreenchange onwebkitfullscreenerror onwebkittransitionend onwheel'
);
const safe_attributes = words(
	'alignment-baseline baseline-shift clip-path clip-rule color color-interpolation cursor dir direction display displaystyle dominant-baseline fill fill-opacity fill-rule font-family font-size font-size-adjust font-stretch font-style font-variant font-weight lang letter-spacing marker-end marker-mid marker-start mathbackground mathcolor mathsize opacity paint-order pointer-events scriptlevel shape-rendering stop-color stop-opacity stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-overflow text-rendering title transform transform-origin unicode-bidi vector-effect visibility white-space word-spacing writing-mode'
);
const safe_elements = [
	[
		MATHML,
		'math merror mfrac mi mmultiscripts mn mo[fence,form,largeop,lspace,maxsize,minsize,movablelimits,rspace,separator,stretchy,symmetric] mover[accent] mpadded[depth,height,lspace,voffset,width] mphantom mprescripts mroot mrow ms mspace[depth,height,width] msqrt mstyle msub msubsup msup mtable mtd[columnspan,rowspan] mtext mtr munder[accentunder] munderover[accent,accentunder] semantics'
	],
	[
		HTML,
		'a[href,hreflang,type] abbr address article aside b bdi bdo blockquote[cite] body br caption cite code col[span] colgroup[span] data[value] dd del[cite,datetime] dfn div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 head header hgroup hr html i ins[cite,datetime] kbd li[value] main mark menu nav ol[reversed,start,type] p pre q rp rt ruby s samp search section small span strong sub sup table tbody td[colspan,headers,rowspan] tfoot th[abbr,colspan,headers,rowspan,scope] thead time[datetime] title tr u ul var wbr'
	],
	[
		SVG,
		'a[href,hreflang,type] circle[cx,cy,pathLength,r] defs desc ellipse[cx,cy,pathLength,rx,ry] foreignObject[height,width,x,y] g line[pathLength,x1,x2,y1,y2] marker[markerHeight,markerUnits,markerWidth,orient,preserveAspectRatio,refX,refY,viewBox] metadata path[d,pathLength] polygon[pathLength,points] polyline[pathLength,points] rect[height,pathLength,rx,ry,width,x,y] svg[height,preserveAspectRatio,viewBox,width,x,y] text[dx,dy,lengthAdjust,rotate,textLength,x,y] textPath[lengthAdjust,method,path,side,spacing,startOffset,textLength] title tspan[dx,dy,lengthAdjust,rotate,textLength,x,y]'
	]
];
const named_item = (ns, name) => ({ __proto__: null, ns, name, attributes: undefined, removeAttributes: undefined });
const wrong_config = () => type_failure('Invalid Sanitizer configuration.');

/** Reads the name of an element or attribute: a text, or an object with a name and a namespace. */
function read_named(x, usual_ns, type) {
	if (!$isObject(x)) {
		if (x === null || x === undefined) type_failure(`The provided value is not of type '${type}'.`);
		return named_item(usual_ns, text(x));
	}
	const given = x.name;
	if (given === undefined)
		type_failure(
			`Failed to read the 'name' property from '${usual_ns === null ? 'SanitizerAttributeNamespace' : 'SanitizerElementNamespace'}': Required member is undefined.`
		);
	const name = text(given),
		ns = x.namespace;
	return named_item(ns === undefined ? usual_ns : ns === null || text(ns) === '' ? null : text(ns), name);
}
const attribute_table = (x) => {
	const out = { __proto__: null };
	sequence(x, (y) => {
		const a = read_named(y, null, 'SanitizerAttributeNamespace'),
			key = sanitizer_key(a.ns, a.name);
		if (out[key] !== undefined) out.$twice = true;
		out[key] = a;
	});
	return out;
};
/** Reads an element with what is said of its own attributes. */
function read_named_element(y) {
	const e = read_named(y, HTML, 'SanitizerElementNamespaceWithAttributes');
	if ($isObject(y)) {
		const some = y.attributes;
		if (some !== undefined) e.attributes = attribute_table(some);
		const none = y.removeAttributes;
		if (none !== undefined) e.removeAttributes = attribute_table(none);
	}
	if (e.attributes === undefined && e.removeAttributes === undefined) e.removeAttributes = { __proto__: null };
	return e;
}
const has_twice = (table) => {
	if (table === undefined || table.$twice !== true) return false;
	return true;
};
const is_empty_table = (table) => {
	for (const key in table) return false;
	return true;
};
const share_a_key = (a, b) => {
	if (a !== undefined && b !== undefined) for (const key in a) if (b[key] !== undefined) return true;
	return false;
};
const is_data_name = (a) => a.ns === null && starts_with(a.name, 'data-');
const has_data_name = (table) => {
	if (table !== undefined) for (const key in table) if (is_data_name(table[key])) return true;
	return false;
};
/** Makes a configuration out of what a page gives. `open` is whether what it does not mention goes through. */
function read_config(x, open) {
	const c = { __proto__: null },
		at = (name) => `Failed to read the '${name}' property from 'SanitizerConfig': `,
		attributes = (name) => {
			const v = x[name];
			return v === undefined ? undefined : in_member(name, () => attribute_table(v));
		},
		elements = (name) => {
			const v = x[name];
			if (v === undefined) return undefined;
			return in_member(name, () => {
				const out = { __proto__: null };
				sequence(v, (y) => {
					const e = name === 'elements' ? read_named_element(y) : read_named(y, HTML, 'SanitizerElementNamespace'),
						key = sanitizer_key(e.ns, e.name);
					if (out[key] !== undefined) out.$twice = true;
					out[key] = e;
				});
				return out;
			});
		},
		targets = (name) => {
			const v = x[name];
			if (v === undefined) return undefined;
			return in_member(name, () => {
				const out = { __proto__: null };
				sequence(v, (y) => {
					const t = read_target(y);
					const key = sanitizer_key(null, t.name);
					if (out[key] !== undefined) out.$twice = true;
					out[key] = t;
				});
				return out;
			});
		},
		in_member = (name, f) => {
			const old = page.reading;
			page.reading = `${old ?? ''}${at(name)}`;
			try {
				return f();
			} finally {
				page.reading = old;
			}
		},
		flag = (name) => {
			const v = x[name];
			return v === undefined ? undefined : !!v;
		};
	c.attributes = attributes('attributes');
	c.comments = flag('comments');
	c.dataAttributes = flag('dataAttributes');
	c.elements = elements('elements');
	c.javascriptURLs = flag('javascriptURLs');
	c.processingInstructions = targets('processingInstructions');
	c.removeAttributes = attributes('removeAttributes');
	c.removeElements = elements('removeElements');
	c.removeProcessingInstructions = targets('removeProcessingInstructions');
	c.replaceWithChildrenElements = elements('replaceWithChildrenElements');
	c.open = open;
	return c;
}
const read_target = (x) => {
	if (!$isObject(x)) {
		if (x === null || x === undefined) type_failure("The provided value is not of type 'SanitizerProcessingInstruction'.");
		return named_item(null, text(x));
	}
	if (x.target === undefined)
		type_failure("Failed to read the 'target' property from 'SanitizerProcessingInstruction': Required member is undefined.");
	return named_item(null, text(x.target));
};
/** Fills in what a configuration does not say, and fails if it contradicts itself. */
function complete_config(c) {
	const { open } = c,
		lists = [
			'attributes',
			'elements',
			'processingInstructions',
			'removeAttributes',
			'removeElements',
			'removeProcessingInstructions',
			'replaceWithChildrenElements'
		];
	c.open = undefined;
	if (
		(c.elements !== undefined && c.removeElements !== undefined) ||
		(c.attributes !== undefined && c.removeAttributes !== undefined) ||
		(c.processingInstructions !== undefined && c.removeProcessingInstructions !== undefined)
	)
		wrong_config();
	if (c.elements === undefined) c.removeElements ??= { __proto__: null };
	if (c.processingInstructions === undefined && c.removeProcessingInstructions === undefined)
		c[open ? 'removeProcessingInstructions' : 'processingInstructions'] = { __proto__: null };
	if (c.attributes === undefined) c.removeAttributes ??= { __proto__: null };
	c.comments ??= open;
	c.javascriptURLs ??= open;
	if (c.attributes !== undefined) c.dataAttributes ??= open;
	else if (c.dataAttributes !== undefined) wrong_config();
	for (let i = 0; i < lists.length; i++) if (has_twice(c[lists[i]])) wrong_config();
	const flat = c.replaceWithChildrenElements;
	if (
		flat !== undefined &&
		(share_a_key(flat, c.elements) ||
			share_a_key(flat, c.removeElements) ||
			flat[sanitizer_key(HTML, 'html')] !== undefined ||
			flat[sanitizer_key(SVG, 'svg')] !== undefined ||
			flat[sanitizer_key(MATHML, 'math')] !== undefined)
	)
		wrong_config();
	if (c.dataAttributes === true && has_data_name(c.attributes)) wrong_config();
	if (c.elements !== undefined)
		for (const key in c.elements) {
			const e = c.elements[key];
			if (has_twice(e.attributes) || has_twice(e.removeAttributes)) wrong_config();
			if (c.attributes !== undefined) {
				if (share_a_key(e.attributes, c.attributes)) wrong_config();
				if (e.removeAttributes !== undefined)
					for (const name in e.removeAttributes) if (c.attributes[name] === undefined) wrong_config();
				if (c.dataAttributes === true && has_data_name(e.attributes)) wrong_config();
			} else {
				if (e.attributes !== undefined && e.removeAttributes !== undefined) wrong_config();
				if (share_a_key(e.attributes, c.removeAttributes) || share_a_key(e.removeAttributes, c.removeAttributes)) wrong_config();
			}
		}
	return c;
}
const copy_table = (table) => {
	if (table === undefined) return undefined;
	const out = { __proto__: null };
	for (const key in table) {
		const x = table[key],
			y = named_item(x.ns, x.name);
		y.attributes = copy_table(x.attributes);
		y.removeAttributes = copy_table(x.removeAttributes);
		out[key] = y;
	}
	return out;
};
const copy_config = (c) => {
	const out = { __proto__: null };
	for (const name in c) out[name] = $isObject(c[name]) ? copy_table(c[name]) : c[name];
	return out;
};
const table_of_names = (list, ns) => {
	const out = { __proto__: null };
	for (let i = 0; i < list.length; i++) out[sanitizer_key(ns, list[i])] = named_item(ns, list[i]);
	return out;
};
/** What goes through if a page says nothing: elements and attributes that only show something. */
const default_config = () => {
	page.safe_config ??= make_default_config();
	return copy_config(page.safe_config);
};
function make_default_config() {
	const elements = { __proto__: null };
	for (let i = 0; i < safe_elements.length; i++) {
		const ns = safe_elements[i][0],
			all = words(safe_elements[i][1]);
		for (let j = 0; j < all.length; j++) {
			const at = $indexOf(all[j], '[', 0),
				e = named_item(ns, at < 0 ? all[j] : $sub(all[j], 0, at));
			e.attributes = table_of_names(at < 0 ? [] : split($sub(all[j], at + 1, all[j].length - 1), ','), null);
			elements[sanitizer_key(ns, e.name)] = e;
		}
	}
	return {
		__proto__: null,
		attributes: table_of_names(safe_attributes, null),
		comments: false,
		dataAttributes: false,
		elements,
		javascriptURLs: false,
		processingInstructions: { __proto__: null },
		removeAttributes: undefined,
		removeElements: undefined,
		removeProcessingInstructions: undefined,
		replaceWithChildrenElements: undefined
	};
}

// Changes. Each says whether it changed anything.

const drop = (table, key) => {
	if (table === undefined || table[key] === undefined) return false;
	delete table[key];
	return true;
};
/** Takes out of one table what is in another. */
const drop_all = (table, others) => {
	if (table !== undefined && others !== undefined) for (const key in others) drop(table, key);
};
const drop_data = (table) => {
	if (table !== undefined) for (const key in table) if (is_data_name(table[key])) drop(table, key);
};
const same_keys = (a, b) => {
	if (a === undefined || b === undefined) return a === b;
	for (const key in a) if (b[key] === undefined) return false;
	for (const key in b) if (a[key] === undefined) return false;
	return true;
};
function allow_element(c, e) {
	const key = sanitizer_key(e.ns, e.name);
	if (c.elements === undefined) {
		if (e.attributes !== undefined || !is_empty_table(e.removeAttributes)) return false;
		const changed = drop(c.replaceWithChildrenElements, key);
		return drop(c.removeElements, key) || changed;
	}
	const changed = drop(c.replaceWithChildrenElements, key);
	if (c.attributes !== undefined) {
		drop_all(e.attributes, c.attributes);
		if (c.dataAttributes === true) drop_data(e.attributes);
		if (e.removeAttributes !== undefined)
			for (const name in e.removeAttributes) if (c.attributes[name] === undefined) drop(e.removeAttributes, name);
	} else {
		if (e.attributes !== undefined) {
			drop_all(e.attributes, e.removeAttributes);
			e.removeAttributes = undefined;
			drop_all(e.attributes, c.removeAttributes);
		}
		drop_all(e.removeAttributes, c.removeAttributes);
	}
	const old = c.elements[key];
	if (old !== undefined && same_keys(old.attributes, e.attributes) && same_keys(old.removeAttributes, e.removeAttributes))
		return changed;
	c.elements[key] = e;
	return true;
}
function remove_element_in(c, e) {
	const key = sanitizer_key(e.ns, e.name),
		changed = drop(c.replaceWithChildrenElements, key);
	if (c.elements !== undefined) return drop(c.elements, key) || changed;
	if (c.removeElements[key] !== undefined) return changed;
	c.removeElements[key] = named_item(e.ns, e.name);
	return true;
}
function flatten_element(c, e) {
	const key = sanitizer_key(e.ns, e.name);
	if ((e.ns === HTML && e.name === 'html') || (e.ns === SVG && e.name === 'svg') || (e.ns === MATHML && e.name === 'math'))
		return false;
	c.replaceWithChildrenElements ??= { __proto__: null };
	if (c.replaceWithChildrenElements[key] !== undefined) return false;
	drop(c.elements, key);
	drop(c.removeElements, key);
	c.replaceWithChildrenElements[key] = named_item(e.ns, e.name);
	return true;
}
function allow_attribute(c, a) {
	const key = sanitizer_key(a.ns, a.name);
	if (c.attributes === undefined) return drop(c.removeAttributes, key);
	if ((c.dataAttributes === true && is_data_name(a)) || c.attributes[key] !== undefined) return false;
	if (c.elements !== undefined) for (const name in c.elements) drop(c.elements[name].attributes, key);
	c.attributes[key] = a;
	return true;
}
function remove_attribute_in(c, a) {
	const key = sanitizer_key(a.ns, a.name);
	let changed = false;
	if (c.attributes !== undefined) {
		changed = drop(c.attributes, key);
		if (c.elements !== undefined)
			for (const name in c.elements) {
				if (drop(c.elements[name].attributes, key)) changed = true;
				drop(c.elements[name].removeAttributes, key);
			}
		return changed;
	}
	if (c.removeAttributes[key] !== undefined) return false;
	if (c.elements !== undefined)
		for (const name in c.elements) {
			drop(c.elements[name].attributes, key);
			drop(c.elements[name].removeAttributes, key);
		}
	c.removeAttributes[key] = a;
	return true;
}
/** Turning off addresses that run scripts does not count as a change, as in Chrome. */
function remove_unsafe(c) {
	let changed = false;
	for (let i = 0; i < unsafe_elements.length; i++) {
		const all = words(unsafe_elements[i][1]);
		for (let j = 0; j < all.length; j++) if (remove_element_in(c, named_item(unsafe_elements[i][0], all[j]))) changed = true;
	}
	for (let i = 0; i < unsafe_attributes.length; i++)
		if (remove_attribute_in(c, named_item(null, unsafe_attributes[i]))) changed = true;
	c.javascriptURLs = false;
	return changed;
}
/** A table as a list in order, for the page to read. */
function told_table(table, plain) {
	const all = [];
	for (const key in table) {
		const x = table[key];
		let at = all.length;
		while (at > 0 && is_named_before(x, all[at - 1])) at--;
		put_in(all, at, x);
	}
	const out = [];
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (plain) {
			$push(out, { target: x.name });
			continue;
		}
		const o = { name: x.name, namespace: x.ns };
		if (x.attributes !== undefined) o.attributes = told_table(x.attributes, false);
		if (x.removeAttributes !== undefined) o.removeAttributes = told_table(x.removeAttributes, false);
		$push(out, o);
	}
	return out;
}
const is_named_before = (a, b) => ((a.ns ?? '') === (b.ns ?? '') ? a.name < b.name : (a.ns ?? '') < (b.ns ?? ''));

const config_of = (x) => ($isObject(x) && x.$sanitizer !== undefined ? x.$sanitizer : illegal());
const new_sanitizer = (proto, config) => {
	const s = $make(proto, 'Plain');
	s.$sanitizer = config;
	return s;
};
/** A sanitizer as a page can give it: undefined, 'default', a Sanitizer or a configuration. */
function read_sanitizer(x, open) {
	if (x === null) return read_config({ __proto__: null }, open);
	if (!$isObject(x)) {
		x = text(x);
		if (x !== 'default') type_failure(`The provided value '${x}' is not a valid enum value of type SanitizerPresets.`);
		return default_config();
	}
	return x.$sanitizer !== undefined ? copy_config(x.$sanitizer) : read_config(x, open);
}
const usable_config = (c) => (c.open === undefined ? c : complete_config(c));
const Sanitizer = new_interface(
	'Sanitizer',
	null,
	function (configuration = 'default') {
		return new_sanitizer(
			proto_for(this, Sanitizer),
			complete_config(
				$isObject(configuration) && configuration.$sanitizer !== undefined
					? read_config(configuration, true)
					: read_sanitizer(configuration, true)
			)
		);
	},
	{
		get() {
			const c = config_of(this),
				out = {};
			for (const name in c) {
				if (c[name] === undefined) continue;
				out[name] = $isObject(c[name])
					? told_table(c[name], name === 'processingInstructions' || name === 'removeProcessingInstructions')
					: c[name];
			}
			return out;
		},
		allowElement(element) {
			return allow_element(config_of(this), read_named_element(element));
		},
		removeElement(element) {
			return remove_element_in(config_of(this), read_named(element, HTML, 'SanitizerElementNamespace'));
		},
		replaceElementWithChildren(element) {
			return flatten_element(config_of(this), read_named(element, HTML, 'SanitizerElementNamespace'));
		},
		allowAttribute(attribute) {
			return allow_attribute(config_of(this), read_named(attribute, null, 'SanitizerAttributeNamespace'));
		},
		removeAttribute(attribute) {
			return remove_attribute_in(config_of(this), read_named(attribute, null, 'SanitizerAttributeNamespace'));
		},
		allowProcessingInstruction(pi) {
			const c = config_of(this),
				t = read_target(pi);
			if (c.processingInstructions === undefined) return drop(c.removeProcessingInstructions, sanitizer_key(null, t.name));
			if (c.processingInstructions[sanitizer_key(null, t.name)] !== undefined) return false;
			c.processingInstructions[sanitizer_key(null, t.name)] = t;
			return true;
		},
		removeProcessingInstruction(pi) {
			const c = config_of(this),
				t = read_target(pi);
			if (c.processingInstructions !== undefined) return drop(c.processingInstructions, sanitizer_key(null, t.name));
			if (c.removeProcessingInstructions[sanitizer_key(null, t.name)] !== undefined) return false;
			c.removeProcessingInstructions[sanitizer_key(null, t.name)] = t;
			return true;
		},
		setComments(allow) {
			const c = config_of(this),
				changed = c.comments !== !!allow;
			c.comments = !!allow;
			return changed;
		},
		setDataAttributes(allow) {
			const c = config_of(this);
			if (c.dataAttributes === !!allow) return false;
			if (allow) {
				drop_data(c.attributes);
				if (c.elements !== undefined) for (const name in c.elements) drop_data(c.elements[name].attributes);
			}
			c.dataAttributes = !!allow;
			return true;
		},
		setJavascriptURLs(allow) {
			const c = config_of(this),
				changed = c.javascriptURLs !== !!allow;
			c.javascriptURLs = !!allow;
			return changed;
		},
		removeUnsafe() {
			return remove_unsafe(config_of(this));
		}
	}
);

// What is left of nodes

/** Attributes that send a page to an address, by element. */
const going_attributes = {
	__proto__: null,
	a: 'href',
	area: 'href',
	base: 'href',
	button: 'formaction',
	form: 'action',
	iframe: 'src',
	input: 'formaction'
};
const animates = set_of('animate animateTransform set');
/** Whether an attribute can run a script by its address. */
function runs_script(e, a) {
	const name = a.$local,
		value = a.$value;
	if (e.$ns === SVG && animates[e.$local] === true)
		return a.$ns === null && name === 'attributeName' && (value === 'href' || value === 'xlink:href');
	const goes =
		e.$ns === HTML
			? a.$ns === null && going_attributes[e.$local] === name
			: name === 'href' && (a.$ns === null || a.$ns === XLINK) && (e.$ns === MATHML || (e.$ns === SVG && e.$local === 'a'));
	return goes && parse_url($wellFormed(value))?.scheme === 'javascript';
}
function keeps_attribute(c, own, a) {
	const key = sanitizer_key(a.$ns, a.$local);
	if (own?.removeAttributes?.[key] !== undefined) return false;
	if (c.attributes !== undefined)
		return (
			c.attributes[key] !== undefined ||
			own?.attributes?.[key] !== undefined ||
			(c.dataAttributes === true && a.$ns === null && starts_with(a.$local, 'data-'))
		);
	return (own?.attributes === undefined || own.attributes[key] !== undefined) && c.removeAttributes[key] === undefined;
}
/** Takes out of a tree that nobody has seen yet what does not go through. */
function sanitize(root, c) {
	// Chrome keeps the comments and instructions that are beside the html element of a document.
	const whole = root.$node === 9;
	for (let n = root.$first; n !== null;) {
		const next = n.$after;
		if (n.$node === 8) {
			if (!c.comments && !whole) unlink(n);
		} else if (n.$node === 7) {
			const key = sanitizer_key(null, n.$target_name);
			if (
				!whole &&
				(c.processingInstructions !== undefined
					? c.processingInstructions[key] === undefined
					: c.removeProcessingInstructions[key] !== undefined)
			)
				unlink(n);
		} else if (n.$node === 1) {
			const key = sanitizer_key(n.$ns, n.$local),
				own = c.elements?.[key];
			if (c.replaceWithChildrenElements?.[key] !== undefined) {
				sanitize(n, c);
				while (n.$first !== null) {
					const x = n.$first;
					unlink(x);
					link(x, root, n);
				}
				unlink(n);
			} else if (c.elements !== undefined ? own === undefined : c.removeElements[key] !== undefined) unlink(n);
			else {
				for (let i = n.$attrs.length - 1; i >= 0; i--) {
					const a = n.$attrs[i];
					if (!keeps_attribute(c, own, a) || (!c.javascriptURLs && runs_script(n, a))) {
						if (a.$local === 'is' && a.$ns === null) n.$is = null;
						remove_attribute_at(n, i);
					}
				}
				sanitize(n, c);
				if (is_html(n, 'template')) sanitize(n.$content, c);
				if (n.$shadow !== null) sanitize(n.$shadow, c);
			}
		}
		n = next;
	}
}
/** Whether a template in the text can still make a shadow tree for an element. */
const keeps_shadow_template = (c, host) => {
	const key = sanitizer_key(HTML, 'template'),
		own = c.elements?.[key];
	return (
		(c.elements !== undefined ? own !== undefined : c.removeElements[key] === undefined) &&
		c.replaceWithChildrenElements?.[key] === undefined &&
		c.replaceWithChildrenElements?.[sanitizer_key(host.$ns, host.$local)] === undefined &&
		keeps_attribute(c, own, { __proto__: null, $ns: null, $local: 'shadowrootmode' })
	);
};

// Texts that become nodes

const TrustedHTMLParserOptions = new_interface('TrustedHTMLParserOptions', null, null, {});
/** What the page says beside the text: { config, run }. `kind` names the dictionary for messages. */
function read_parser_options(x, kind) {
	if ($isObject(x) && x.$parser_options !== undefined) return x.$parser_options;
	x = dictionary(x, kind);
	const with_run = kind === 'SetHTMLUnsafeOptions',
		run = with_run && !!x.runScripts,
		given = x.sanitizer,
		out = { __proto__: null, config: undefined, run, vetted: false, plain: true };
	if (given !== undefined) {
		const old = page.reading;
		page.reading = `${old ?? ''}Failed to read the 'sanitizer' property from '${kind}': `;
		try {
			out.config = read_sanitizer(given, kind !== 'SetHTMLOptions');
		} finally {
			page.reading = old;
		}
		out.plain = false;
		if (out.config.open !== undefined) {
			out.plain = true;
			for (const name in out.config) if (name !== 'open' && out.config[name] !== undefined) out.plain = false;
		}
	}
	return out;
}
const told_options = (o) => {
	const out = { runScripts: o.run };
	if (o.config !== undefined) out.sanitizer = new_sanitizer(Sanitizer.prototype, copy_config(usable_config(o.config)));
	return out;
};
/** The text and how it is read, for a place that can run code: { text, config, run }. */
function html_given(x, sink, options = undefined, call = undefined) {
	const kind = sink === 'Document parseHTMLUnsafe' ? 'ParseHTMLUnsafeOptions' : 'SetHTMLUnsafeOptions',
		empty = x === null && (ends_with(sink, 'innerHTML') || ends_with(sink, 'outerHTML')),
		is_trusted = trusted(x, 'TrustedHTML'),
		s = is_trusted ? x.$trusted_text : empty ? '' : text(x);
	let o =
		options === undefined || options === null
			? { __proto__: null, config: undefined, run: sink === 'Range createContextualFragment', vetted: false, plain: true }
			: read_parser_options(options, kind);
	const done = (value) => ({
		__proto__: null,
		text: value,
		config: o.config === undefined ? undefined : usable_config(o.config),
		run: o.run
	});
	if (o.vetted) return done(s);
	const asked = trust_asked();
	if (asked.length === 0) return done(s);
	const usual = page.trust.usual,
		f = usual === null ? undefined : usual.$policy.makers.TrustedHTMLParserOptions;
	if (f === undefined) {
		if (o.plain && !(o.run && sink !== 'Range createContextualFragment'))
			return done(is_trusted ? s : trusted_value('TrustedHTML', s, sink, call));
		return refuse_options(asked, sink, call, usual);
	}
	const made = $apply(f, undefined, [told_options(o), 'TrustedHTMLParserOptions', sink]);
	if (made === null || made === undefined) return refuse_options(asked, sink, call, usual, true);
	o = read_parser_options(made, 'SetHTMLUnsafeOptions');
	return done(s);
}
function refuse_options(asked, sink, call, usual, failed = false) {
	page.trust.told = true;
	for (let i = 0; i < asked.length; i++) report_policy(asked[i], 'require-trusted-types-for', 'trusted-types-sink', `${sink}|`);
	type_failure(
		`${trust_failure(sink, call)}${
			usual === null
				? "This document requires 'TrustedHTMLParserOptions' assignment."
				: `The TrustedHTMLParserOptions parser options transform failed and ${failed ? "the 'default' policy failed to execute" : "no 'default' policy for 'TrustedHTMLParserOptions' has been defined"}.`
		}`
	);
}
/** The same for a place where nothing can run code: without options only what is plainly harmless is left. */
function safe_input(x, options) {
	const s = trusted(x, 'TrustedHTML') ? x.$trusted_text : text(x);
	if ($isObject(options) && options.$parser_options !== undefined) options = undefined;
	const o = read_parser_options(options, 'SetHTMLOptions');
	return { __proto__: null, text: s, config: o.config ?? default_config(), run: false, safe: true };
}
/** The configuration of a safe place, once its place in the page has been looked at. */
function settle_input(how) {
	if (how.config === undefined) return;
	how.config = usable_config(how.config);
	if (how.safe === true) remove_unsafe(how.config);
}
const no_html_around = () =>
	dom_error(
		'HierarchyRequestError',
		'Cannot insert HTML into or around a child of an html element. Use setHTML() or setHTMLUnsafe() to replace its children.'
	);
const is_script_element = (e) => e.$node === 1 && e.$local === 'script' && (e.$ns === HTML || e.$ns === SVG);
function put_html(n, where, how) {
	const inside = where === 'append' || where === 'prepend' || where === 'set';
	let into = inside ? n : n.$parent;
	if (into === null) return;
	const target = is_html(into, 'template') && inside ? into.$content : into;
	let context = into;
	if (into.$node === 11) {
		if (into.$mode === undefined) dom_error('HierarchyRequestError', 'Invalid parent for HTML insertion');
		context = into.$host;
	} else if (into.$node !== 1) dom_error('HierarchyRequestError', 'Invalid parent for HTML insertion');
	if (where !== 'set' && is_html(into, 'html')) no_html_around();
	settle_input(how);
	if (how.safe === true && is_script_element(into)) return;
	reacting(() => {
		const f = parse_fragment(how.text, context, true, into, how);
		if (where === 'set') replace_all(f, target);
		else if (where === 'append') insert(f, target, null);
		else if (where === 'prepend') insert(f, target, target.$first);
		else if (where === 'before') insert(f, target, n);
		else if (where === 'after') insert(f, target, n.$after);
		else replace(f, n, target);
	});
}
const node_of_text = (x) => ($isObject(x) && (x.$node === 3 || x.$node === 4 || x.$node === 7 || x.$node === 8) ? x : illegal());
for (const [F, who, of, places] of [
	[Element, 'Element', element_of, ['set', 'append', 'prepend']],
	[ShadowRoot, 'ShadowRoot', shadow_of, ['set', 'append', 'prepend']],
	[Element, 'Node', element_of, ['before', 'after', 'replaceWith']],
	[CharacterData, 'Node', node_of_text, ['before', 'after', 'replaceWith']]
])
	for (const where of places)
		$members(F.prototype, {
			[`${where}HTML`](html, options = undefined) {
				const n = of(this);
				put_html(n, where, safe_input(html, options));
			},
			[`${where}HTMLUnsafe`](html, options = undefined) {
				const n = of(this);
				put_html(
					n,
					where,
					html_given(html, `${who} ${where}HTMLUnsafe`, options, `execute '${where}HTMLUnsafe' on '${F.$interface}'`)
				);
			}
		});
$members(Document, {
	parseHTMLUnsafe(html, options = undefined) {
		const how = html_given(html, 'Document parseHTMLUnsafe', options);
		settle_input(how);
		return parse_document(how.text, true, how.config);
	},
	parseHTML(html, options = undefined) {
		const how = safe_input(html, options);
		settle_input(how);
		return parse_document(how.text, true, how.config);
	}
});
