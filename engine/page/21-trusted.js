// Trusted Types.

const trusted = (x, kind) => $isObject(x) && x.$trust === kind;
const trusted_text = (x, kind) => (trusted(x, kind) ? x.$trusted_text : illegal());
const trusted_interface = (kind) => {
	const F = new_interface(kind, null, null, {
		toString() {
			return trusted_text(this, kind);
		},
		toJSON() {
			return trusted_text(this, kind);
		}
	});
	return F;
};
const TrustedHTML = trusted_interface('TrustedHTML'),
	TrustedScript = trusted_interface('TrustedScript'),
	TrustedScriptURL = trusted_interface('TrustedScriptURL');
const new_trusted = (kind, s) => {
	const t = $make(interfaces[kind].prototype, 'Plain');
	t.$trust = kind;
	t.$trusted_text = s;
	return t;
};
/** The names of the policies made so far, and the default policy. */
page.trust = { __proto__: null, made: [], usual: null };
const trust_makers = {
	__proto__: null,
	TrustedHTML: 'createHTML',
	TrustedScript: 'createScript',
	TrustedScriptURL: 'createScriptURL'
};
const policy_of = (x) => ($isObject(x) && x.$policy !== undefined ? x.$policy : illegal());
/** What a policy makes of a text. Gives undefined if it has no function for that and need not. */
function policy_value(policy, kind, s, rest, strict) {
	const f = policy.makers[kind];
	if (f === undefined) {
		if (strict)
			type_failure(`Policy ${policy.name}'s TrustedTypePolicyOptions did not specify a '${trust_makers[kind]}' member.`);
		return undefined;
	}
	const list = [s];
	for (let i = 0; i < rest.length; i++) $push(list, rest[i]);
	const v = $apply(f, undefined, list);
	return v === null || v === undefined ? null : kind === 'TrustedScriptURL' ? well_formed(v) : text(v);
}
const TrustedTypePolicy = new_interface('TrustedTypePolicy', null, null, {
	get name() {
		return policy_of(this).name;
	},
	createHTML(input, ...rest) {
		return new_trusted('TrustedHTML', policy_value(policy_of(this), 'TrustedHTML', text(input), rest, true) ?? '');
	},
	createScript(input, ...rest) {
		return new_trusted('TrustedScript', policy_value(policy_of(this), 'TrustedScript', text(input), rest, true) ?? '');
	},
	createScriptURL(input, ...rest) {
		return new_trusted('TrustedScriptURL', policy_value(policy_of(this), 'TrustedScriptURL', text(input), rest, true) ?? '');
	}
});
const a_factory = (x) => (x === page.trusted ? x : illegal());
const TrustedTypePolicyFactory = new_interface('TrustedTypePolicyFactory', null, null, {
	createPolicy(name, options = undefined) {
		a_factory(this);
		name = text(name);
		options = dictionary(options);
		const t = page.trust,
			makers = { __proto__: null };
		for (const kind in trust_makers) {
			const f = options[trust_makers[kind]];
			if (f === undefined) continue;
			if (!$isCallable(f))
				type_failure(
					`Failed to read the '${trust_makers[kind]}' property from 'TrustedTypePolicyOptions': The given value is not a function.`
				);
			makers[kind] = f;
		}
		if (!may_name(name))
			type_failure(`Failed to execute 'createPolicy' on 'TrustedTypePolicyFactory': Policy "${name}" disallowed.`);
		if (name === 'default' && t.usual !== null)
			type_failure(
				"Failed to execute 'createPolicy' on 'TrustedTypePolicyFactory': Policy with name \"default\" already exists."
			);
		const p = $make(TrustedTypePolicy.prototype, 'Plain');
		p.$policy = { __proto__: null, name, makers };
		$push(t.made, name);
		if (name === 'default') t.usual = p;
		return p;
	},
	isHTML(x) {
		a_factory(this);
		return trusted(x, 'TrustedHTML');
	},
	isScript(x) {
		a_factory(this);
		return trusted(x, 'TrustedScript');
	},
	isScriptURL(x) {
		a_factory(this);
		return trusted(x, 'TrustedScriptURL');
	},
	get emptyHTML() {
		return kept(a_factory(this), 'html', () => new_trusted('TrustedHTML', ''));
	},
	get emptyScript() {
		return kept(a_factory(this), 'script', () => new_trusted('TrustedScript', ''));
	},
	getAttributeType(tag, name, ns = '', attribute_ns = '') {
		a_factory(this);
		tag = ascii_lower(text(tag));
		return (
			attribute_trust(
				tag,
				ns === null || text(ns) === '' ? HTML : text(ns),
				ascii_lower(text(name)),
				attribute_ns === null || text(attribute_ns) === '' ? null : text(attribute_ns)
			)?.[0] ?? null
		);
	},
	getPropertyType(tag, name, ns = '') {
		a_factory(this);
		tag = ascii_lower(text(tag));
		name = text(name);
		ns = ns === null || text(ns) === '' ? HTML : text(ns);
		if (name === 'innerHTML' || name === 'outerHTML' || (name === 'srcdoc' && tag === 'iframe' && ns === HTML))
			return 'TrustedHTML';
		if (tag === 'script' && ns === HTML)
			return name === 'src'
				? 'TrustedScriptURL'
				: name === 'text' || name === 'innerText' || name === 'textContent'
					? 'TrustedScript'
					: null;
		return null;
	},
	get defaultPolicy() {
		a_factory(this);
		return page.trust.usual;
	}
});
page.trusted = $make(TrustedTypePolicyFactory.prototype, 'Plain');

/** The text that goes into a place which can run code. */
function trusted_value(kind, x, sink) {
	if (trusted(x, kind)) return x.$trusted_text;
	const s = kind === 'TrustedScriptURL' ? well_formed(x) : text(x),
		t = page.trust;
	const asked = trust_asked();
	if (asked.length === 0) return s;
	const made = t.usual === null ? undefined : policy_value(t.usual.$policy, kind, s, [kind, sink], false);
	if (made !== undefined && made !== null) return made;
	for (let i = 0; i < asked.length; i++)
		report_policy(asked[i], 'require-trusted-types-for', 'trusted-types-sink', `${sink}|${$sub(s, 0, 40)}`);
	type_failure(`Failed to set a property: This document requires '${kind}' assignment.`);
}
const html_text = (x, sink) =>
	trusted_value('TrustedHTML', x === null && (ends_with(sink, 'innerHTML') || ends_with(sink, 'outerHTML')) ? '' : x, sink);
const script_value = (x, sink) => trusted_value('TrustedScript', x === null ? '' : x, sink);
const event_attributes = set_of(
	'onabort onauxclick onbeforeinput onbeforematch onbeforetoggle onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncommand oncontextlost oncontextmenu oncontextrestored oncopy oncuechange oncut ondblclick ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onended onerror onfocus onformdata oninput oninvalid onkeydown onkeypress onkeyup onload onloadeddata onloadedmetadata onloadstart onmousedown onmouseenter onmouseleave onmousemove onmouseout onmouseover onmouseup onpaste onpause onplay onplaying onprogress onratechange onreset onresize onscroll onscrollend onscrollsnapchange onscrollsnapchanging onsecuritypolicyviolation onseeked onseeking onselect onslotchange onstalled onsubmit onsuspend ontimeupdate ontoggle onvolumechange onwaiting onwebkitanimationend onwebkitanimationiteration onwebkitanimationstart onwebkittransitionend onwheel onanimationcancel onanimationend onanimationiteration onanimationstart ontransitioncancel ontransitionend ontransitionrun ontransitionstart ongotpointercapture onlostpointercapture onpointercancel onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerup onselectstart onselectionchange ontouchstart ontouchend ontouchmove ontouchcancel onafterprint onbeforeprint onbeforeunload onhashchange onlanguagechange onmessage onmessageerror onoffline ononline onpagehide onpageshow onpopstate onrejectionhandled onstorage onunhandledrejection onunload onpagereveal onpageswap'
);
/** What an attribute asks for: [kind, sink], or undefined. */
function attribute_trust(tag, element_ns, name, ns) {
	if (ns === null && event_attributes[name] === true && (element_ns === HTML || element_ns === SVG || element_ns === MATHML))
		return ['TrustedScript', `Element ${name}`];
	if (element_ns === HTML && ns === null) {
		if (tag === 'iframe' && name === 'srcdoc') return ['TrustedHTML', 'HTMLIFrameElement srcdoc'];
		if (tag === 'script' && name === 'src') return ['TrustedScriptURL', 'HTMLScriptElement src'];
	}
	if (element_ns === SVG && tag === 'script' && name === 'href' && (ns === null || ns === XLINK))
		return ['TrustedScriptURL', 'SVGScriptElement href'];
	return undefined;
}
function attribute_text(e, name, ns, value) {
	const t = attribute_trust(e.$local, e.$ns, name, ns);
	return t === undefined
		? $isObject(value) && value.$trust !== undefined
			? value.$trusted_text
			: text(value)
		: trusted_value(t[0], value, t[1]);
}
/** Handlers in attributes are read when they are first needed. */
const attribute_code = (e, local, value) => value;
