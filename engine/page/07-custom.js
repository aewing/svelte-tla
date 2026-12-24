// Custom elements: their names, definitions, and what they are told when something happens to them.

/** The queues of elements that changed, one for each operation of the page that is under way. */
page.reactions = [];
/** What waits for the next microtask, because it happened outside of such an operation. */
page.late_reactions = [];
function reacting(f) {
	const all = page.reactions,
		mine = [];
	$push(all, mine);
	try {
		return f();
	} finally {
		$pop(all);
		run_reactions(mine);
	}
}
function run_reactions(elements) {
	for (let i = 0; i < elements.length; i++) {
		const e = elements[i];
		while (e.$waiting !== undefined) {
			const r = $shift(e.$waiting);
			if (e.$waiting.length === 0) e.$waiting = undefined;
			if (r.upgrade !== undefined) {
				try {
					upgrade(e, r.upgrade);
				} catch (error) {
					report_error(error);
				}
			} else
				try {
					$apply(r.f, e, r.list);
				} catch (error) {
					report_error(error);
				}
			$checkpoint();
		}
	}
}
function enqueue_reaction(e, r) {
	$push((e.$waiting ??= []), r);
	const all = page.reactions;
	if (all.length > 0) {
		$push(all[all.length - 1], e);
		return;
	}
	$push(page.late_reactions, e);
	if (page.late_reactions.length === 1)
		$job(() => {
			const mine = page.late_reactions;
			page.late_reactions = [];
			run_reactions(mine);
		});
}
function react(e, name, list) {
	const f = e.$definition?.callbacks[name];
	if (f !== undefined) enqueue_reaction(e, { __proto__: null, f, list, upgrade: undefined });
}
function try_upgrade(e) {
	if (e.$state !== 'undefined' || e.$document !== page.document) return;
	const d = find_definition(e.$ns, e.$local, e.$is);
	if (d !== null && e.$definition === null) enqueue_reaction(e, { __proto__: null, upgrade: d });
}

const kept_names = set_of(
	'annotation-xml color-profile font-face font-face-src font-face-uri font-face-format font-face-name missing-glyph'
);
const valid_custom_name = (s) => {
	if (s.length === 0 || kept_names[s] === true || $indexOf(s, '-', 0) < 0) return false;
	const first = $charCode(s, 0);
	if (first < 97 || first > 122) return false;
	for (let i = 1; i < s.length; i++) {
		const c = $charCode(s, i);
		if (is_space(c) || c === 0 || c === 47 || c === 62 || (c >= 65 && c <= 90)) return false;
	}
	return true;
};

/** What the page defined: { name, local, make, observed, callbacks, stack }. */
page.definitions = [];
page.promised = { __proto__: null };
page.defining = false;
const find_definition = (ns, local, is) => {
	if (ns !== HTML) return null;
	const all = page.definitions;
	for (let i = 0; i < all.length; i++) if (all[i].name === local && all[i].local === local) return all[i];
	if (is !== null) for (let i = 0; i < all.length; i++) if (all[i].name === is && all[i].local === local) return all[i];
	return null;
};
const definition_by = (F) => {
	const all = page.definitions;
	for (let i = 0; i < all.length; i++) if (all[i].make === F) return all[i];
	return null;
};
/** Marks a place in a stack of elements that are being made: this one is already done. */
const DONE_REACTING = { __proto__: null };

function upgrade(e, d) {
	if (e.$definition !== null || (e.$state !== 'undefined' && e.$state !== 'uncustomized')) return;
	e.$definition = d;
	e.$state = 'failed';
	for (let i = 0; i < e.$attrs.length; i++) {
		const a = e.$attrs[i];
		if (has(d.$observed, a.$local)) react(e, 'attributeChangedCallback', [a.$local, null, a.$value, a.$ns]);
	}
	if (is_connected(e)) react(e, 'connectedCallback', []);
	$push(d.stack, e);
	try {
		if (!d.$shadow_allowed && e.$shadow !== null)
			dom_error(
				'NotSupportedError',
				'The element already has a ShadowRoot though it is disabled by disabledFeatures static field.'
			);
		e.$state = 'precustomized';
		const made = $construct(d.make, d.make, []);
		if (made !== e) type_failure('The custom element constructor returned a different element.');
	} catch (error) {
		e.$definition = null;
		e.$state = 'failed';
		e.$waiting = undefined;
		throw error;
	} finally {
		$pop(d.stack);
	}
	e.$state = 'custom';
	if (d.form_associated) {
		reset_owner(e);
		if (e.$form) react(e, 'formAssociatedCallback', [e.$form]);
		if (is_disabled(e)) {
			e.$was_disabled = true;
			react(e, 'formDisabledCallback', [true]);
		}
	}
}
/** Makes an element. With `sync` its constructor runs now. Without, it is upgraded a little later. */
page.in_constructor = 0;
/** Makes an element for the parser of the page's text. */
function parsed_element(document, ns, prefix, local, is) {
	page.in_constructor++;
	try {
		return create_element(document, ns, prefix, local, is, true);
	} finally {
		page.in_constructor--;
	}
}
function create_element(document, ns, prefix, local, is, sync) {
	const d = document === page.document ? find_definition(ns, local, is) : null;
	if (d !== null && d.name !== d.local) {
		const e = plain_element(document, ns, prefix, local);
		e.$state = 'undefined';
		e.$is = is;
		if (!sync) enqueue_reaction(e, { __proto__: null, upgrade: d });
		else
			try {
				upgrade(e, d);
			} catch (error) {
				report_error(error);
			}
		return e;
	}
	if (d !== null && sync) {
		try {
			const e = $construct(d.make, d.make, []);
			$checkpoint();
			if (!is_element(e) || e.$ns !== HTML || !is_instance(e, HTMLElement))
				type_failure('The result must implement HTMLElement interface');
			if (e.$attrs.length > 0) dom_error('NotSupportedError', 'The result must not have attributes');
			if (e.$first !== null) dom_error('NotSupportedError', 'The result must not have children');
			if (e.$parent !== null) dom_error('NotSupportedError', 'The result must not have a parent');
			if (e.$document !== document) dom_error('NotSupportedError', 'The result must be in the same document');
			if (e.$local !== local) dom_error('NotSupportedError', 'The result must have the same localName');
			e.$prefix = prefix;
			return e;
		} catch (error) {
			report_error(error);
			const e = plain_element(document, HTML, prefix, local, HTMLUnknownElement.prototype);
			e.$state = 'failed';
			return e;
		}
	}
	const e = plain_element(document, ns, prefix, local, d !== null ? HTMLElement.prototype : undefined);
	if (d !== null) {
		e.$state = 'undefined';
		enqueue_reaction(e, { __proto__: null, upgrade: d });
		return e;
	}
	e.$is = is;
	if (ns === HTML && (is !== null || valid_custom_name(local))) e.$state = 'undefined';
	return e;
}
/** What `super()` does in the constructor of a custom element. */
function custom_constructor(target, F) {
	if (target === F) type_failure("Failed to construct 'HTMLElement': Illegal constructor");
	const d = definition_by(target);
	if (d === null) type_failure("Failed to construct 'HTMLElement': Illegal constructor");
	if (F !== (d.name === d.local ? HTMLElement : element_interface(HTML, d.local)))
		type_failure('Illegal constructor: autonomous custom elements must extend HTMLElement');
	let proto = target.prototype;
	if (!$isObject(proto)) proto = F.prototype;
	if (d.stack.length === 0) {
		const e = plain_element(page.document, HTML, null, d.local, proto);
		e.$state = 'custom';
		e.$definition = d;
		if (d.name !== d.local) e.$is = d.name;
		return e;
	}
	const e = d.stack[d.stack.length - 1];
	if (e === DONE_REACTING) type_failure('This instance is already constructed');
	$setProto(e, proto);
	d.stack[d.stack.length - 1] = DONE_REACTING;
	return e;
}

const registry_of = (x) => ($isObject(x) && x.$registry === true ? x : illegal());
const CustomElementRegistry = new_interface('CustomElementRegistry', null, () => $refuse('scoped custom element registries'), {
	define(name, constructor, options = undefined) {
		registry_of(this);
		name = text(name);
		const above = dictionary(options).extends;
		if (!$isConstructor(constructor))
			type_failure(
				$isCallable(constructor) ? 'constructor argument is not a constructor' : "parameter 2 is not of type 'Function'."
			);
		if (!valid_custom_name(name))
			dom_error(
				'SyntaxError',
				`Failed to execute 'define' on 'CustomElementRegistry': "${name}" is not a valid custom element name`
			);
		const all = page.definitions;
		for (let i = 0; i < all.length; i++)
			if (all[i].name === name)
				dom_error(
					'NotSupportedError',
					`Failed to execute 'define' on 'CustomElementRegistry': the name "${name}" has already been used with this registry`
				);
		if (definition_by(constructor) !== null)
			dom_error(
				'NotSupportedError',
				"Failed to execute 'define' on 'CustomElementRegistry': this constructor has already been used with this registry"
			);
		let local = name;
		if (above !== undefined) {
			local = text(above);
			if (valid_custom_name(local)) dom_error('NotSupportedError', `"${local}" is a valid custom element name`);
			if (element_interface(HTML, local) === HTMLUnknownElement)
				dom_error('NotSupportedError', `"${local}" is an HTMLUnknownElement`);
		}
		if (page.defining) dom_error('NotSupportedError', 'this registry is already in the process of defining an element');
		page.defining = true;
		const callbacks = { __proto__: null };
		let observed = [],
			off = [],
			form_associated = false;
		try {
			const proto = constructor.prototype;
			if (!$isObject(proto)) type_failure('constructor prototype is not an object');
			const take = (key) => {
				const f = proto[key];
				if (f !== undefined) {
					if (!$isCallable(f)) type_failure(`The provided value for ${key} is not a function.`);
					callbacks[key] = f;
				}
			};
			for (
				let i3 = 0,
					all3 = [
						'connectedCallback',
						'disconnectedCallback',
						'connectedMoveCallback',
						'adoptedCallback',
						'attributeChangedCallback'
					];
				i3 < all3.length;
				i3++
			) {
				const key = all3[i3];
				take(key);
			}
			if (callbacks.attributeChangedCallback !== undefined) {
				const seen = constructor.observedAttributes;
				if (seen !== undefined) observed = sequence(seen, text);
			}
			const disabled = constructor.disabledFeatures;
			if (disabled !== undefined) off = sequence(disabled, text);
			form_associated = !!constructor.formAssociated;
			if (form_associated)
				for (
					let i4 = 0, all4 = ['formAssociatedCallback', 'formResetCallback', 'formDisabledCallback', 'formStateRestoreCallback'];
					i4 < all4.length;
					i4++
				) {
					const key = all4[i4];
					take(key);
				}
		} finally {
			page.defining = false;
		}
		const d = {
			__proto__: null,
			name,
			local,
			make: constructor,
			callbacks,
			stack: [],
			form_associated,
			internals: !has(off, 'internals')
		};
		d.$observed = observed;
		d.$shadow_allowed = !has(off, 'shadow');
		$push(all, d);
		reacting(() => {
			if (page.document === undefined) return;
			const nodes = all_below(page.document);
			for (let i = 0; i < nodes.length; i++) {
				const e = nodes[i];
				if (e.$node === 1 && e.$ns === HTML && e.$local === local && (name === local || e.$is === name)) try_upgrade(e);
			}
		});
		const p = page.promised[name];
		if (p !== undefined) {
			delete page.promised[name];
			p.resolve(constructor);
		}
	},
	get(name) {
		registry_of(this);
		name = text(name);
		const all = page.definitions;
		for (let i = 0; i < all.length; i++) if (all[i].name === name) return all[i].make;
		return undefined;
	},
	getName(constructor) {
		registry_of(this);
		if (!$isCallable(constructor)) type_failure("parameter 1 is not of type 'Function'.");
		return definition_by(constructor)?.name ?? null;
	},
	whenDefined(name) {
		registry_of(this);
		name = text(name);
		if (!valid_custom_name(name))
			return new_rejected(dom_exception('SyntaxError', `"${name}" is not a valid custom element name`));
		const found = this.get(name);
		if (found !== undefined) return new_resolved(found);
		return (page.promised[name] ??= new_promise()).promise;
	},
	upgrade(root) {
		registry_of(this);
		const nodes = all_below(a_node(root));
		reacting(() => {
			for (let i = 0; i < nodes.length; i++) if (nodes[i].$node === 1) try_upgrade(nodes[i]);
		});
	}
});
/** A promise with the functions that settle it. */
const new_promise = () => {
	const p = { __proto__: null, promise: undefined, resolve: undefined, reject: undefined };
	p.promise = new Promise((yes, no) => {
		p.resolve = yes;
		p.reject = no;
	});
	return p;
};
const new_resolved = (x) => {
	const p = new_promise();
	p.resolve(x);
	return p.promise;
};
const new_rejected = (x) => {
	const p = new_promise();
	p.reject(x);
	return p.promise;
};

const internals_of = (x) => ($isObject(x) && x.$inside !== undefined ? x.$inside : illegal());
const form_internals = (x) => {
	const e = internals_of(x);
	if (!e.$definition?.form_associated)
		dom_error('NotSupportedError', 'The target element is not a form-associated custom element.');
	return e;
};
// Taken now, because a page can put others in their place.
const set_add = $$SetPrototype.add,
	set_delete = $$SetPrototype.delete,
	set_has = $$SetPrototype.has,
	set_clear = $$SetPrototype.clear,
	set_forEach = $$SetPrototype.forEach,
	set_values = $$SetPrototype.values,
	set_entries = $$SetPrototype.entries;
const CustomStateSet = new_interface('CustomStateSet', null, null, {
	get size() {
		return $tableSize(states_of(this));
	},
	add(x) {
		$call(set_add, states_of(this), text(x));
		return this;
	},
	delete(x) {
		return $call(set_delete, states_of(this), text(x));
	},
	has(x) {
		return $call(set_has, states_of(this), text(x));
	},
	clear() {
		$call(set_clear, states_of(this));
	},
	forEach(f, self = undefined) {
		const t = this;
		$call(set_forEach, states_of(t), (x) => {
			$call(f, self, x, x, t);
		});
	}
});
const states_of = (x) => ($isObject(x) && x.$states !== undefined ? x.$states : illegal());
$members(CustomStateSet.prototype, {
	values() {
		return $call(set_values, states_of(this));
	},
	entries() {
		return $call(set_entries, states_of(this));
	}
});
$define(CustomStateSet.prototype, 'keys', CustomStateSet.prototype.values, 7);
$define(CustomStateSet.prototype, $$iterator, CustomStateSet.prototype.values, 5);
const ElementInternals = new_interface('ElementInternals', null, null, {
	get shadowRoot() {
		const s = internals_of(this).$shadow;
		return s !== null && s.$for_internals === true ? s : null;
	},
	get states() {
		const e = internals_of(this);
		if (this.$set === undefined) {
			this.$set = $make(CustomStateSet.prototype, 'Plain');
			this.$set.$states = e.$own_states = $make($$SetPrototype, 'Set');
		}
		return this.$set;
	},
	setFormValue(value, state = value) {
		const e = form_internals(this);
		e.$form_value = is_form_data(value)
			? copy_form_data(value)
			: value === null || value === undefined
				? null
				: is_blob(value)
					? value
					: text(value);
		e.$form_state = state;
	},
	get form() {
		return form_internals(this).$form ?? null;
	},
	setValidity(flags, message = undefined, anchor = undefined) {
		const e = form_internals(this),
			wrong = {};
		flags = dictionary(flags);
		let any = false;
		for (let i = 0; i < validity_names.length; i++)
			if (flags[validity_names[i]]) {
				wrong[validity_names[i]] = true;
				any = true;
			}
		if (anchor !== undefined && !(is_element(anchor) && anchor.$ns === HTML))
			type_failure("Failed to execute 'setValidity' on 'ElementInternals': parameter 3 is not of type 'HTMLElement'.");
		message = message === undefined ? '' : text(message);
		if (any && message === '')
			type_failure('The second argument should not be empty if one or more flags in the first argument are true.');
		if (anchor !== undefined && !contains_through_shadows(e, anchor))
			dom_error('NotFoundError', 'The anchor element should be a shadow-including descendant of the target element.');
		e.$wrong = wrong;
		e.$message = any ? message : '';
	},
	get willValidate() {
		return can_validate(form_internals(this));
	},
	get validity() {
		return validity_for(form_internals(this));
	},
	get validationMessage() {
		return form_internals(this).$message ?? '';
	},
	checkValidity() {
		return check_validity(form_internals(this));
	},
	reportValidity() {
		return report_validity(form_internals(this));
	},
	get labels() {
		return labels_of(form_internals(this));
	}
});
const aria_names =
	'activeDescendant=activedescendant atomic autoComplete brailleLabel brailleRoleDescription busy checked colCount colIndex colIndexText colSpan current description disabled expanded hasPopup hidden invalid keyShortcuts label level live modal multiLine multiSelectable orientation placeholder posInSet pressed readOnly relevant required roleDescription rowCount rowIndex rowIndexText rowSpan selected setSize sort valueMax valueMin valueNow valueText';
const aria_lists = 'controls describedBy details errorMessage flowTo labelledBy owns';
const frozen = (list) => {
	if (list !== null) $freeze(list);
	return list;
};
const upper_first = (s) => ascii_upper($sub(s, 0, 1)) + $sub(s, 1, s.length);
/** Whether an attribute of `e` can mean `x`: it is in the same tree or in one around it. */
const can_refer = (e, x) => {
	for (let n = e; n !== null; n = root_of(n).$host ?? null) if (root_of(x) === root_of(n)) return true;
	return false;
};
for (const proto of [Element.prototype, ElementInternals.prototype]) {
	const inside = proto !== Element.prototype,
		get = (e, name) => (inside ? (internals_of(e).$aria?.[name] ?? null) : get_attribute(element_of(e), name));
	const set = (e, name, x) => {
		if (inside) (internals_of(e).$aria ??= { __proto__: null })[name] = x;
		else reacting(() => (x === null ? remove_attribute(element_of(e), name) : set_attribute(element_of(e), name, x)));
	};
	const add = (idl, name) =>
		add_accessor(
			proto,
			idl,
			function () {
				return get(this, name);
			},
			function (x) {
				set(this, name, text_or_null(x));
			}
		);
	add('role', 'role');
	for (const word of split(aria_names, ' ')) {
		const at = $indexOf(word, '=', 0);
		if (at < 0) add(`aria${upper_first(word)}`, `aria-${ascii_lower(word)}`);
	}
	const by_ids = (e, name) => {
		const ids = words(get_attribute(e, name) ?? ''),
			out = [];
		for (let i = 0; i < ids.length; i++) {
			const x = by_id(root_of(e), ids[i]);
			if (x !== null) $push(out, x);
		}
		return out;
	};
	// An element given as itself is remembered. The attribute is then empty.
	add_accessor(
		proto,
		'ariaActiveDescendantElement',
		function () {
			if (inside) return internals_of(this).$aria?.active ?? null;
			const e = element_of(this),
				x = e.$aria_elements?.['aria-activedescendant'];
			if (x !== undefined) return can_refer(e, x) ? x : null;
			const id = get_attribute(e, 'aria-activedescendant');
			return id === null ? null : by_id(root_of(e), id);
		},
		function (x) {
			if (x !== null && x !== undefined && !is_element(x)) type_failure("Failed to convert value to 'Element'.");
			if (inside) {
				(internals_of(this).$aria ??= { __proto__: null }).active = x ?? null;
				return;
			}
			const e = element_of(this);
			reacting(() => {
				if (x === null || x === undefined) remove_attribute(e, 'aria-activedescendant');
				else {
					set_attribute(e, 'aria-activedescendant', '');
					(e.$aria_elements ??= { __proto__: null })['aria-activedescendant'] = x;
				}
			});
		}
	);
	for (const word of split(aria_lists, ' ')) {
		const name = `aria-${ascii_lower(word)}`;
		add_accessor(
			proto,
			`aria${upper_first(word)}Elements`,
			function () {
				if (inside) return internals_of(this).$aria?.[`${name}s`] ?? null;
				const e = element_of(this),
					given = e.$aria_elements?.[name];
				if (given === undefined && !has_attribute(e, name)) return null;
				const now = [],
					from = given ?? by_ids(e, name);
				for (let i = 0; i < from.length; i++) if (given === undefined || can_refer(e, from[i])) $push(now, from[i]);
				const old = e.$aria_seen?.[name];
				if (old !== undefined && old.length === now.length) {
					let same = true;
					for (let i = 0; i < now.length; i++) if (old[i] !== now[i]) same = false;
					if (same) return old;
				}
				$freeze(now);
				return ((e.$aria_seen ??= { __proto__: null })[name] = now);
			},
			function (x) {
				const list =
					x === null || x === undefined
						? null
						: sequence(x, (y) => (is_element(y) ? y : type_failure("Failed to convert value to 'Element'.")));
				if (inside) {
					(internals_of(this).$aria ??= { __proto__: null })[`${name}s`] = frozen(list);
					return;
				}
				const e = element_of(this);
				reacting(() => {
					if (list === null) remove_attribute(e, name);
					else {
						set_attribute(e, name, '');
						(e.$aria_elements ??= { __proto__: null })[name] = list;
					}
				});
			}
		);
	}
}
