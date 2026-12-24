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
page.trust = { __proto__: null, made: [], usual: null, told: false };
const trust_makers = {
	__proto__: null,
	TrustedHTML: 'createHTML',
	TrustedHTMLParserOptions: 'createParserOptions',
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
	},
	createParserOptions(input = undefined, ...rest) {
		const p = policy_of(this),
			o = read_parser_options(input, 'SetHTMLUnsafeOptions'),
			f = p.makers.TrustedHTMLParserOptions;
		if (f === undefined)
			type_failure(`Policy ${p.name}'s TrustedTypePolicyOptions did not specify a 'createParserOptions' member.`);
		const list = [told_options(o)];
		for (let i = 0; i < rest.length; i++) $push(list, rest[i]);
		const made = read_parser_options($apply(f, undefined, list), 'SetHTMLUnsafeOptions'),
			t = $make(TrustedHTMLParserOptions.prototype, 'Plain');
		if (made.config !== undefined) usable_config(made.config);
		made.vetted = true;
		t.$parser_options = made;
		return t;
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

const trust_calls = set_of(
	'setTimeout setInterval write writeln insertAdjacentHTML setHTMLUnsafe parseHTMLUnsafe parseFromString createContextualFragment execCommand'
);
const trust_failure = (sink, call = undefined) => {
	const w = words(sink);
	return `Failed to ${call !== undefined ? call : `${trust_calls[w[1]] === true ? `execute '${w[1]}' on` : `set the '${w[1]}' property on`} '${w[0]}'`}: `;
};
/** The text that goes into a place which can run code. */
function trusted_value(kind, x, sink, call = undefined) {
	if (trusted(x, kind)) return x.$trusted_text;
	const s = kind === 'TrustedScriptURL' ? well_formed(x) : text(x),
		t = page.trust;
	const asked = trust_asked();
	if (asked.length === 0) return s;
	const made = t.usual === null ? undefined : policy_value(t.usual.$policy, kind, s, [kind, sink], false);
	if (made !== undefined && made !== null) return made;
	t.told = true;
	for (let i = 0; i < asked.length; i++)
		report_policy(asked[i], 'require-trusted-types-for', 'trusted-types-sink', `${sink}|${$sub(s, 0, 40)}`);
	type_failure(
		`${trust_failure(sink, call)}This document requires '${kind}' assignment${
			t.usual === null
				? ''
				: made === undefined
					? ` and no 'default' policy for '${kind}' has been defined`
					: " and the 'default' policy failed to execute"
		}.`
	);
}
const html_text = (x, sink) =>
	trusted_value('TrustedHTML', x === null && (ends_with(sink, 'innerHTML') || ends_with(sink, 'outerHTML')) ? '' : x, sink);
const script_value = (x, sink) => trusted_value('TrustedScript', x === null ? '' : x, sink);
/** Every handler that the pinned Chrome has on anything. */
const event_attributes = set_of(
	'onabort onactive onaddsourcebuffer onaddstream onaddtrack onafterprint onanimationcancel onanimationend onanimationiteration onanimationstart onappinstalled onaudioend onaudioprocess onaudiostart onauxclick onbeforecopy onbeforecut onbeforeinput onbeforeinstallprompt onbeforematch onbeforepaste onbeforeprint onbeforetoggle onbeforeunload onbeforexrselect onbegin onblocked onblur onboundary onbufferedamountlow oncancel oncanplay oncanplaythrough oncapturehandlechange onchange oncharacterboundsupdate onclick onclose onclosing oncommand oncomplete oncompositionend oncompositionstart onconnect onconnecting onconnectionstatechange oncontentvisibilityautostatechange oncontextlost oncontextmenu oncontextrestored oncopy oncuechange oncurrententrychange oncut ondataavailable ondatachannel ondblclick ondevicemotion ondeviceorientation ondisconnect ondispose ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onelementgeometryupdate onemptied onencrypted onend onended onenter onenterpictureinpicture onerror onexit onfinish onfocus onformdata onfreeze onfullscreenchange onfullscreenerror ongamepadconnected ongamepaddisconnected ongatheringstatechange ongeometrychange ongotpointercapture onhashchange onicecandidate onicecandidateerror oniceconnectionstatechange onicegatheringstatechange oninactive oninput oninstallresult oninterest oninvalid onkeydown onkeypress onkeyup onlanguagechange onleavepictureinpicture onload onloadeddata onloadedmetadata onloadend onloading onloadingdone onloadingerror onloadstart onlocation onloseinterest onlostpointercapture onmark onmessage onmessageerror onmousedown onmouseenter onmouseleave onmousemove onmouseout onmouseover onmouseup onmousewheel onmute onnavigate onnavigateerror onnavigatesuccess onnegotiationneeded onnomatch onoffline ononline onopen onorientationchange onpagehide onpagereveal onpageshow onpageswap onpaint onpaste onpause onplay onplaying onpointercancel onpointerdown onpointerenter onpointerleave onpointerlockchange onpointerlockerror onpointermove onpointerout onpointerover onpointerrawupdate onpointerup onpopstate onprerenderingchange onprioritychange onprocessorerror onprogress onpromptaction onpromptdismiss onratechange onreadystatechange onrejectionhandled onremove onremovesourcebuffer onremovestream onremovetrack onrepeat onreset onresize onresourcetimingbufferfull onresult onresume onscroll onscrollend onscrollsnapchange onscrollsnapchanging onsearch onsecuritypolicyviolation onseeked onseeking onselect onselectedcandidatepairchange onselectionchange onselectstart onshow onsignalingstatechange onslotchange onsoundend onsoundstart onsourceclose onsourceended onsourceopen onspeechend onspeechstart onstalled onstart onstatechange onstop onstorage onstream onsubmit onsuccess onsuspend ontextformatupdate ontextupdate ontimeout ontimeupdate ontoggle ontonechange ontouchcancel ontouchend ontouchmove ontouchstart ontrack ontransitioncancel ontransitionend ontransitionrun ontransitionstart onunhandledrejection onunload onunmute onupdate onupdateend onupdatestart onupgradeneeded onvalidationstatuschange onversionchange onvisibilitychange onvoiceschanged onvolumechange onwaiting onwaitingforkey onwebkitanimationend onwebkitanimationiteration onwebkitanimationstart onwebkitfullscreenchange onwebkitfullscreenerror onwebkittransitionend onwheel'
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
function attribute_text(e, name, ns, value, call = undefined) {
	const t = attribute_trust(e.$local, e.$ns, name, ns);
	return t === undefined
		? $isObject(value) && value.$trust !== undefined
			? value.$trusted_text
			: text(value)
		: trusted_value(t[0], value, t[1], call);
}
