// Documents, and what works on whole trees: observers, walkers, ranges and the selection.

function new_document(F, type, html) {
	const d = new_node(F.prototype, 9, null);
	d.$type = type;
	d.$html = html;
	d.$xml_kind = F === XMLDocument;
	d.$url = 'about:blank';
	d.$mode_name = 'CSS1Compat';
	d.$origin = undefined;
	d.$ready = 'complete';
	$accessor(d, 'location', get_location, set_location);
	$setFlags(d, 'location', 2);
	return d;
}
function get_location() {
	return doc_of(this) === page.document ? page.location : null;
}
function set_location(x) {
	if (doc_of(this) === page.document) page.location.href = x;
}
const doc_of = (x) => {
	if (x === undefined || x === null) x = page.document;
	return is_node(x) && x.$node === 9 ? x : illegal();
};
const base_url = (d) => {
	for (let n = following(d, d); n !== null; n = following(n, d))
		if (is_html(n, 'base') && has_attribute(n, 'href')) {
			const u = parse_url(get_attribute(n, 'href'), parse_url(d.$url));
			if (u !== null && u.scheme !== 'data' && u.scheme !== 'javascript') return url_text(u);
			break;
		}
	return d.$base ?? d.$url;
};
/** Elements of a document that are found again each time they are looked at. */
const doc_list = (d, name, test) => kept(doc_of(d), name, () => collection(d, test));

/** What is asked for in the options of `createElement`. */
function element_options(options, document) {
	if (!$isObject(options)) return { __proto__: null, is: null, registry: undefined };
	const registry = chosen_customs(options, document),
		is = options.is === undefined ? null : text(options.is);
	if (is !== null && registry !== undefined)
		dom_error('NotSupportedError', "'is' and 'customElementRegistry' cannot be used together.");
	return { __proto__: null, is, registry };
}
const Document = new_interface(
	'Document',
	Node,
	function () {
		const d = new_document(Document, 'application/xml', false);
		$setProto(d, proto_for(this, Document));
		d.$origin = page.document?.$origin;
		return d;
	},
	{
		get implementation() {
			return kept(doc_of(this), 'implementation', () => {
				const i = $make(DOMImplementation.prototype, 'Plain');
				i.$about = this;
				return i;
			});
		},
		get URL() {
			return doc_of(this).$url;
		},
		get documentURI() {
			return doc_of(this).$url;
		},
		get compatMode() {
			return doc_of(this).$mode_name;
		},
		get characterSet() {
			return title_of_encoding(doc_of(this));
		},
		get charset() {
			return title_of_encoding(doc_of(this));
		},
		get inputEncoding() {
			doc_of(this);
			return 'UTF-8';
		},
		get contentType() {
			return doc_of(this).$type;
		},
		get doctype() {
			let c = doc_of(this).$first;
			while (c !== null && c.$node !== 10) c = c.$after;
			return c;
		},
		get rootElement() {
			const e = root_element(doc_of(this));
			return e !== null && e.$ns === SVG && e.$local === 'svg' ? e : null;
		},
		get documentElement() {
			return root_element(doc_of(this));
		},
		getElementsByTagName(name) {
			return by_tag(doc_of(this), text(name));
		},
		getElementsByTagNameNS(ns, local) {
			return by_tag_ns(doc_of(this), text_or_null(ns), text(local));
		},
		getElementsByClassName(names) {
			return by_class(doc_of(this), text(names));
		},
		getElementsByName(name) {
			name = text(name);
			return new_list(NodeList, named_nodes, { __proto__: null, root: doc_of(this), name });
		},
		getElementById(id) {
			return by_id(doc_of(this), text(id));
		},
		createElement(name, options = undefined) {
			const d = doc_of(this);
			name = text(name);
			if (!valid_local_name(name)) dom_error('InvalidCharacterError', `The tag name provided ('${name}') is not a valid name.`);
			if (d.$html) name = ascii_lower(name);
			const how = element_options(options, d);
			return reacting(() =>
				create_element(d, d.$html || d.$type === 'application/xhtml+xml' ? HTML : null, null, name, how.is, true, how.registry)
			);
		},
		createElementNS(ns, name, options = undefined) {
			const d = doc_of(this),
				p = name_parts(text_or_null(ns), text(name), false),
				how = element_options(options, d);
			return reacting(() => create_element(d, p.ns, p.prefix, p.local, how.is, true, how.registry));
		},
		createDocumentFragment() {
			return new_fragment(doc_of(this));
		},
		createTextNode(data) {
			return new_text(doc_of(this), text(data));
		},
		createCDATASection(data) {
			const d = doc_of(this);
			data = text(data);
			if (d.$html) dom_error('NotSupportedError', 'This operation is not supported for HTML documents.');
			if ($indexOf(data, ']]>', 0) >= 0)
				dom_error('InvalidCharacterError', "String cannot contain ']]>' since that is the end delimiter of a CData section.");
			return new_data(CDATASection, 4, d, data);
		},
		createComment(data) {
			return new_comment(doc_of(this), text(data));
		},
		createProcessingInstruction(target, data) {
			const d = doc_of(this);
			target = text(target);
			data = text(data);
			if (!xml_name(target)) dom_error('InvalidCharacterError', `The target provided ('${target}') is not a valid name.`);
			if ($indexOf(data, '?>', 0) >= 0) dom_error('InvalidCharacterError', "The data provided contains '?>'.");
			const n = new_data(ProcessingInstruction, 7, d, data);
			n.$target_name = target;
			return n;
		},
		importNode(node, options = false) {
			const d = doc_of(this);
			a_node(node);
			if (node.$node === 9 || node.$mode !== undefined)
				dom_error(
					'NotSupportedError',
					`The node provided is a ${node.$node === 9 ? 'document' : 'shadow root'}, which may not be imported.`
				);
			const registry = $isObject(options) ? chosen_customs(options, d) : undefined;
			if (registry === null) type_failure("Failed to convert value to 'CustomElementRegistry'.");
			const below = $isObject(options) ? !options.selfOnly : !!options;
			return reacting(() => clone_node(node, d, below, null, registry ?? customs_of(d)));
		},
		adoptNode(node) {
			const d = doc_of(this);
			a_node(node);
			if (node.$node === 9) dom_error('NotSupportedError', "The node provided is of type '#document', which may not be adopted.");
			if (node.$mode !== undefined) wrong_place('The node provided is a shadow root, which may not be adopted.');
			return reacting(() => {
				if (node.$node === 2 && node.$owner !== null) remove_attribute_at(node.$owner, place_of(node.$owner.$attrs, node));
				adopt(node, d);
				return node;
			});
		},
		createAttribute(name) {
			const d = doc_of(this);
			name = text(name);
			if (!valid_attribute_name(name))
				dom_error('InvalidCharacterError', `The localName provided ('${name}') contains an invalid character.`);
			return new_attribute(d, null, null, d.$html ? ascii_lower(name) : name, '');
		},
		createAttributeNS(ns, name) {
			const d = doc_of(this),
				p = name_parts(text_or_null(ns), text(name), true);
			return new_attribute(d, p.ns, p.prefix, p.local, '');
		},
		createEvent(name) {
			doc_of(this);
			const F = interfaces[old_events[ascii_lower(text(name))]];
			if (F === undefined) dom_error('NotSupportedError', `The provided event type ('${name}') is invalid.`);
			const e = plain_event(F.prototype, '', false, false, false),
				fields = event_fields[old_events[ascii_lower(text(name))]];
			if (fields !== undefined) {
				e.$init = { __proto__: null };
				for (let i = 0; i < fields.length; i++)
					e.$init[fields[i][0]] = fields[i][2] === LIST ? [] : fields[i][2] === REQUIRED ? undefined : fields[i][2];
			}
			e.$ready = false;
			return e;
		},
		createRange() {
			return new_range(Range.prototype, doc_of(this));
		},
		createNodeIterator(root, show = 0xffffffff, filter = null) {
			doc_of(this);
			return new_walker(NodeIterator, a_node(root), show, filter);
		},
		createTreeWalker(root, show = 0xffffffff, filter = null) {
			doc_of(this);
			return new_walker(TreeWalker, a_node(root), show, filter);
		},
		get readyState() {
			return doc_of(this).$ready;
		},
		get title() {
			const d = doc_of(this),
				root = root_element(d);
			let t = null;
			if (root !== null && root.$ns === SVG && root.$local === 'svg') {
				for (let c = root.$first; c !== null; c = c.$after)
					if (c.$node === 1 && c.$ns === SVG && c.$local === 'title') {
						t = c;
						break;
					}
			} else t = find_html(d, 'title');
			return t === null ? '' : joined(words(own_text(t)), ' ');
		},
		set title(x) {
			const d = doc_of(this),
				root = root_element(d);
			x = text(x);
			reacting(() => {
				let t = null;
				if (root !== null && root.$ns === SVG && root.$local === 'svg') {
					for (let c = root.$first; c !== null; c = c.$after)
						if (c.$node === 1 && c.$ns === SVG && c.$local === 'title') {
							t = c;
							break;
						}
					if (t === null) insert_checked((t = create_element(d, SVG, null, 'title', null, false)), root, root.$first);
				} else if (root !== null && root.$ns === HTML) {
					t = find_html(d, 'title');
					if (t === null) {
						const head = head_of(d);
						if (head === null) return;
						insert_checked((t = create_element(d, HTML, null, 'title', null, false)), head, null);
					}
				} else return;
				replace_all(x === '' ? null : new_text(d, x), t);
			});
		},
		get body() {
			return body_of(doc_of(this));
		},
		set body(x) {
			const d = doc_of(this);
			if (!is_html(x, 'body') && !is_html(x, 'frameset')) {
				if (!is_element(x) && x !== null)
					type_failure("Failed to set the 'body' property on 'Document': Failed to convert value to 'HTMLElement'.");
				wrong_place(
					x === null
						? 'The new body element is of the wrong type.'
						: `The new body element is of type '${x.tagName}'. It must be either a 'BODY' or 'FRAMESET' element.`
				);
			}
			const old = body_of(d),
				root = root_element(d);
			if (old === x) return;
			if (old === null && root === null) wrong_place('No document element exists.');
			reacting(() => {
				if (old !== null) replace(x, old, old.$parent);
				else insert_checked(x, root, null);
			});
		},
		get head() {
			return head_of(doc_of(this));
		},
		get images() {
			return doc_list(this, 'images', (e) => is_html(e, 'img'));
		},
		get embeds() {
			return doc_list(this, 'embeds', (e) => is_html(e, 'embed'));
		},
		get plugins() {
			return doc_list(this, 'embeds', (e) => is_html(e, 'embed'));
		},
		get links() {
			return doc_list(this, 'links', (e) => (is_html(e, 'a') || is_html(e, 'area')) && has_attribute(e, 'href'));
		},
		get forms() {
			return doc_list(this, 'forms', (e) => is_html(e, 'form'));
		},
		get scripts() {
			return doc_list(this, 'scripts', (e) => is_html(e, 'script'));
		},
		get anchors() {
			return doc_list(this, 'anchors', (e) => is_html(e, 'a') && has_attribute(e, 'name'));
		},
		get applets() {
			return doc_list(this, 'applets', () => false);
		},
		get all() {
			const d = doc_of(this);
			return kept(d, 'all', () => everything_in(d));
		},
		get currentScript() {
			return doc_of(this).$script ?? null;
		},
		get defaultView() {
			return doc_of(this) === page.document ? page.window : null;
		},
		get referrer() {
			doc_of(this);
			return '';
		},
		get domain() {
			doc_of(this);
			return host_text(page_url().host ?? null);
		},
		set domain(x) {
			const d = doc_of(this),
				host = host_text(page_url().host ?? null),
				why = (s) => dom_error('SecurityError', `Failed to set the 'domain' property on 'Document': ${s}`);
			x = text(x);
			if (d !== page.document) why('A browsing context is required to set a domain.');
			if (x === '') why("'' is an empty domain.");
			if (x === host) return;
			if (!ends_with(host, `.${x}`)) why(`'${x}' is not a suffix of '${host}'.`);
			if ($indexOf(x, '.', 0) < 0) why(`'${x}' is a top-level domain.`);
			$refuse('frame');
		},
		get cookie() {
			return doc_of(this) === page.document ? joined(page.cookies, '; ') : '';
		},
		set cookie(x) {
			if (doc_of(this) === page.document) set_cookie(text(x));
		},
		get lastModified() {
			const t = to_local((doc_of(this), $now()));
			return `${digits(month_of(t) + 1, 2)}/${digits(date_of(t), 2)}/${year_text(year_of(t))} ${clock_text(t)}`;
		},
		get dir() {
			const e = root_element(doc_of(this));
			return is_html(e, 'html') ? e.dir : '';
		},
		set dir(x) {
			const e = root_element(doc_of(this));
			if (is_html(e, 'html')) e.dir = x;
		},
		get designMode() {
			return doc_of(this).$editable === true ? 'on' : 'off';
		},
		set designMode(x) {
			doc_of(this).$editable = ascii_lower(text(x)) === 'on';
		},
		get hidden() {
			return doc_of(this) !== page.document || page.visibility !== 'visible';
		},
		get visibilityState() {
			return doc_of(this) === page.document ? page.visibility : 'hidden';
		},
		hasFocus() {
			return doc_of(this) === page.document && page.has_focus;
		},
		get activeElement() {
			const d = doc_of(this);
			return active_in(d) ?? body_of(d);
		},
		get styleSheets() {
			return kept(doc_of(this), 'sheets', () => new_sheet_list(this));
		},
		get adoptedStyleSheets() {
			return kept(doc_of(this), 'adopted', () => []);
		},
		set adoptedStyleSheets(x) {
			const list = sequence(x, as_sheet),
				to = this.adoptedStyleSheets;
			$setLength(to, 0);
			for (let i = 0; i < list.length; i++) $push(to, list[i]);
		},
		get fonts() {
			doc_of(this);
			$refuse('layout');
		},
		get timeline() {
			return kept(doc_of(this), 'timeline', () => new_timeline());
		},
		get scrollingElement() {
			const d = doc_of(this);
			return page.old !== undefined || d.$mode_name !== 'BackCompat' ? root_element(d) : scrolling_body(d);
		},
		get fullscreenElement() {
			return doc_of(this) === page.document ? active_place('fullscreen', this) : null;
		},
		get fullscreenEnabled() {
			return doc_of(this) === page.document;
		},
		exitFullscreen() {
			doc_of(this);
			return leave_fullscreen();
		},
		get pointerLockElement() {
			return doc_of(this) === page.document ? active_place('pointer', this) : null;
		},
		exitPointerLock() {
			if (doc_of(this) === page.document) leave_pointer_lock();
		},
		getSelection() {
			return doc_of(this) === page.document ? page.selection : null;
		},
		getAnimations() {
			update_motion();
			return animations_below(doc_of(this));
		},
		open(url = undefined, name = undefined, features = undefined) {
			const d = doc_of(this);
			if ($count(arguments) > 2) {
				if (d !== page.document) dom_error('InvalidAccessError', 'The document has no window associated.');
				return window_functions.open(url, name, features);
			}
			return open_document(d);
		},
		close() {
			close_document(doc_of(this));
		},
		write(...parts) {
			write_document(doc_of(this), parts, '');
		},
		writeln(...parts) {
			write_document(doc_of(this), parts, '\n');
		},
		execCommand(command) {
			doc_of(this);
			$refuse('editing commands');
		},
		queryCommandSupported(command) {
			return commands_of(doc_of(this), 'queryCommandSupported') && editing_commands[ascii_lower(text(command))] === true;
		},
		queryCommandEnabled(command) {
			return commands_of(doc_of(this), 'queryCommandEnabled') && command_works(ascii_lower(text(command)));
		},
		elementFromPoint(x, y) {
			doc_of(this);
			$refuse('layout');
		},
		elementsFromPoint(x, y) {
			doc_of(this);
			$refuse('layout');
		},
		caretPositionFromPoint(x, y) {
			doc_of(this);
			$refuse('layout');
		},
		createElementFromHTML: undefined,
		clear() {
			doc_of(this);
		},
		captureEvents() {
			doc_of(this);
		},
		releaseEvents() {
			doc_of(this);
		}
	}
);
$delete(Document.prototype, 'createElementFromHTML');
$members(Document.prototype, parent_members());
unscopable(Document, ['append', 'prepend', 'replaceChildren', 'fullscreen']);
/** Whether a document takes commands for editing at all. */
const commands_of = (d, name) => {
	if (page.old !== undefined) return false;
	if (!d.$html)
		dom_error('InvalidStateError', `Failed to execute '${name}' on 'Document': ${name} is only supported on HTML documents.`);
	return d === page.document;
};
const editing_commands = set_of(
		'backcolor bold copy createlink cut defaultparagraphseparator delete findstring fontname fontsize fontsizedelta forecolor formatblock forwarddelete hilitecolor indent inserthorizontalrule inserthtml insertimage insertlinebreak insertnewlineinquotedcontent insertorderedlist insertparagraph inserttext insertunorderedlist italic justifycenter justifyfull justifyleft justifynone justifyright outdent pasteandmatchstyle print redo removeformat selectall strikethrough stylewithcss subscript superscript transpose underline undo unlink unselect usecss'
	),
	field_commands = set_of('delete forwarddelete inserthtml insertlinebreak insertparagraph inserttext unselect'),
	unsure_commands = set_of('copy cut pasteandmatchstyle redo undo removeformat transpose unlink'),
	free_commands = set_of('defaultparagraphseparator findstring print selectall stylewithcss usecss');
function command_works(name) {
	if (editing_commands[name] !== true) return false;
	if (free_commands[name] === true) return true;
	const r = page.selection.$range;
	if (page.focused !== null && is_text_field(page.focused) && !is_disabled(page.focused)) {
		if (unsure_commands[name] === true || has_attribute(page.focused, 'readonly')) $refuse('editing commands');
		return field_commands[name] === true;
	}
	if (r === null) return false;
	const at = r.$start.node;
	if (is_editable(at.$node === 1 ? at : parent_element(at))) return unsure_commands[name] !== true || $refuse('editing commands');
	const chosen = compare_edges(r.$start, r.$end) !== 0;
	if (chosen && page.person_acts && (name === 'copy' || name === 'cut')) $refuse('editing commands');
	return chosen && name === 'unselect';
}
const XMLDocument = new_interface('XMLDocument', Document, null, {});
$members(Document, {
	parseHTMLUnsafe(html) {
		const d = parse_document(html_text(html, 'Document parseHTMLUnsafe'), true);
		return d;
	}
});
const active_place = (what, root) => {
	const e = page[what];
	if (!e) return null;
	const seen = retarget(e, root);
	return root_of(seen) === root ? seen : null;
};
const named_nodes = {
	__proto__: null,
	kind: 'NodeList',
	length(t) {
		let n = 0;
		for (let x = t.$about.root; x !== null; x = following(x, t.$about.root))
			if (is_html(x) && get_attribute(x, 'name') === t.$about.name) n++;
		return n;
	},
	at(t, i) {
		for (let x = t.$about.root; x !== null; x = following(x, t.$about.root))
			if (is_html(x) && get_attribute(x, 'name') === t.$about.name && i-- === 0) return x;
	}
};
const old_events = {
	__proto__: null,
	beforeunloadevent: 'BeforeUnloadEvent',
	compositionevent: 'CompositionEvent',
	customevent: 'CustomEvent',
	devicemotionevent: 'DeviceMotionEvent',
	deviceorientationevent: 'DeviceOrientationEvent',
	dragevent: 'DragEvent',
	event: 'Event',
	events: 'Event',
	focusevent: 'FocusEvent',
	hashchangeevent: 'HashChangeEvent',
	htmlevents: 'Event',
	keyboardevent: 'KeyboardEvent',
	messageevent: 'MessageEvent',
	mouseevent: 'MouseEvent',
	mouseevents: 'MouseEvent',
	storageevent: 'StorageEvent',
	svgevents: 'Event',
	textevent: 'TextEvent',
	uievent: 'UIEvent',
	uievents: 'UIEvent'
};

const DOMImplementation = new_interface('DOMImplementation', null, null, {
	createDocumentType(name, public_id, system_id) {
		const d = this.$about;
		name = text(name);
		for (let i = 0; i < name.length; i++) {
			const c = $charCode(name, i);
			if (is_space(c) || c === 0 || c === 62) bad_name('doctype name', name);
		}
		return new_doctype(d, name, text(public_id), text(system_id));
	},
	createDocument(ns, name, doctype = null) {
		ns = text_or_null(ns);
		name = text_or_empty(name);
		if (doctype !== null && doctype_of(doctype) === undefined) return null;
		const d = new_document(
			XMLDocument,
			ns === HTML ? 'application/xhtml+xml' : ns === SVG ? 'image/svg+xml' : 'application/xml',
			false
		);
		d.$origin = this.$about.$origin;
		let e = null;
		if (name !== '') {
			const p = name_parts(ns, name, false);
			e = create_element(d, p.ns, p.prefix, p.local, null, false);
		}
		if (doctype !== null) insert_checked(doctype, d, null);
		if (e !== null) insert_checked(e, d, null);
		return d;
	},
	createHTMLDocument(title = undefined) {
		const d = new_document(Document, 'text/html', true),
			make = (name, parent) => insert_checked(create_element(d, HTML, null, name, null, false), parent, null);
		d.$origin = this.$about.$origin;
		insert_checked(new_doctype(d, 'html', '', ''), d, null);
		const html = make('html', d),
			head = make('head', html);
		if (title !== undefined) insert_checked(new_text(d, text(title)), make('title', head), null);
		make('body', html);
		return d;
	},
	hasFeature() {
		return true;
	}
});

const DOMParser = new_interface(
	'DOMParser',
	null,
	function () {
		const p = $make(proto_for(this, DOMParser), 'Plain');
		p.$parser = true;
		return p;
	},
	{
		parseFromString(string, type) {
			if (this?.$parser !== true) illegal();
			string = html_text(string, 'DOMParser parseFromString');
			type = text(type);
			let d;
			if (type === 'text/html') d = parse_document(string, false);
			else if (type === 'text/xml' || type === 'application/xml' || type === 'application/xhtml+xml' || type === 'image/svg+xml')
				d = parse_xml_document($wellFormed(string), type);
			else type_failure(`The provided value '${type}' is not a valid enum value of type SupportedType.`);
			d.$url = page.document === undefined ? 'about:blank' : page.document.$url;
			return d;
		}
	}
);
const XMLSerializer = new_interface(
	'XMLSerializer',
	null,
	function () {
		const p = $make(proto_for(this, XMLSerializer), 'Plain');
		p.$parser = true;
		return p;
	},
	{
		serializeToString(root) {
			if (this?.$parser !== true) illegal();
			return xml_of(a_node(root), false);
		}
	}
);

// Mutation observers

const record_of = (x) => ($isObject(x) && x.$record !== undefined ? x : illegal());
const MutationRecord = new_interface('MutationRecord', null, null, {
	get type() {
		return record_of(this).$record.type;
	},
	get target() {
		return record_of(this).$record.target;
	},
	get addedNodes() {
		return record_of(this).$record.added;
	},
	get removedNodes() {
		return record_of(this).$record.removed;
	},
	get previousSibling() {
		return record_of(this).$record.before;
	},
	get nextSibling() {
		return record_of(this).$record.after;
	},
	get attributeName() {
		return record_of(this).$record.name;
	},
	get attributeNamespace() {
		return record_of(this).$record.ns;
	},
	get oldValue() {
		return record_of(this).$record.old;
	}
});
function new_record(type, target, name, ns, old, added, removed, before, after) {
	const r = $make(MutationRecord.prototype, 'Plain');
	r.$record = {
		__proto__: null,
		type,
		target,
		name,
		ns,
		old,
		added: node_list(added),
		removed: node_list(removed),
		before,
		after
	};
	return r;
}
page.observers = [];
page.waking = false;
function wake_observers() {
	if (page.waking) return;
	page.waking = true;
	$job(() => {
		page.waking = false;
		// Only those that have something now. What they cause is told in a next round, after the slots, as in browsers.
		const all = [],
			slots = page.slots;
		page.slots = [];
		for (let i = 0; i < page.observers.length; i++)
			if (page.observers[i].$records.length > 0) $push(all, page.observers[i]);
			else drop_transient(page.observers[i]);
		for (let i = 0; i < all.length; i++) {
			const o = all[i],
				records = o.$records;
			o.$records = [];
			drop_transient(o);
			if (records.length > 0) call_back(o.$callback, o, [records, o]);
		}
		for (let i = 0; i < slots.length; i++) fire(slots[i], 'slotchange', Event, true);
	});
}
const drop_transient = (o, source = undefined) => {
	for (let i = 0; i < o.$transient.length; i++) {
		const n = o.$transient[i],
			left = [];
		if (n.$observers === undefined) continue;
		for (let j = 0; j < n.$observers.length; j++)
			if (!(
				n.$observers[j].observer === o &&
				n.$observers[j].source !== undefined &&
				(source === undefined || n.$observers[j].source === source)
			))
				$push(left, n.$observers[j]);
		n.$observers = left.length > 0 ? left : undefined;
	}
	if (source === undefined) o.$transient = [];
};
const observer_of = (x) => ($isObject(x) && x.$records !== undefined ? x : illegal());
const MutationObserver = new_interface(
	'MutationObserver',
	null,
	function (callback) {
		if (!$isCallable(callback)) type_failure("Failed to construct 'MutationObserver': parameter 1 is not of type 'Function'.");
		const o = $make(proto_for(this, MutationObserver), 'Plain');
		o.$callback = callback;
		o.$records = [];
		o.$nodes = [];
		o.$transient = [];
		return o;
	},
	{
		observe(target, options = undefined) {
			const o = observer_of(this);
			a_node(target);
			options = dictionary(options);
			const old = options.attributeOldValue,
				filter = options.attributeFilter,
				data_old = options.characterDataOldValue;
			let attributes = options.attributes,
				data = options.characterData;
			const how = {
				__proto__: null,
				childList: !!options.childList,
				subtree: !!options.subtree,
				attributes: attributes === undefined ? old !== undefined || filter !== undefined : !!attributes,
				attributeOldValue: !!old,
				filter: filter === undefined ? undefined : sequence(filter, text),
				characterData: data === undefined ? data_old !== undefined : !!data,
				characterDataOldValue: !!data_old
			};
			if (!how.childList && !how.attributes && !how.characterData)
				type_failure("The options object must set at least one of 'attributes', 'characterData', or 'childList' to true.");
			if (how.attributeOldValue && !how.attributes)
				type_failure("The options object may only set 'attributeOldValue' to true when 'attributes' is true or not present.");
			if (how.filter !== undefined && !how.attributes)
				type_failure("The options object may only set 'attributeFilter' when 'attributes' is true or not present.");
			if (how.characterDataOldValue && !how.characterData)
				type_failure(
					"The options object may only set 'characterDataOldValue' to true when 'characterData' is true or not present."
				);
			page.observing = true;
			if (!has(page.observers, o)) $push(page.observers, o);
			const list = (target.$observers ??= []);
			for (let i = 0; i < list.length; i++)
				if (list[i].observer === o && list[i].source === undefined) {
					drop_transient(o, list[i]);
					list[i].options = how;
					return;
				}
			$push(list, { __proto__: null, observer: o, options: how, source: undefined });
			$push(o.$nodes, target);
		},
		disconnect() {
			const o = observer_of(this);
			drop_transient(o);
			for (let i = 0; i < o.$nodes.length; i++) {
				const n = o.$nodes[i],
					left = [];
				if (n.$observers === undefined) continue;
				for (let j = 0; j < n.$observers.length; j++) if (n.$observers[j].observer !== o) $push(left, n.$observers[j]);
				n.$observers = left.length > 0 ? left : undefined;
			}
			o.$nodes = [];
			o.$records = [];
			const at = place_of(page.observers, o);
			if (at >= 0) take_out(page.observers, at);
			if (page.observers.length === 0) page.observing = undefined;
		},
		takeRecords() {
			const o = observer_of(this),
				r = o.$records;
			o.$records = [];
			return r;
		}
	},
	1
);

// Walkers

const NodeFilter = {
	FILTER_ACCEPT: 1,
	FILTER_REJECT: 2,
	FILTER_SKIP: 3,
	SHOW_ALL: 0xffffffff,
	SHOW_ELEMENT: 1,
	SHOW_ATTRIBUTE: 2,
	SHOW_TEXT: 4,
	SHOW_CDATA_SECTION: 8,
	SHOW_ENTITY_REFERENCE: 16,
	SHOW_ENTITY: 32,
	SHOW_PROCESSING_INSTRUCTION: 64,
	SHOW_COMMENT: 128,
	SHOW_DOCUMENT: 256,
	SHOW_DOCUMENT_TYPE: 512,
	SHOW_DOCUMENT_FRAGMENT: 1024,
	SHOW_NOTATION: 2048
};
const NodeFilterInterface = new_interface('NodeFilter', null, null, {});
$delete(NodeFilterInterface, 'prototype');
for (const name in NodeFilter) $define(NodeFilterInterface, name, NodeFilter[name], 2);
function new_walker(F, root, show, filter) {
	const w = $make(F.prototype, 'Plain');
	w.$walker = F === TreeWalker ? 1 : 2;
	w.$root = root;
	w.$show = ulong(show);
	w.$filter =
		filter === null || filter === undefined
			? null
			: $isObject(filter)
				? filter
				: type_failure("parameter 3 is not of type 'Object'.");
	w.$at = root;
	w.$before_it = true;
	w.$busy = false;
	if (w.$walker === 2) $push(live.iterators, w);
	return w;
}
function filtered(w, n) {
	if (w.$busy) dom_error('InvalidStateError', 'The filter is already running.');
	if (((w.$show >>> (n.$node - 1)) & 1) === 0) return 3;
	if (w.$filter === null) return 1;
	w.$busy = true;
	try {
		return ushort(call_method(w.$filter, 'acceptNode', undefined, [n]));
	} finally {
		w.$busy = false;
	}
}
const walker_of = (x, kind) => ($isObject(x) && x.$walker === kind ? x : illegal());
function walk_children(w, first) {
	let n = first ? w.$at.$first : w.$at.$last;
	while (n !== null) {
		const r = filtered(w, n);
		if (r === 1) return (w.$at = n);
		if (r === 3) {
			const c = first ? n.$first : n.$last;
			if (c !== null) {
				n = c;
				continue;
			}
		}
		while (n !== null) {
			const s = first ? n.$after : n.$before;
			if (s !== null) {
				n = s;
				break;
			}
			n = n.$parent;
			if (n === null || n === w.$root || n === w.$at) return null;
		}
	}
	return null;
}
function walk_siblings(w, next) {
	let n = w.$at;
	if (n === w.$root) return null;
	for (;;) {
		let s = next ? n.$after : n.$before;
		while (s !== null) {
			n = s;
			const r = filtered(w, n);
			if (r === 1) return (w.$at = n);
			s = next ? n.$first : n.$last;
			if (r === 2 || s === null) s = next ? n.$after : n.$before;
		}
		n = n.$parent;
		if (n === null || n === w.$root || filtered(w, n) === 1) return null;
	}
}
const TreeWalker = new_interface('TreeWalker', null, null, {
	get root() {
		return walker_of(this, 1).$root;
	},
	get whatToShow() {
		return walker_of(this, 1).$show;
	},
	get filter() {
		return walker_of(this, 1).$filter;
	},
	get currentNode() {
		return walker_of(this, 1).$at;
	},
	set currentNode(x) {
		walker_of(this, 1).$at = a_node(x);
	},
	parentNode() {
		const w = walker_of(this, 1);
		let n = w.$at;
		while (n !== null && n !== w.$root) {
			n = n.$parent;
			if (n !== null && filtered(w, n) === 1) return (w.$at = n);
		}
		return null;
	},
	firstChild() {
		return walk_children(walker_of(this, 1), true);
	},
	lastChild() {
		return walk_children(walker_of(this, 1), false);
	},
	previousSibling() {
		return walk_siblings(walker_of(this, 1), false);
	},
	nextSibling() {
		return walk_siblings(walker_of(this, 1), true);
	},
	previousNode() {
		const w = walker_of(this, 1);
		let n = w.$at;
		while (n !== w.$root) {
			let s = n.$before;
			while (s !== null) {
				n = s;
				let r = filtered(w, n);
				while (r !== 2 && n.$last !== null) {
					n = n.$last;
					r = filtered(w, n);
				}
				if (r === 1) return (w.$at = n);
				s = n.$before;
			}
			if (n === w.$root || n.$parent === null) return null;
			n = n.$parent;
			if (filtered(w, n) === 1) return (w.$at = n);
		}
		return null;
	},
	nextNode() {
		const w = walker_of(this, 1);
		let n = w.$at,
			r = 1;
		for (;;) {
			while (r !== 2 && n.$first !== null) {
				n = n.$first;
				r = filtered(w, n);
				if (r === 1) return (w.$at = n);
			}
			n = not_below(n, w.$root);
			if (n === null) return null;
			r = filtered(w, n);
			if (r === 1) return (w.$at = n);
		}
	}
});
/** Goes on from the last node, in a place of its own. That is `it`'s place too once the filter takes a node. Both change
 *  when the filter takes nodes out of the tree. */
function iterate(it, next) {
	const now = { __proto__: null, $root: it.$root, $at: it.$at, $before_it: it.$before_it };
	$push(live.iterators, now);
	try {
		for (;;) {
			if (next ? now.$before_it : !now.$before_it) now.$before_it = !next;
			else {
				const n = next ? following(now.$at, it.$root) : preceding(now.$at, it.$root);
				if (n === null) return null;
				now.$at = n;
			}
			const n = now.$at;
			if (filtered(it, n) === 1) {
				it.$at = now.$at;
				it.$before_it = now.$before_it;
				return n;
			}
		}
	} finally {
		take_out(live.iterators, place_of(live.iterators, now));
	}
}
function before_removal(it, n) {
	if (!contains(n, it.$at) || contains(n, it.$root)) return;
	if (it.$before_it) {
		const next = not_below(n, it.$root);
		if (next !== null) {
			it.$at = next;
			return;
		}
		it.$before_it = false;
	}
	let at = n.$before;
	if (at === null) {
		it.$at = n.$parent;
		return;
	}
	while (at.$last !== null) at = at.$last;
	it.$at = at;
}
const NodeIterator = new_interface('NodeIterator', null, null, {
	get root() {
		return walker_of(this, 2).$root;
	},
	get whatToShow() {
		return walker_of(this, 2).$show;
	},
	get filter() {
		return walker_of(this, 2).$filter;
	},
	get referenceNode() {
		return walker_of(this, 2).$at;
	},
	get pointerBeforeReferenceNode() {
		return walker_of(this, 2).$before_it;
	},
	nextNode() {
		return iterate(walker_of(this, 2), true);
	},
	previousNode() {
		return iterate(walker_of(this, 2), false);
	},
	detach() {
		walker_of(this, 2);
	}
});

// Ranges. An edge is { node, at }.

const range_of = (x) => ($isObject(x) && x.$start !== undefined ? x : illegal());
const edge_at = (node, at) => ({ __proto__: null, node, at });
function new_range(proto, node) {
	const r = $make(proto, 'Plain');
	r.$start = edge_at(node, 0);
	r.$end = edge_at(node, 0);
	r.$live = proto !== StaticRange.prototype;
	if (r.$live) $push(live.ranges, r);
	return r;
}
/** -1, 0 or 1 if one edge is before, at or after another in the same tree. */
function compare_edges(a, b) {
	if (a.node === b.node) return a.at < b.at ? -1 : a.at > b.at ? 1 : 0;
	if (compare_nodes(a.node, b.node) > 0) return -compare_edges(b, a);
	if (contains(a.node, b.node)) {
		let c = b.node;
		while (c.$parent !== a.node) c = c.$parent;
		if (place_in_parent(c) < a.at) return 1;
	}
	return -1;
}
function set_edge(r, start, node, at) {
	if (node.$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
	const length = length_of(node);
	if (at > length) dom_error('IndexSizeError', `There is no child at offset ${at}.`);
	const edge = edge_at(node, at),
		other = start ? r.$end : r.$start;
	const crossed =
		root_of(node) !== root_of(other.node) || (start ? compare_edges(edge, other) > 0 : compare_edges(edge, other) < 0);
	if (start) r.$start = edge;
	else r.$end = edge;
	if (crossed) {
		if (start) r.$end = edge_at(node, at);
		else r.$start = edge_at(node, at);
	}
	range_moved(r);
}
const range_moved = (r) => {
	if (page.selection?.$range === r) selection_changed();
};
const parent_or_error = (n) => n.$parent ?? dom_error('InvalidNodeTypeError', 'the given Node has no parent.');
const AbstractRange = new_interface('AbstractRange', null, null, {
	get startContainer() {
		return range_of(this).$start.node;
	},
	get startOffset() {
		return range_of(this).$start.at;
	},
	get endContainer() {
		return range_of(this).$end.node;
	},
	get endOffset() {
		return range_of(this).$end.at;
	},
	get collapsed() {
		const r = range_of(this);
		return r.$start.node === r.$end.node && r.$start.at === r.$end.at;
	}
});
/** The ranges of an input event go along with changes to the page, but nobody can move them. */
function live_ranges(all) {
	const out = [];
	for (let i = 0; i < all.length; i++) {
		const r = range_of(all[i]),
			n = new_range(Range.prototype, r.$start.node);
		check_edge(r.$start.node, r.$start.at);
		check_edge(r.$end.node, r.$end.at);
		n.$start = r.$start;
		n.$end = r.$end;
		$push(out, n);
	}
	return out;
}
function still_range(r) {
	const n = new_range(StaticRange.prototype, r.$start.node);
	n.$start = r.$start;
	n.$end = r.$end;
	return n;
}
const StaticRange = new_interface(
	'StaticRange',
	AbstractRange,
	function (init) {
		const { endContainer, endOffset, startContainer, startOffset } = dictionary(init);
		for (let i2 = 0, all2 = [endContainer, startContainer]; i2 < all2.length; i2++) {
			const n = all2[i2];
			if (!is_node(n)) type_failure('member is not of type Node.');
		}
		if (endOffset === undefined || startOffset === undefined) type_failure('required member is undefined.');
		if (startContainer.$node === 10 || startContainer.$node === 2 || endContainer.$node === 10 || endContainer.$node === 2)
			dom_error('InvalidNodeTypeError', 'A boundary may not be a doctype or an attribute.');
		const r = new_range(StaticRange.prototype, startContainer);
		$setProto(r, proto_for(this, StaticRange));
		r.$start.at = ulong(startOffset);
		r.$end = edge_at(endContainer, ulong(endOffset));
		return r;
	},
	{},
	1
);
function common_ancestor(r) {
	let n = r.$start.node;
	while (!contains(n, r.$end.node)) n = n.$parent;
	return n;
}
const inside_range = (n, r) => compare_edges(edge_at(n, 0), r.$start) > 0 && compare_edges(edge_at(n, length_of(n)), r.$end) < 0;
/** Takes the contents of a range out, or copies them, or drops them. `how` is 'extract', 'clone' or 'delete'. */
function range_contents(r, how) {
	const { node: from, at: start } = r.$start,
		{ node: to, at: end } = r.$end,
		document = document_of(from),
		made = how === 'delete' ? null : new_fragment(document);
	if (from === to && start === end) return made;
	const part = (n, a, b) => {
		if (made !== null) {
			const c = clone_node(n, document, false);
			c.$data = $sub(n.$data, a, b);
			insert(c, made, null);
		}
		if (how !== 'clone') replace_data(n, a, b - a, '');
	};
	if (from === to && is_data(from)) {
		part(from, start, end);
		return made;
	}
	const top = common_ancestor(r);
	let first = null,
		last = null;
	if (!contains(from, to))
		for (let c = top.$first; c !== null; c = c.$after)
			if (contains(c, from)) {
				first = c;
				break;
			}
	if (!contains(to, from))
		for (let c = top.$last; c !== null; c = c.$before)
			if (contains(c, to)) {
				last = c;
				break;
			}
	const whole = [];
	for (let c = top.$first; c !== null; c = c.$after)
		if (inside_range(c, r)) {
			if (c.$node === 10 && how !== 'delete') wrong_place('A doctype cannot be in the contents of a range.');
			$push(whole, c);
		}
	let node = from,
		at = start;
	if (!contains(from, to)) {
		let n = from;
		while (n.$parent !== null && !contains(n.$parent, to)) n = n.$parent;
		node = n.$parent;
		at = place_in_parent(n) + 1;
	}
	const partial = (c, a, b, at_start) => {
		if (is_data(c)) {
			part(c, a, b);
			return;
		}
		const copy_of = made === null ? null : clone_node(c, document, false);
		if (made !== null) insert(copy_of, made, null);
		const sub = new_range(Range.prototype, document);
		sub.$start = at_start ? edge_at(from, start) : edge_at(c, 0);
		sub.$end = at_start ? edge_at(c, length_of(c)) : edge_at(to, end);
		const inner = range_contents(sub, how);
		drop_range(sub);
		if (made !== null) insert(inner, copy_of, null);
	};
	if (first !== null) partial(first, start, length_of(from), true);
	for (let i = 0; i < whole.length; i++) {
		if (how === 'clone') insert(clone_node(whole[i], document, true), made, null);
		else if (how === 'extract') {
			remove(whole[i]);
			insert(whole[i], made, null);
		} else if (whole[i].$parent !== null) remove(whole[i]);
	}
	if (last !== null) partial(last, 0, end, false);
	if (how !== 'clone') {
		r.$start = edge_at(node, at);
		r.$end = edge_at(node, at);
	}
	return made;
}
const drop_range = (r) => {
	const at = place_of(live.ranges, r);
	if (at >= 0) take_out(live.ranges, at);
};
function insert_in_range(r, n) {
	const start = r.$start.node;
	if (start.$node === 7 || start.$node === 8 || (is_text(start) && start.$parent === null) || start === n || start.$node === 2)
		wrong_place('This node type does not support this method.');
	let next = is_text(start) ? start : child_at(start, r.$start.at);
	const parent = next === null ? start : next.$parent;
	check_place(n, parent, next, false);
	if (is_text(start)) next = split_text(start, r.$start.at);
	if (n === next) next = n.$after;
	if (n.$parent !== null) remove(n);
	let at = next === null ? length_of(parent) : place_in_parent(next);
	at += n.$node === 11 ? count_children(n) : 1;
	insert(n, parent, next);
	if (r.$start.node === r.$end.node && r.$start.at === r.$end.at) r.$end = edge_at(parent, at);
}
const Range = new_interface(
	'Range',
	AbstractRange,
	function () {
		const r = new_range(Range.prototype, page.document);
		$setProto(r, proto_for(this, Range));
		return r;
	},
	{
		get commonAncestorContainer() {
			return common_ancestor(range_of(this));
		},
		setStart(node, offset) {
			set_edge(range_of(this), true, a_node(node), ulong(offset));
		},
		setEnd(node, offset) {
			set_edge(range_of(this), false, a_node(node), ulong(offset));
		},
		setStartBefore(node) {
			set_edge(range_of(this), true, parent_or_error(a_node(node)), place_in_parent(node));
		},
		setStartAfter(node) {
			set_edge(range_of(this), true, parent_or_error(a_node(node)), place_in_parent(node) + 1);
		},
		setEndBefore(node) {
			set_edge(range_of(this), false, parent_or_error(a_node(node)), place_in_parent(node));
		},
		setEndAfter(node) {
			set_edge(range_of(this), false, parent_or_error(a_node(node)), place_in_parent(node) + 1);
		},
		collapse(to_start = false) {
			const r = range_of(this);
			if (to_start) r.$end = edge_at(r.$start.node, r.$start.at);
			else r.$start = edge_at(r.$end.node, r.$end.at);
			range_moved(r);
		},
		selectNode(node) {
			const r = range_of(this),
				p = parent_or_error(a_node(node)),
				at = place_in_parent(node);
			r.$start = edge_at(p, at);
			r.$end = edge_at(p, at + 1);
			range_moved(r);
		},
		selectNodeContents(node) {
			const r = range_of(this);
			if (a_node(node).$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
			r.$start = edge_at(node, 0);
			r.$end = edge_at(node, length_of(node));
			range_moved(r);
		},
		compareBoundaryPoints(how, other) {
			const r = range_of(this);
			how = ushort(how);
			range_of(other);
			if (how > 3)
				dom_error(
					'NotSupportedError',
					"The comparison method provided must be one of 'START_TO_START', 'START_TO_END', 'END_TO_END', or 'END_TO_START'."
				);
			if (root_of(r.$start.node) !== root_of(other.$start.node))
				dom_error('WrongDocumentError', 'The two Ranges are not in the same tree.');
			return how === 0
				? compare_edges(r.$start, other.$start)
				: how === 1
					? compare_edges(r.$end, other.$start)
					: how === 2
						? compare_edges(r.$end, other.$end)
						: compare_edges(r.$start, other.$end);
		},
		deleteContents() {
			const r = range_of(this);
			reacting(() => range_contents(r, 'delete'));
		},
		extractContents() {
			const r = range_of(this);
			return reacting(() => range_contents(r, 'extract'));
		},
		cloneContents() {
			const r = range_of(this);
			return reacting(() => range_contents(r, 'clone'));
		},
		insertNode(node) {
			const r = range_of(this);
			a_node(node);
			reacting(() => insert_in_range(r, node));
		},
		surroundContents(node) {
			const r = range_of(this);
			a_node(node);
			for (let n = r.$start.node; n !== null; n = n.$parent)
				if (!is_text(n) && !contains(n, r.$end.node))
					dom_error('InvalidStateError', 'The Range has partially selected a non-Text node.');
			for (let n = r.$end.node; n !== null; n = n.$parent)
				if (!is_text(n) && !contains(n, r.$start.node))
					dom_error('InvalidStateError', 'The Range has partially selected a non-Text node.');
			if (node.$node === 9 || node.$node === 10 || node.$node === 11)
				dom_error('InvalidNodeTypeError', `The node provided is of type '${node.nodeName}'.`);
			reacting(() => {
				const f = range_contents(r, 'extract');
				if (node.$first !== null) replace_all(null, node);
				insert_in_range(r, node);
				insert_checked(f, node, null);
				const p = node.$parent,
					at = place_in_parent(node);
				r.$start = edge_at(p, at);
				r.$end = edge_at(p, at + 1);
			});
		},
		cloneRange() {
			const r = range_of(this),
				c = new_range(Range.prototype, r.$start.node);
			c.$start.at = r.$start.at;
			c.$end = edge_at(r.$end.node, r.$end.at);
			return c;
		},
		detach() {
			range_of(this);
		},
		isPointInRange(node, offset) {
			const r = range_of(this);
			if (root_of(a_node(node)) !== root_of(r.$start.node)) return false;
			if (node.$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
			offset = ulong(offset);
			if (offset > length_of(node)) dom_error('IndexSizeError', `There is no child at offset ${offset}.`);
			const e = edge_at(node, offset);
			return compare_edges(e, r.$start) >= 0 && compare_edges(e, r.$end) <= 0;
		},
		comparePoint(node, offset) {
			const r = range_of(this);
			if (root_of(a_node(node)) !== root_of(r.$start.node))
				dom_error('WrongDocumentError', 'The node provided and the Range are not in the same tree.');
			if (node.$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
			offset = ulong(offset);
			if (offset > length_of(node)) dom_error('IndexSizeError', `There is no child at offset ${offset}.`);
			const e = edge_at(node, offset);
			return compare_edges(e, r.$start) < 0 ? -1 : compare_edges(e, r.$end) > 0 ? 1 : 0;
		},
		intersectsNode(node) {
			const r = range_of(this);
			if (root_of(a_node(node)) !== root_of(r.$start.node)) return false;
			const p = node.$parent;
			if (p === null) return true;
			const at = place_in_parent(node);
			return compare_edges(edge_at(p, at), r.$end) < 0 && compare_edges(edge_at(p, at + 1), r.$start) > 0;
		},
		toString() {
			const r = range_of(this),
				{ node: from, at: start } = r.$start,
				{ node: to, at: end } = r.$end;
			if (from === to && is_text(from)) return $sub(from.$data, start, end);
			let out = is_text(from) ? $sub(from.$data, start, from.$data.length) : '';
			const top = common_ancestor(r);
			for (let n = top; n !== null; n = following(n, top)) if (is_text(n) && inside_range(n, r)) out += n.$data;
			return is_text(to) ? out + $sub(to.$data, 0, end) : out;
		},
		createContextualFragment(html) {
			const r = range_of(this),
				n = r.$start.node;
			html = html_text(html, 'Range createContextualFragment');
			let e = n.$node === 1 ? n : parent_element(n);
			if (e === null || (is_html(e, 'html') && e.$document.$html)) e = plain_element(document_of(n), HTML, null, 'body');
			const f = reacting(() => parse_fragment(html, e));
			// The parser of XML lets these through.
			if (!e.$document.$html)
				for (let x = f.$first; x !== null;) {
					if (!is_html(x, 'html') && !is_html(x, 'head') && !is_html(x, 'body')) {
						x = x.$after;
						continue;
					}
					const next = x.$first ?? x.$after;
					while (x.$first !== null) insert(x.$first, f, x);
					remove(x);
					x = next;
				}
			for (let x = f; x !== null; x = following(x, f))
				if (is_html(x, 'script')) {
					x.$started = x.$unclosed === true;
					x.$from_parser = false;
				}
			return f;
		},
		getBoundingClientRect() {
			const r = range_of(this);
			return page.old === undefined && !range_has_boxes(r) ? new_rect(DOMRect.prototype, 0, 0, 0, 0) : layout_box(null);
		},
		getClientRects() {
			const r = range_of(this);
			if (page.old !== undefined) return [];
			return range_has_boxes(r) ? layout_of(null, 'box') : new_list(DOMRectList, rect_list, []);
		}
	}
);
constants(Range, { START_TO_START: 0, START_TO_END: 1, END_TO_END: 2, END_TO_START: 3 });

/** Whether something in a range is laid out, so that it has a place. */
function range_has_boxes(r) {
	const { node: from } = r.$start,
		{ node: to } = r.$end;
	if (!is_connected(from) || document_of(from) !== page.document) return false;
	if (is_text(from) && has_box(from)) return true;
	if (is_text(to) && r.$end.at > 0 && has_box(to)) return true;
	const top = common_ancestor(r);
	for (let n = top; n !== null; n = following(n, top))
		if (n.$node !== 9 && inside_range(n, r) && (is_text(n) || n.$node === 1) && has_box(n)) return true;
	return false;
}

// The selection. It has one range at most.

const selection_of = (x) => ($isObject(x) && x.$range !== undefined ? (x.$lost === true ? $refuse('layout') : x) : illegal());
page.selection_event = false;
function selection_changed() {
	if (page.selection_event) return;
	page.selection_event = true;
	start_timer(
		() => {
			page.selection_event = false;
			fire(page.document, 'selectionchange');
		},
		0,
		[],
		false
	);
}
const shown_range = (s) => {
	const r = s.$range;
	return r !== null && composed_root(r.$start.node) === page.document ? r : null;
};
function select(s, r, backwards = false) {
	s.$lost = false;
	if (s.$own && s.$range !== null && s.$range !== r) drop_range(s.$range);
	s.$range = r;
	s.$field = undefined;
	s.$own = r !== null;
	s.$backwards = backwards;
	selection_changed();
}
const stands_alone = set_of('img input select textarea object br hr table');
/** The first place in an editable element where the caret can be. Null if there is none. */
function first_caret(host) {
	let blocks = false;
	const before = (x) => ({ __proto__: null, node: x.$parent, at: place_in_parent(x) });
	for (let x = host.$first; x !== null;) {
		let into = true;
		if (x.$node === 3) {
			if (x.$data.length > 0 && computed(x.$parent, 'visibility') === 'visible') {
				const spaces = computed(x.$parent, 'white-space');
				if (spaces !== 'normal' && spaces !== 'nowrap' && spaces !== 'pre-line') return { __proto__: null, node: x, at: 0 };
				for (let i = 0; i < x.$data.length; i++) {
					const c = $charCode(x.$data, i);
					if (!is_space(c) || (c === 10 && spaces === 'pre-line')) return { __proto__: null, node: x, at: i };
				}
			}
		} else if (x.$node !== 1) into = false;
		else {
			const display = computed(x, 'display'),
				block = display !== 'none' && display !== 'contents' && !starts_with(display, 'inline');
			if (display === 'none') into = false;
			else {
				if (block) blocks = true;
				if (x.$ns === HTML && stands_alone[x.$local] === true) return before(x);
				if (x.$ns !== HTML || ascii_lower(get_attribute(x, 'contenteditable') ?? '') === 'false') {
					if (!block && x.$ns === HTML) return before(x);
					into = false;
				} else if (x.$first === null && (display === 'list-item' || (block && has_height(x))))
					return { __proto__: null, node: x, at: 0 };
			}
		}
		if (into && x.$first !== null) x = x.$first;
		else {
			while (x !== host && x.$after === null) x = x.$parent;
			x = x === host ? null : x.$after;
		}
	}
	return blocks && !has_height(host) ? null : { __proto__: null, node: host, at: 0 };
}
const has_height = (e) => has_size(e, 'height') || has_size(e, 'min-height');
const has_size = (e, name) => {
	const v = computed(e, name);
	return v !== undefined && v !== 'auto' && v !== '0px';
};
/** An element that can be edited gets the focus. The selection stays if it is in there. */
function select_editable(e) {
	const s = page.selection;
	if (s.$range !== null && s.$field === undefined) {
		// Something that can be edited may stand in a part of it that cannot.
		let x = s.$range.$start.node;
		if (x.$node !== 1) x = parent_element(x);
		while (x !== null && !(is_editable(x) && (parent_element(x) === null || !is_editable(parent_element(x)))))
			x = parent_element(x);
		if (x === e) return;
	}
	const at = first_caret(e);
	if (at === null) {
		if (s.$range !== null) select(s, null);
		return;
	}
	const r = new_range(Range.prototype, at.node);
	r.$start = r.$end = at;
	select(s, r);
}
/** The selection goes to a text field that gets the focus. Only the field is told. */
function select_field(e) {
	const s = page.selection,
		at = { __proto__: null, node: e.$parent, at: place_in_parent(e) },
		told = page.selection_event;
	page.selection_event = true;
	if (s.$field !== e) {
		const r = new_range(Range.prototype, e.$parent);
		r.$start = r.$end = at;
		select(s, r);
		s.$field = e;
		field_moved(e);
	}
	page.selection_event = told;
}
const range_between = (a, b) => {
	const r = new_range(Range.prototype, a.node);
	r.$start = a;
	r.$end = b;
	return r;
};
const check_edge = (node, at) => {
	if (node.$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
	if (at > length_of(node)) dom_error('IndexSizeError', `There is no child at offset ${at}.`);
};
const anchor_of = (s) => {
	const r = shown_range(s);
	return r === null ? null : s.$backwards ? r.$end : r.$start;
};
const focus_of = (s) => {
	const r = shown_range(s);
	return r === null ? null : s.$backwards ? r.$start : r.$end;
};
const Selection = new_interface('Selection', null, null, {
	get anchorNode() {
		return anchor_of(selection_of(this))?.node ?? null;
	},
	get anchorOffset() {
		return anchor_of(selection_of(this))?.at ?? 0;
	},
	get focusNode() {
		return focus_of(selection_of(this))?.node ?? null;
	},
	get focusOffset() {
		return focus_of(selection_of(this))?.at ?? 0;
	},
	get isCollapsed() {
		const r = shown_range(selection_of(this));
		return r === null || (r.$start.node === r.$end.node && r.$start.at === r.$end.at);
	},
	get rangeCount() {
		return shown_range(selection_of(this)) === null ? 0 : 1;
	},
	get type() {
		const s = selection_of(this);
		return shown_range(s) === null
			? 'None'
			: this.isCollapsed && !(s.$field !== undefined && is_text_field(s.$field) && s.$field.$select[0] !== s.$field.$select[1])
				? 'Caret'
				: 'Range';
	},
	get direction() {
		const s = selection_of(this);
		return shown_range(s) === null || this.isCollapsed ? 'none' : s.$backwards ? 'backward' : 'forward';
	},
	getRangeAt(index) {
		const r = shown_range(selection_of(this));
		if (ulong(index) !== 0 || r === null) dom_error('IndexSizeError', `${index} is not a valid index.`);
		this.$own = false;
		return r;
	},
	addRange(range) {
		const s = selection_of(this);
		if (!$isObject(range) || range.$start === undefined) type_failure("parameter 1 is not of type 'Range'.");
		if (composed_root(range.$start.node) !== page.document || shown_range(s) !== null) return;
		select(s, range);
		s.$own = false;
	},
	removeRange(range) {
		const s = selection_of(this);
		if (s.$range !== range_of(range)) dom_error('NotFoundError', "The given range isn't in document.");
		select(s, null);
	},
	removeAllRanges() {
		if ($isObject(this) && this.$lost === true) select(this, null);
		const s = selection_of(this);
		if (s.$range !== null) select(s, null);
	},
	empty() {
		const s = selection_of(this);
		if (s.$range !== null) select(s, null);
	},
	collapse(node, offset = 0) {
		const s = selection_of(this);
		if (node === null || node === undefined) {
			select(s, null);
			return;
		}
		a_node(node);
		offset = ulong(offset);
		check_edge(node, offset);
		if (composed_root(node) !== page.document) return;
		select(s, range_between(edge_at(node, offset), edge_at(node, offset)));
	},
	setPosition(node, offset = 0) {
		selection_of(this).collapse(node, offset);
	},
	collapseToStart() {
		const s = selection_of(this),
			r = shown_range(s);
		if (r === null) dom_error('InvalidStateError', 'There is no selection.');
		select(s, range_between(edge_at(r.$start.node, r.$start.at), edge_at(r.$start.node, r.$start.at)));
	},
	collapseToEnd() {
		const s = selection_of(this),
			r = shown_range(s);
		if (r === null) dom_error('InvalidStateError', 'There is no selection.');
		select(s, range_between(edge_at(r.$end.node, r.$end.at), edge_at(r.$end.node, r.$end.at)));
	},
	extend(node, offset = 0) {
		const s = selection_of(this);
		a_node(node);
		offset = ulong(offset);
		if (composed_root(node) !== page.document) return;
		const anchor = anchor_of(s);
		if (anchor === null) dom_error('InvalidStateError', "This Selection object doesn't have any Ranges.");
		check_edge(node, offset);
		const focus = edge_at(node, offset),
			old = edge_at(anchor.node, anchor.at);
		if (root_of(node) !== root_of(old.node)) select(s, range_between(focus, edge_at(node, offset)));
		else if (compare_edges(old, focus) <= 0) select(s, range_between(old, focus));
		else select(s, range_between(focus, old), true);
	},
	setBaseAndExtent(anchor, anchor_offset, focus, focus_offset) {
		const s = selection_of(this);
		a_node(anchor);
		a_node(focus, 3);
		anchor_offset = ulong(anchor_offset);
		focus_offset = ulong(focus_offset);
		check_edge(anchor, anchor_offset);
		check_edge(focus, focus_offset);
		if (composed_root(anchor) !== page.document || composed_root(focus) !== page.document) return;
		const a = edge_at(anchor, anchor_offset),
			f = edge_at(focus, focus_offset);
		if (root_of(anchor) === root_of(focus) && compare_edges(a, f) > 0) select(s, range_between(f, a), true);
		else select(s, range_between(a, f));
	},
	selectAllChildren(node) {
		const s = selection_of(this);
		if (a_node(node).$node === 10) dom_error('InvalidNodeTypeError', `The node provided is of type '${node.$name}'.`);
		if (composed_root(node) === page.document) select(s, range_between(edge_at(node, 0), edge_at(node, count_children(node))));
	},
	modify() {
		selection_of(this);
		$refuse('layout');
	},
	deleteFromDocument() {
		const r = shown_range(selection_of(this));
		if (r !== null) reacting(() => range_contents(r, 'delete'));
	},
	containsNode(node, partly = false) {
		const r = shown_range(selection_of(this));
		a_node(node);
		if (r === null || root_of(node) !== root_of(r.$start.node)) return false;
		if (node.$parent === null) return false;
		const at = place_in_parent(node),
			a = compare_edges(edge_at(node.$parent, at), r.$start),
			b = compare_edges(edge_at(node.$parent, at + 1), r.$end);
		return partly
			? compare_edges(edge_at(node.$parent, at), r.$end) < 0 && compare_edges(edge_at(node.$parent, at + 1), r.$start) > 0
			: a >= 0 && b <= 0;
	},
	toString() {
		const s = selection_of(this),
			r = shown_range(s);
		if (s.$field !== undefined && r !== null && is_text_field(s.$field))
			return $sub(field_text(s.$field), s.$field.$select[0], s.$field.$select[1]);
		return r === null ? '' : selected_text(r);
	}
});
