// Forms: which control belongs to which form, what a control holds, whether that is valid, and what a click does.

const listed_controls = set_of('button fieldset input object output select textarea'),
	submittable = set_of('button input object select textarea'),
	labelable = set_of('button input meter output progress select textarea');
const is_custom_control = (e) => e.$definition?.form_associated === true && e.$state === 'custom';
const is_control = (e) => e.$node === 1 && e.$ns === HTML && (listed_controls[e.$local] === true || is_custom_control(e));
const has_owner = (e) => is_control(e) || is_html(e, 'img');
/** The form of a control: the one that its `form` attribute names, or the one around it. The parser can say something else. */
function find_owner(e) {
	const id = get_attribute(e, 'form');
	if (id !== null && !is_html(e, 'img') && is_connected(e)) {
		const f = by_id(root_of(e), id);
		return is_html(f, 'form') ? f : null;
	}
	for (let p = parent_element(e); p !== null; p = parent_element(p)) if (is_html(p, 'form')) return p;
	return null;
}
function form_of(e) {
	if (e === null || e.$node !== 1 || e.$ns !== HTML) return null;
	if (e.$local === 'option') {
		const s = select_of(e);
		return s === null ? null : form_of(s);
	}
	if (!has_owner(e)) return null;
	if (e.$parser_form !== undefined) {
		if ((e.$local === 'img' || get_attribute(e, 'form') === null) && root_of(e.$parser_form) === root_of(e))
			return e.$parser_form;
	}
	return find_owner(e);
}
const retarget_form = (e, seen) => {
	const f = is_html(e, 'form') ? e : form_of(e);
	return f === null ? null : retarget(f, seen);
};
function reset_owner(e) {
	const f = form_of(e),
		old = e.$form ?? null;
	e.$form = f;
	return f !== old;
}
function told_owner(e) {
	if (is_custom_control(e) && reset_owner(e)) react(e, 'formAssociatedCallback', [e.$form]);
}
const each_custom = (root, f) => {
	if (page.has_customs) for (let x = root; x !== null; x = following(x, root)) if (x.$node === 1 && is_custom_control(x)) f(x);
};
/** A radio button that another form owns now joins the group of that form. */
function radio_owner(e) {
	if (form_of(e) !== e.$owner) join_group(e);
}
function owner_names_changed(e, local) {
	if (page.asked_of_forms.length > 0) forget_past_items();
	if (local === 'id' && is_connected(e)) {
		const root = root_of(e);
		for (let x = root; x !== null; x = following(x, root))
			if (is_html(x, 'input') && input_type(x) === 'radio' && has_attribute(x, 'form')) radio_owner(x);
	}
	if (!page.has_customs) return;
	if (local === 'form') told_owner(e);
	else if (is_connected(e)) each_custom(root_of(e), told_owner);
}
/** A control is disabled by itself or by a fieldset around it, unless it is in the first legend of that. */
/** What `:disabled` goes by. The options of a disabled select count, though each of them alone is not disabled. */
function looks_disabled(e) {
	if (is_disabled(e)) return true;
	if (!is_html(e, 'option') && !is_html(e, 'optgroup')) return false;
	const s = select_of(e);
	return s !== null && is_disabled(s);
}
/** Whether an option is disabled by itself or its group. A disabled select still has one chosen. */
function is_option_off(o) {
	if (has_attribute(o, 'disabled')) return true;
	for (let p = parent_element(o); p !== null; p = parent_element(p)) {
		if (is_html(p, 'select') || is_html(p, 'datalist') || is_html(p, 'hr') || is_html(p, 'option')) return false;
		if (is_html(p, 'optgroup')) return has_attribute(p, 'disabled');
	}
	return false;
}
function is_disabled(e) {
	if (e.$ns !== HTML) return false;
	const own = has_attribute(e, 'disabled');
	switch (e.$local) {
		case 'button':
		case 'input':
		case 'select':
		case 'textarea':
		case 'fieldset':
			break;
		case 'optgroup':
			return own;
		case 'option':
			return is_option_off(e);
		default:
			if (!is_custom_control(e)) return false;
	}
	if (own) return true;
	for (let c = e, p = parent_element(e); p !== null; c = p, p = parent_element(p))
		if (
			is_html(p, 'fieldset') &&
			has_attribute(p, 'disabled') &&
			!(is_html(c, 'legend') && direct(p, (x) => is_html(x, 'legend')) === c)
		)
			return true;
	return false;
}
/** What goes in or out can be the form of controls somewhere else, or make them disabled. */
/** Controls that the parser gave to a form which is not around them. They lose it if one of the two goes elsewhere alone. */
page.given_to_forms = [];
page.asked_of_forms = [];
function forms_parted(n) {
	const all = page.given_to_forms;
	if (all.length > 0) {
		let left = 0;
		for (let i = 0; i < all.length; i++) {
			const e = all[i];
			if (contains(n, e) === contains(n, e.$parser_form)) all[left++] = e;
			else e.$parser_form = undefined;
		}
		$setLength(all, left);
	}
	if (page.asked_of_forms.length > 0) forget_past_items();
}
function forms_moved(n, parent, root) {
	if (!page.has_customs || n.$node !== 1) return;
	each_custom(root, told_owner);
	if (is_html(n, 'legend') && is_html(parent, 'fieldset')) disabled_changed(parent);
	else disabled_changed(n);
}
function disabled_changed(e) {
	each_custom(e, (x) => {
		const now = is_disabled(x);
		if ((x.$was_disabled ?? false) !== now) {
			x.$was_disabled = now;
			react(x, 'formDisabledCallback', [now]);
		}
	});
}
function labels_of(e) {
	return kept(e, 'labels', () => new_list(NodeList, label_list, e));
}
const labels_now = (e) => {
	const out = [],
		root = root_of(e);
	for (let x = root; x !== null; x = following(x, root)) if (is_html(x, 'label') && labeled(x) === e) $push(out, x);
	return out;
};
const label_list = {
	__proto__: null,
	kind: 'NodeList',
	length: (t) => labels_now(t.$about).length,
	at: (t, i) => labels_now(t.$about)[i]
};
const can_be_labeled = (e) =>
	e.$ns === HTML &&
	((labelable[e.$local] === true && !(e.$local === 'input' && input_type(e) === 'hidden')) || is_custom_control(e));
function labeled(label) {
	const id = get_attribute(label, 'for');
	if (id !== null) {
		const x = by_id(root_of(label), id);
		return x !== null && can_be_labeled(x) ? x : null;
	}
	for (let x = following(label, label); x !== null; x = following(x, label)) if (x.$node === 1 && can_be_labeled(x)) return x;
	return null;
}
const HTMLLabelElement = html_interface('HTMLLabelElement', 'label', 'htmlFor=for', {
	get control() {
		return labeled(only(this, 'label'));
	},
	get form() {
		const c = labeled(only(this, 'label'));
		return c === null ? null : retarget_form(c, this);
	}
});

// Validity

const validity_names = [
	'valueMissing',
	'typeMismatch',
	'patternMismatch',
	'tooLong',
	'tooShort',
	'rangeUnderflow',
	'rangeOverflow',
	'stepMismatch',
	'badInput',
	'customError'
];
const validity_of = (x) => ($isObject(x) && x.$control !== undefined ? x.$control : illegal());
const ValidityState = new_interface('ValidityState', null, null, {
	get valid() {
		return valid_now(validity_of(this));
	}
});
for (let i = 0; i < validity_names.length; i++) {
	const name = validity_names[i];
	add_accessor(ValidityState.prototype, name, function () {
		return problems_of(validity_of(this))[name] === true;
	});
}
const validity_for = (e) =>
	kept(e, 'validity', () => {
		const v = $make(ValidityState.prototype, 'Plain');
		v.$control = e;
		return v;
	});
const valid_now = (e) => {
	const p = problems_of(e);
	for (const name in p) return false;
	return true;
};
function can_validate(e) {
	if (is_disabled(e)) return false;
	for (let p = parent_element(e); p !== null; p = parent_element(p)) if (is_html(p, 'datalist')) return false;
	switch (e.$local) {
		case 'input': {
			const t = input_type(e);
			return t !== 'hidden' && t !== 'reset' && t !== 'button' && !has_attribute(e, 'readonly');
		}
		case 'button':
			return button_type(e) === 'submit';
		case 'textarea':
			return !has_attribute(e, 'readonly');
		case 'select':
			return true;
		case 'object':
		case 'output':
		case 'fieldset':
			return false;
		default:
			return !has_attribute(e, 'readonly');
	}
}
function problems_of(e) {
	const p = { __proto__: null };
	if (is_custom_control(e)) {
		for (const name in e.$wrong ?? {}) p[name] = true;
		return p;
	}
	if (e.$custom_error) p.customError = true;
	if (e.$local === 'input') input_problems(e, p);
	else if (e.$local === 'textarea') {
		const v = area_value(e);
		if (has_attribute(e, 'required') && v === '' && !is_disabled(e) && !has_attribute(e, 'readonly')) p.valueMissing = true;
		length_problems(e, v, p);
	} else if (e.$local === 'select' && has_attribute(e, 'required')) {
		const all = options_in(e),
			holder = placeholder_of(e);
		let some = false;
		for (let i = 0; i < all.length; i++) if (all[i].$selected && all[i] !== holder) some = true;
		if (!some) p.valueMissing = true;
	}
	return p;
}
/** Only what a person typed can be too long or too short. */
function length_problems(e, v, p) {
	if (e.$typed !== true || v === '') return;
	const max = parse_integer(get_attribute(e, 'maxlength') ?? ''),
		min = parse_integer(get_attribute(e, 'minlength') ?? '');
	if (max !== undefined && max >= 0 && v.length > max) p.tooLong = true;
	if (min !== undefined && min >= 0 && v.length < min) p.tooShort = true;
}
const check_validity = (e) => {
	if (!can_validate(e) || valid_now(e)) return true;
	fire(e, 'invalid', Event, false, true);
	return false;
};
const report_validity = (e) => {
	if (!can_validate(e) || valid_now(e)) return true;
	if (fire(e, 'invalid', Event, false, true) && is_focusable(e)) focus_in_view(e);
	return false;
};
// The words of the pinned Chrome in English. Whatever depends on them depends on the browser.

const month_names = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
function time_in_words(n) {
	const ms = n % 1000,
		s = $math_floor(n / 1000) % 60,
		m = $math_floor(n / 60000) % 60,
		h = $math_floor(n / 3600000);
	let out = `${padded(h % 12 === 0 ? 12 : h % 12, 2)}:${padded(m, 2)}`;
	if (h % 12 !== 0 && h % 12 < 10) out = $sub(out, 1, out.length);
	if (ms > 0) $refuse('a message about a time with parts of a second');
	if (s > 0) out += `:${padded(s, 2)}`;
	return `${out}\u202f${h < 12 ? 'AM' : 'PM'}`;
}
/** A value of an input as a message shows it. */
function shown_value(t, n) {
	if (t === 'number' || t === 'range') return number_text(n);
	if (t === 'time') return time_in_words(((n % DAY_MS) + DAY_MS) % DAY_MS);
	if (t === 'month') {
		const y = $math_floor(n / 12) + 1970;
		return `${month_names[n - (y - 1970) * 12]} ${y}`;
	}
	if (t === 'week') {
		const s = date_value(t, n);
		return `Week ${$sub(s, s.length - 2, s.length)}, ${$toNumber($sub(s, 0, s.length - 4))}`;
	}
	const days = $math_floor(n / DAY_MS),
		c = civil(days),
		day = `${padded(c.m, 2)}/${padded(c.d, 2)}/${padded(c.y, 4)}`;
	return t === 'date' ? day : `${day}, ${time_in_words(n - days * DAY_MS)}`;
}
function missing_message(e) {
	const t = e.$local === 'input' ? input_type(e) : e.$local;
	switch (t) {
		case 'checkbox':
			return 'Please check this box if you want to proceed.';
		case 'radio':
			return 'Please select one of these options.';
		case 'file':
			return has_attribute(e, 'multiple') ? 'Please select one or more files.' : 'Please select a file.';
		case 'select':
			return 'Please select an item in the list.';
		default:
			return 'Please fill out this field.';
	}
}
function address_message(s) {
	if (s === '') return 'Please enter a non-empty email address.';
	const at = $indexOf(s, '@', 0);
	if (at < 0) return `Please include an '@' in the email address. '${s}' is missing an '@'.`;
	const name = $sub(s, 0, at),
		host = $sub(s, at + 1, s.length);
	if (name === '') return `Please enter a part followed by '@'. '${s}' is incomplete.`;
	if (host === '') return `Please enter a part following '@'. '${s}' is incomplete.`;
	const odd = (part, signs) => {
		for (let i = 0; i < part.length; i++) {
			const c = $charCode(part, i);
			if (c > 127) $refuse('a message about letters outside of ASCII in an email address');
			if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || $indexOf(signs, $char(c), 0) >= 0))
				return $char(c);
		}
		return undefined;
	};
	const in_name = odd(name, ".!#$%&'*+/=?^_`{|}~-");
	if (in_name !== undefined) return `A part followed by '@' should not contain the symbol '${in_name}'.`;
	const in_host = odd(host, '.-');
	if (in_host !== undefined) return `A part following '@' should not contain the symbol '${in_host}'.`;
	if ($char($charCode(host, 0)) === '.' || ends_with(host, '.') || $indexOf(host, '..', 0) >= 0)
		return `'.' is used at a wrong position in '${host}'.`;
	return 'Please enter an email address.';
}
function type_message(e, t) {
	if (t === 'url') return 'Please enter a URL.';
	if (t !== 'email') return 'Please enter a valid value.';
	if (!has_attribute(e, 'multiple')) return address_message(e.$value);
	const all = split(e.$value, ',');
	for (let i = 0; i < all.length; i++) if (!valid_email(all[i])) return address_message(all[i]);
	return '';
}
const characters = (n) => `${n} character${n === 1 ? '' : 's'}`;
function step_message(e, t) {
	const step = step_of(e, t),
		{ min, max } = limits_of(e, t),
		below = on_step(to_decimal(value_number(t, e.$value)), to_decimal(step_base(e, t)), step, 'down'),
		low = decimal_number(below),
		high = decimal_number(add_decimals(below, step));
	const first = 'Please enter a valid value.',
		a = shown_value(t, low),
		b = shown_value(t, high);
	if (min !== undefined && low < min) return `${first} The nearest valid value is ${b}.`;
	if ((max !== undefined && high > max) || a === b) return `${first} The nearest valid value is ${a}.`;
	return `${first} The two nearest valid values are ${a} and ${b}.`;
}
function range_message(t, { min, max }, low) {
	const a = min === undefined ? '' : shown_value(t, min),
		b = max === undefined ? '' : shown_value(t, max);
	if (min !== undefined && max !== undefined && max < min) {
		if (t === 'time') return `Value must be between ${a} and ${b}.`;
		if (t !== 'number' && t !== 'range') $refuse('a message about dates whose limits are the wrong way round');
		return `Minimum value (${a}) must be less than the maximum value (${b}).`;
	}
	if (t === 'number' || t === 'range')
		return low ? `Value must be greater than or equal to ${a}.` : `Value must be less than or equal to ${b}.`;
	return low ? `Value must be ${a} or later.` : `Value must be ${b} or earlier.`;
}
function message_of(e) {
	if (e.$custom_error) return e.$custom_error;
	const p = problems_of(e),
		t = e.$local === 'input' ? input_type(e) : e.$local;
	const size = () => (e.$local === 'textarea' ? area_value(e) : e.$value).length;
	if (p.valueMissing) return missing_message(e);
	if (p.typeMismatch) return type_message(e, t);
	if (p.patternMismatch) return 'Please match the requested format.';
	if (p.tooLong)
		return `Please shorten this text to ${characters(parse_integer(get_attribute(e, 'maxlength')))} or less (you are currently using ${characters(size())}).`;
	if (p.tooShort)
		return `Please lengthen this text to ${characters(parse_integer(get_attribute(e, 'minlength')))} or more (you are currently using ${characters(size())}).`;
	if (p.rangeUnderflow || p.rangeOverflow) return range_message(t, limits_of(e, t), p.rangeUnderflow === true);
	if (p.stepMismatch) return step_message(e, t);
	return p.badInput
		? t === 'number'
			? 'Please enter a number.'
			: 'Please enter a valid value. The field is incomplete or has an invalid date.'
		: '';
}
const add_validity = (F, own) =>
	$members(F.prototype, {
		get willValidate() {
			return can_validate(own(this));
		},
		get validity() {
			return validity_for(own(this));
		},
		get validationMessage() {
			const e = own(this);
			return can_validate(e) ? message_of(e) : '';
		},
		checkValidity() {
			return check_validity(own(this));
		},
		reportValidity() {
			return report_validity(own(this));
		},
		setCustomValidity(message) {
			own(this).$custom_error = normal_lines(text(message));
		}
	});
const normal_lines = (s) => {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++)
		if ($charCode(s, i) === 13) {
			out += `${$sub(s, from, i)}\n`;
			if (i + 1 < s.length && $charCode(s, i + 1) === 10) i++;
			from = i + 1;
		}
	return from === 0 ? s : out + $sub(s, from, s.length);
};
const add_owner = (F, own, labels = false) => {
	$members(F.prototype, {
		get form() {
			return retarget_form(own(this), this);
		}
	});
	if (labels)
		$members(F.prototype, {
			get labels() {
				const e = own(this);
				return is_html(e, 'input') && input_type(e) === 'hidden' ? null : labels_of(e);
			}
		});
};

// Inputs

const input_types = set_of(
	'hidden text search tel url email password date month week time datetime-local number range color checkbox radio file submit image reset button'
);
const text_types = set_of('text search tel url password'),
	pick_types = set_of('text search tel url email password'),
	ranged = set_of('date month week time datetime-local number range');
const takes_readonly = set_of('text search tel url email password date month week time datetime-local number'),
	takes_required = set_of('text search tel url email password date month week time datetime-local number checkbox radio file');
const input_type = (e) => {
	const t = ascii_lower(get_attribute(e, 'type') ?? '');
	return input_types[t] === true ? t : 'text';
};
const mode_of = (t) =>
	t === 'hidden' || t === 'submit' || t === 'image' || t === 'reset' || t === 'button'
		? 'default'
		: t === 'checkbox' || t === 'radio'
			? 'on'
			: t === 'file'
				? 'file'
				: 'value';
make_steps.input = (e) => {
	e.$value = '';
	e.$dirty = false;
	e.$checked = false;
	e.$dirty_check = false;
	e.$mixed = false;
	e.$select = [0, 0, 'forward'];
	e.$files = undefined;
};
const without_breaks = (s) => {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c === 10 || c === 13) {
			out += $sub(s, from, i);
			from = i + 1;
		}
	}
	return from === 0 ? s : out + $sub(s, from, s.length);
};
/** Turns a value into one that an input of this type can hold. */
function clean_value(e, t, s) {
	switch (t) {
		case 'text':
		case 'search':
		case 'tel':
		case 'password':
			return without_breaks(s);
		case 'url':
			return strip(without_breaks(s));
		case 'email': {
			if (!has_attribute(e, 'multiple')) return strip(without_breaks(s));
			const all = split(without_breaks(s), ',');
			for (let i = 0; i < all.length; i++) all[i] = strip(all[i]);
			return joined(all, ',');
		}
		case 'number':
			return valid_number(s) ? s : '';
		case 'date':
		case 'month':
		case 'week':
		case 'time':
			return parse_date(t, s) === undefined ? '' : s;
		case 'datetime-local': {
			const n = parse_date(t, s);
			return n === undefined ? '' : date_value(t, n);
		}
		case 'range': {
			const { min, max } = limits_of(e, t);
			let n = valid_number(s) ? parse_float(s) : undefined,
				given = n !== undefined;
			if (n === undefined) n = max < min ? min : min + (max - min) / 2;
			let kept_text = given;
			if (n > max) {
				n = max;
				kept_text = false;
			}
			if (n < min) {
				n = min;
				kept_text = false;
			}
			const step = step_of(e, t),
				base = to_decimal(step_base(e, t)),
				now = to_decimal(n);
			if (step === null) return loose_text(n);
			if (!misses_step(now, base, step)) return kept_text && s.length < 19 ? s : decimal_text(now);
			let to = on_step(now, base, step, 'near');
			if (max >= min && less_decimal(to_decimal(max), to)) to = on_step(to_decimal(max), base, step, 'down');
			if (less_decimal(to, to_decimal(min))) to = on_step(to_decimal(min), base, step, 'up');
			return decimal_text(to);
		}
		case 'color':
			return clean_color(e, s);
		default:
			return s;
	}
}
const $math_floor = Math.floor,
	$math_ceil = Math.ceil,
	$math_abs = Math.abs;
const number_text = (n) => `${n}`;
/** A value of a slider without steps: 15 digits, but a whole number keeps all. */
function loose_text(n) {
	if ($math_floor(n) === n) return decimal_text(to_decimal(n));
	const s = $precision(n, 15);
	return $indexOf(s, 'e+', 0) >= 0 ? s : `${+s}`;
}
const hex_digit = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1);
const hex_digits = '0123456789abcdef';
const hex2 = (n) => $sub(hex_digits, n >> 4, (n >> 4) + 1) + $sub(hex_digits, n & 15, (n & 15) + 1);
function valid_number(s) {
	let i = 0;
	const digits = () => {
		const at = i;
		while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) i++;
		return i > at;
	};
	if (s.length > 0 && $charCode(s, 0) === 45) i++;
	const whole = digits();
	if (i < s.length && $charCode(s, i) === 46) {
		i++;
		if (!digits()) return false;
	} else if (!whole) return false;
	if (i < s.length && ($charCode(s, i) === 101 || $charCode(s, i) === 69)) {
		i++;
		if (i < s.length && ($charCode(s, i) === 45 || $charCode(s, i) === 43)) i++;
		if (!digits()) return false;
	}
	if (i !== s.length) return false;
	const n = $toNumber(s);
	return n !== Infinity && n !== -Infinity;
}

// Dates as inputs write them. Every kind becomes a number: milliseconds since 1970, or months for a month.

const digits_at = (s, at, count) => {
	if (at + count > s.length) return undefined;
	let n = 0;
	for (let i = at; i < at + count; i++) {
		const d = $charCode(s, i) - 48;
		if (d < 0 || d > 9) return undefined;
		n = n * 10 + d;
	}
	return n;
};
const days_from = (y, m, d) => {
	if (m <= 2) {
		y--;
		m += 12;
	}
	const era = $math_floor(y / 400),
		yoe = y - era * 400,
		doy = $math_floor((153 * (m - 3) + 2) / 5) + d - 1,
		doe = yoe * 365 + $math_floor(yoe / 4) - $math_floor(yoe / 100) + doy;
	return era * 146097 + doe - 719468;
};
const civil = (days) => {
	const z = days + 719468,
		era = $math_floor(z / 146097),
		doe = z - era * 146097,
		yoe = $math_floor((doe - $math_floor(doe / 1460) + $math_floor(doe / 36524) - $math_floor(doe / 146096)) / 365),
		doy = doe - (365 * yoe + $math_floor(yoe / 4) - $math_floor(yoe / 100)),
		mp = $math_floor((5 * doy + 2) / 153),
		m = mp < 10 ? mp + 3 : mp - 9;
	return { __proto__: null, y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d: doy - $math_floor((153 * mp + 2) / 5) + 1 };
};
const days_in = (y, m) => days_from(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - days_from(y, m, 1);
/** The Monday of the first week of a year. */
const first_monday = (y) => {
	const d = days_from(y, 1, 4),
		weekday = (((d + 3) % 7) + 7) % 7;
	return d - weekday;
};
const DAY_MS = 86400000;
function parse_year(s) {
	let i = 0;
	while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) i++;
	const y = i < 4 ? undefined : digits_at(s, 0, i);
	return y === undefined || y === 0 || y > 275760 ? undefined : { __proto__: null, y, at: i };
}
function parse_date(t, s) {
	if (t === 'time') return parse_time(s, 0);
	const p = parse_year(s);
	if (p === undefined || $sub(s, p.at, p.at + 1) !== '-') return undefined;
	if (t === 'week') {
		const w = digits_at(s, p.at + 2, 2);
		if (
			$sub(s, p.at + 1, p.at + 2) !== 'W' ||
			w === undefined ||
			s.length !== p.at + 4 ||
			w < 1 ||
			first_monday(p.y) + (w - 1) * 7 >= first_monday(p.y + 1)
		)
			return undefined;
		return (first_monday(p.y) + (w - 1) * 7) * DAY_MS;
	}
	const m = digits_at(s, p.at + 1, 2);
	if (m === undefined || m < 1 || m > 12) return undefined;
	if (t === 'month') return s.length === p.at + 3 ? (p.y - 1970) * 12 + m - 1 : undefined;
	const d = digits_at(s, p.at + 4, 2);
	if ($sub(s, p.at + 3, p.at + 4) !== '-' || d === undefined || d < 1 || d > days_in(p.y, m)) return undefined;
	const day = days_from(p.y, m, d) * DAY_MS;
	if (day > 8.64e15) return undefined;
	if (t === 'date') return s.length === p.at + 6 ? day : undefined;
	const mark = $sub(s, p.at + 6, p.at + 7);
	if (mark !== 'T' && mark !== ' ') return undefined;
	const time = parse_time(s, p.at + 7);
	return time === undefined ? undefined : day + time;
}
function parse_time(s, at) {
	const h = digits_at(s, at, 2),
		m = digits_at(s, at + 3, 2);
	if (h === undefined || m === undefined || h > 23 || m > 59 || $sub(s, at + 2, at + 3) !== ':') return undefined;
	let n = (h * 60 + m) * 60000;
	at += 5;
	if (at === s.length) return n;
	const sec = digits_at(s, at + 1, 2);
	if ($sub(s, at, at + 1) !== ':' || sec === undefined || sec > 59) return undefined;
	n += sec * 1000;
	at += 3;
	if (at === s.length) return n;
	const count = s.length - at - 1,
		part = digits_at(s, at + 1, count);
	if ($sub(s, at, at + 1) !== '.' || count < 1 || count > 3 || part === undefined) return undefined;
	return n + part * (count === 1 ? 100 : count === 2 ? 10 : 1);
}
const padded = (n, size) => {
	let s = `${n}`;
	while (s.length < size) s = `0${s}`;
	return s;
};
function time_text(n) {
	const ms = n % 1000,
		s = $math_floor(n / 1000) % 60,
		m = $math_floor(n / 60000) % 60,
		h = $math_floor(n / 3600000);
	let out = `${padded(h, 2)}:${padded(m, 2)}`;
	if (s > 0 || ms > 0) out += `:${padded(s, 2)}`;
	if (ms > 0) {
		let f = padded(ms, 3);
		while (ends_with(f, '0')) f = $sub(f, 0, f.length - 1);
		out += `.${f}`;
	}
	return out;
}
function date_value(t, n) {
	if (n !== n) return '';
	if (t === 'time') return time_text(((n % DAY_MS) + DAY_MS) % DAY_MS);
	if (t === 'month') {
		const y = $math_floor(n / 12) + 1970;
		return y < 1 || y > 275760 ? '' : `${padded(y, 4)}-${padded(n - (y - 1970) * 12 + 1, 2)}`;
	}
	const days = $math_floor(n / DAY_MS),
		c = civil(days);
	if (c.y < 1 || c.y > 275760) return '';
	if (t === 'week') {
		let y = c.y;
		if (days >= first_monday(y + 1)) y++;
		else if (days < first_monday(y)) y--;
		return `${padded(y, 4)}-W${padded($math_floor((days - first_monday(y)) / 7) + 1, 2)}`;
	}
	const day = `${padded(c.y, 4)}-${padded(c.m, 2)}-${padded(c.d, 2)}`;
	return t === 'date' ? day : `${day}T${time_text(n - days * DAY_MS)}`;
}
const value_number = (t, s) =>
	t === 'number' || t === 'range' ? (valid_number(s) ? parse_float(s) : undefined) : parse_date(t, s);
const number_value = (t, n) => (t === 'number' || t === 'range' ? number_text(n) : date_value(t, n));
const limits_of = (e, t) => {
	const min = value_number(t, get_attribute(e, 'min') ?? ''),
		max = value_number(t, get_attribute(e, 'max') ?? '');
	return { __proto__: null, min: min ?? (t === 'range' ? 0 : undefined), max: max ?? (t === 'range' ? 100 : undefined) };
};
const step_scale = {
	__proto__: null,
	date: DAY_MS,
	month: 1,
	week: 7 * DAY_MS,
	time: 1000,
	'datetime-local': 1000,
	number: 1,
	range: 1
};
function step_of(e, t) {
	const usual = to_decimal((t === 'time' || t === 'datetime-local' ? 60 : 1) * step_scale[t]),
		v = get_attribute(e, 'step');
	if (v === null) return usual;
	if (ascii_lower(v) === 'any') return null;
	let n = valid_number(strip(v)) ? parse_float(v) : undefined;
	if (n === undefined || n <= 0) return usual;
	if (t === 'date' || t === 'month' || t === 'week') n = $max(1, $math_floor(n + 0.5));
	return step_scale[t] === 1 && t !== 'month' ? to_decimal(v) : times_decimal(to_decimal(n), BigInt(step_scale[t]));
}
const step_base = (e, t) =>
	value_number(t, get_attribute(e, 'min') ?? '') ??
	value_number(t, get_attribute(e, 'value') ?? '') ??
	(t === 'week' ? -259200000 : 0);

const input_value = (e) => {
	const t = input_type(e);
	switch (mode_of(t)) {
		case 'value':
			return e.$value;
		case 'default':
			return get_attribute(e, 'value') ?? '';
		case 'on':
			return get_attribute(e, 'value') ?? 'on';
		default: {
			const f = e.$files;
			return f !== undefined && f.$about.length > 0 ? `C:\\fakepath\\${f.$about[0].$file_name}` : '';
		}
	}
};
/** What a control holds changes, and the cursor goes to the end. */
function set_value(e, s) {
	e.$shown = e.$parts = undefined;
	if (e.$value === s) return;
	count_change(e);
	e.$value = s;
	const n = (e.$local === 'textarea' ? normal_lines(s) : s).length;
	e.$select = [n, n, 'forward'];
}
const selects = set_of('text search tel url password');
attribute_steps.input = (e, local, old, value) => {
	const t = input_type(e);
	switch (local) {
		case 'value':
			if (mode_of(t) === 'value' && !e.$dirty) {
				const a = e.$select[0],
					b = e.$select[1];
				set_value(e, clean_value(e, t, value ?? ''));
				const n = e.$value.length;
				e.$select = [$min(a, n), $min(b, n), 'forward'];
			}
			break;
		case 'checked':
			if (!e.$dirty_check && (old === null) !== (value === null)) set_checked(e, value !== null);
			break;
		case 'type': {
			const was = ascii_lower(old ?? ''),
				before = mode_of(input_types[was] === true ? was : 'text'),
				now = mode_of(t);
			if (was === t) break;
			// A value that nobody gave is not taken along.
			if (before === 'value' && !e.$dirty) e.$value = get_attribute(e, 'value') ?? '';
			e.$shown = e.$parts = e.$bad_text = undefined;
			if (page.selection.$field === e && now !== 'value') select(page.selection, null);
			if (before === 'value' && (now === 'default' || now === 'on') && e.$dirty && e.$value !== '')
				set_attribute(e, 'value', e.$value);
			else if (before !== 'value' && now === 'value') {
				e.$value = get_attribute(e, 'value') ?? '';
				e.$dirty = false;
			} else if (before !== 'file' && now === 'file') {
				e.$value = '';
				e.$files = undefined;
			}
			if (now === 'value') {
				const v = clean_value(e, t, e.$value);
				e.$value = v;
				if (selects[t] === true && was !== '' && selects[was] !== true) e.$select = [0, 0, 'forward'];
				else e.$select = [$min(e.$select[0], v.length), $min(e.$select[1], v.length), e.$select[2]];
			}
			if (t === 'radio') join_group(e);
			if (t === 'image') button_picture(e);
			break;
		}
		case 'name':
		case 'form':
			if (t === 'radio' && value !== old) join_group(e);
			break;
		case 'src':
			if (value !== null) button_picture(e);
			break;
		case 'min':
		case 'max':
		case 'step':
			if (t === 'range') e.$value = clean_value(e, t, e.$value);
			break;
		case 'alpha':
		case 'colorspace':
			if (t === 'color') e.$value = clean_value(e, t, e.$dirty ? e.$value : (get_attribute(e, 'value') ?? ''));
			break;
		case 'multiple':
			if (t === 'email') e.$value = clean_value(e, t, e.$value);
	}
};
/** The other radio buttons of the same group. */
function radio_group(e) {
	const out = [],
		name = get_attribute(e, 'name');
	if (!name) return out;
	const form = form_of(e),
		root = root_of(e);
	for (let x = root; x !== null; x = following(x, root))
		if (x !== e && is_html(x, 'input') && input_type(x) === 'radio' && get_attribute(x, 'name') === name && form_of(x) === form)
			$push(out, x);
	return out;
}
function set_checked(e, on) {
	if (e.$checked === on) return;
	e.$checked = on;
	if (on && input_type(e) === 'radio') {
		const all = radio_group(e);
		for (let i = 0; i < all.length; i++) if (all[i].$checked) all[i].$checked = false;
	}
}
/** A checked radio button joins a group, and those that are in it already give way. Outside of a page only a form has one. */
function join_group(e) {
	e.$owner = form_of(e);
	e.$grouped = e.$owner !== null || is_connected(e);
	if (!e.$checked || !e.$grouped) return;
	const all = radio_group(e);
	for (let i = 0; i < all.length; i++) if (all[i].$checked && all[i].$grouped === true) all[i].$checked = false;
}
/** A field from markup has all its attributes by now, and its value goes by them all. */
function starts_clean(e) {
	const t = input_type(e);
	if (mode_of(t) === 'value') e.$value = clean_value(e, t, get_attribute(e, 'value') ?? '');
}
insert_steps.input = (e) => {
	if (input_type(e) === 'radio') join_group(e);
};
after_insert_steps.input = (e) => {
	if (input_type(e) === 'image' && has_box(e)) button_picture(e);
};
remove_steps.input = (e) => {
	if (input_type(e) !== 'radio') return;
	radio_owner(e);
	e.$grouped = e.$owner !== null;
};
copy_steps.input = (from, to) => {
	to.$value = from.$value;
	to.$dirty = from.$dirty;
	to.$typed = from.$typed;
	to.$touched = from.$touched;
	to.$checked = from.$checked;
	to.$dirty_check = from.$dirty_check;
	to.$mixed = from.$mixed;
	to.$shown = from.$shown;
	if (from.$files !== undefined) to.$files = new_file_list(copy(from.$files.$about));
};

function input_problems(e, p) {
	const t = input_type(e),
		v = input_value(e);
	if (
		has_attribute(e, 'required') &&
		takes_required[t] === true &&
		!(takes_readonly[t] === true && has_attribute(e, 'readonly')) &&
		(!is_disabled(e) || t === 'checkbox' || t === 'file')
	) {
		if (t === 'checkbox') {
			if (!e.$checked) p.valueMissing = true;
		} else if (v === '') p.valueMissing = true;
	}
	if (t === 'radio') delete p.valueMissing;
	if (t === 'radio' && !e.$checked && get_attribute(e, 'name')) {
		const all = radio_group(e);
		let asked = has_attribute(e, 'required'),
			some = false;
		for (let i = 0; i < all.length; i++) {
			if (has_attribute(all[i], 'required')) asked = true;
			if (all[i].$checked) some = true;
		}
		if (some) delete p.valueMissing;
		else if (asked) p.valueMissing = true;
	}
	if (e.$bad_text !== undefined) p.badInput = true;
	if (mode_of(t) !== 'value' || v === '') return;
	if (t === 'url' && parse_url(v) === null) p.typeMismatch = true;
	if (t === 'email') {
		const all = has_attribute(e, 'multiple') ? split(v, ',') : [v];
		for (let i = 0; i < all.length; i++) if (!valid_email(all[i])) p.typeMismatch = true;
	}
	if (pick_types[t] === true) {
		length_problems(e, v, p);
		const pattern = get_attribute(e, 'pattern');
		if (pattern !== null) {
			let r;
			try {
				new RegExp(pattern, 'v');
				r = new RegExp(`^(?:${pattern})$`, 'v');
			} catch {
				r = undefined;
			}
			if (r !== undefined) {
				const all = t === 'email' && has_attribute(e, 'multiple') ? split(v, ',') : [v];
				for (let i = 0; i < all.length; i++) if (!r_test(r, all[i])) p.patternMismatch = true;
			}
		}
	}
	if (ranged[t] !== true) return;
	const n = value_number(t, v),
		{ min, max } = limits_of(e, t);
	if (n === undefined) return;
	if (t === 'time' && min !== undefined && max !== undefined && max < min) {
		if (n > max && n < min) p.rangeUnderflow = p.rangeOverflow = true;
	} else {
		if (min !== undefined && n < min) p.rangeUnderflow = true;
		if (max !== undefined && n > max) p.rangeOverflow = true;
	}
	const step = step_of(e, t);
	if (step !== null && misses_step(to_decimal(n), to_decimal(step_base(e, t)), step)) p.stepMismatch = true;
}
const r_test_of = RegExp.prototype.test,
	r_test = (r, s) => $call(r_test_of, r, s);
function valid_email(s) {
	const at = $indexOf(s, '@', 0);
	if (at <= 0) return false;
	for (let i = 0; i < at; i++) {
		const c = $charCode(s, i);
		if (!is_ascii_letter(c) && !(c >= 48 && c <= 57) && $indexOf(".!#$%&'*+/=?^_`{|}~-", $char(c), 0) < 0) return false;
	}
	const parts = split($sub(s, at + 1, s.length), '.');
	for (let i = 0; i < parts.length; i++) {
		const q = parts[i];
		if (q === '' || q.length > 63 || starts_with(q, '-') || ends_with(q, '-')) return false;
		for (let j = 0; j < q.length; j++) {
			const c = $charCode(q, j);
			if (!is_ascii_letter(c) && !(c >= 48 && c <= 57) && c !== 45) return false;
		}
	}
	return true;
}

const an_input = (x) => only(x, 'input'),
	an_area = (x) => only(x, 'textarea'),
	a_picker = (x) => (is_html(x, 'input') || is_html(x, 'textarea') ? x : illegal());
const picks = (e) => e.$local === 'textarea' || (pick_types[input_type(e)] === true && input_type(e) !== 'email');
/** What a textarea sends. With `wrap=hard` its lines end where they are broken on the screen. That is known without a layout only
 *  for plain letters that are all as wide, in a field that is as wide as `cols` says. */
function wrapped_value(e) {
	const s = area_value(e),
		cols = positive(e, 'cols', 20) || 20;
	if (ascii_lower(get_attribute(e, 'wrap') ?? '') !== 'hard') return s;
	const lines = split(s, '\n');
	let some = false;
	for (let i = 0; i < lines.length; i++) if (lines[i].length > cols || !is_ascii(lines[i])) some = true;
	if (!some || !is_connected(e) || !has_box(e)) return s;
	const space = computed(e, 'white-space') ?? 'pre-wrap';
	if (space === 'pre' || space === 'nowrap') return s;
	for (let i = 0; i < area_sizes.length; i++) if (cascaded(e, area_sizes[i], undefined) !== undefined) $refuse('layout');
	if (space !== 'pre-wrap' || !is_narrow(e)) $refuse('layout');
	const fill = (cols) => {
		let out = '';
		for (let i = 0; i < lines.length; i++) out += (i > 0 ? '\n' : '') + broken_line(lines[i], cols);
		return out;
	};
	const tight = fill(cols),
		flow = computed(e, 'overflow-y') ?? 'auto';
	if (flow === 'hidden') return tight;
	// Where no bar is needed to scroll, its place holds one more letter of the usual size.
	const loose = fill(cols + 1);
	if (loose === tight) return tight;
	if (flow !== 'auto' || cascaded(e, 'font-size', undefined) !== undefined || cascaded(e, 'height', undefined) !== undefined)
		$refuse('layout');
	return split(loose, '\n').length <= (positive(e, 'rows', 2) || 2) ? loose : tight;
}
const area_sizes = [
	'width',
	'inline-size',
	'min-width',
	'max-width',
	'min-inline-size',
	'max-inline-size',
	'letter-spacing',
	'word-spacing',
	'word-break',
	'line-break',
	'overflow-wrap',
	'text-transform',
	'text-indent',
	'writing-mode',
	'tab-size'
];
const is_ascii = (s) => {
	for (let i = 0; i < s.length; i++) if ($charCode(s, i) < 32 || $charCode(s, i) > 126) return false;
	return true;
};
/** A line with breaks after its spaces, or in a word that is too long. */
function broken_line(s, cols) {
	if (s.length <= cols) return s;
	if (!is_ascii(s)) $refuse('layout');
	let out = '',
		start = 0,
		room = cols,
		i = 0;
	while (i < s.length) {
		let to = i;
		while (to < s.length && $charCode(s, to) !== 32) {
			const c = $charCode(s, to);
			// These can be followed by a break of their own.
			if (c === 45 || c === 63 || c === 91 || c === 93 || c === 123 || c === 125 || c === 40 || c === 41) $refuse('layout');
			to++;
		}
		if (to - i > room && room < cols) {
			out += `${$sub(s, start, i)}\n`;
			start = i;
			room = cols;
		}
		while (to - i > room) {
			out += `${$sub(s, start, i + room)}\n`;
			start = i += room;
			room = cols;
		}
		room -= to - i;
		i = to;
		while (i < s.length && $charCode(s, i) === 32) {
			i++;
			room--;
		}
	}
	return out + $sub(s, start, s.length);
}
const text_of_control = (e) => (e.$local === 'textarea' ? area_value(e) : e.$value);
const no_selection = (e) => {
	if (!picks(e)) invalid_state(`The input element's type ('${input_type(e)}') does not support selection.`);
};
function set_selection(e, start, end, direction, quiet = false) {
	const n = field_text(e).length,
		old = e.$select;
	end = $min(end, n);
	start = $min(start, end);
	if (direction !== 'backward') direction = 'forward';
	e.$select = [start, end, direction];
	if (old[0] !== start || old[1] !== end || old[2] !== direction) {
		if (!$unseen(SELECTION)) start_timer(() => fire(e, 'select', Event, true), 0, [], false);
		if (!quiet) field_moved(e);
	}
}
const selection_members = () => ({
	select() {
		const e = a_picker(this);
		if (!is_text_field(e)) return;
		set_selection(e, 0, Infinity, 'none');
		if (is_focusable(e) && page.focused !== e) move_focus(e);
	},
	get selectionStart() {
		const e = a_picker(this);
		return picks(e) ? e.$select[0] : null;
	},
	set selectionStart(x) {
		const e = a_picker(this);
		no_selection(e);
		const start = ulong(x);
		set_selection(e, start, $max(e.$select[1], start), e.$select[2]);
	},
	get selectionEnd() {
		const e = a_picker(this);
		return picks(e) ? e.$select[1] : null;
	},
	set selectionEnd(x) {
		const e = a_picker(this);
		no_selection(e);
		set_selection(e, e.$select[0], ulong(x), e.$select[2]);
	},
	get selectionDirection() {
		const e = a_picker(this);
		return picks(e) ? e.$select[2] : null;
	},
	set selectionDirection(x) {
		const e = a_picker(this);
		no_selection(e);
		set_selection(e, e.$select[0], e.$select[1], text(x));
	},
	setSelectionRange(start, end, direction = undefined) {
		const e = a_picker(this);
		start = ulong(start);
		end = ulong(end);
		no_selection(e);
		set_selection(e, start, end, direction === undefined ? 'none' : text(direction));
	},
	setRangeText(replacement, start = undefined, end = undefined, mode = 'preserve') {
		const e = a_picker(this),
			count = $count(arguments);
		replacement = text(replacement);
		if (count === 2) type_failure("Failed to execute 'setRangeText': 1 or 3 arguments expected.");
		mode = text(mode);
		if (mode !== 'select' && mode !== 'start' && mode !== 'end' && mode !== 'preserve')
			type_failure(`The provided value '${mode}' is not a valid enum value of type SelectionMode.`);
		no_selection(e);
		const v = text_of_control(e),
			n = v.length;
		let x6 = [e.$select[0], e.$select[1], e.$select[2]],
			from = x6[0],
			to = x6[1],
			way = x6[2];
		start = count === 1 ? from : ulong(start);
		end = count === 1 ? to : ulong(end);
		if (start > end)
			dom_error('IndexSizeError', `The provided start value (${start}) is larger than the provided end value (${end}).`);
		start = $min(start, n);
		end = $min(end, n);
		e.$dirty = true;
		if (e.$local === 'textarea') {
			if (e.$raw === undefined) e.$raw = own_text(e);
			e.$raw = $sub(v, 0, start) + replacement + $sub(v, end, n);
		} else e.$value = clean_value(e, input_type(e), $sub(v, 0, start) + replacement + $sub(v, end, n));
		const stop = start + replacement.length;
		if (mode === 'select') {
			from = start;
			to = stop;
		} else if (mode === 'start') from = to = start;
		else if (mode === 'end') from = to = stop;
		else {
			const delta = replacement.length - (end - start);
			if (from > end) from += delta;
			else if (from > start) from = start;
			if (to > end) to += delta;
			else if (to > start) to = stop;
		}
		set_selection(e, from, to, way);
	}
});
function step_input(e, count, down) {
	const t = input_type(e);
	if (ranged[t] !== true) invalid_state('This form element is not steppable.');
	const step = step_of(e, t);
	if (step === null) invalid_state('This form element does not have an allowed value step.');
	let { min, max } = limits_of(e, t);
	if (min !== undefined && max !== undefined && min > max) return;
	if (t === 'time') {
		min ??= 0;
		max ??= DAY_MS - 1;
	}
	const base = to_decimal(step_base(e, t)),
		least = min === undefined ? undefined : to_decimal(min),
		most = max === undefined ? undefined : on_step(to_decimal(max), base, step, 'down');
	if (least !== undefined && most !== undefined && less_decimal(most, least)) return;
	const had = value_number(t, e.$value),
		before = to_decimal(had ?? 0);
	if (down) count = -count;
	let n = before,
		left = count;
	if (count !== 0 && steps_in(add_decimals(n, minus(base)), step)?.rest > 0n) {
		n = on_step(n, base, step, count < 0 ? 'down' : 'up');
		left += count < 0 ? 1 : -1;
	}
	n = add_decimals(n, times_decimal(step, BigInt(left)));
	if (least !== undefined && less_decimal(n, least)) n = on_step(least, base, step, 'up');
	if (most !== undefined && less_decimal(most, n)) n = most;
	if (had !== undefined && (count < 0 ? less_decimal(before, n) : less_decimal(n, before))) return;
	if (!misses_step(before, base, step)) n = on_step(n, base, step, 'near');
	const s = t === 'number' || t === 'range' ? decimal_text(n) : date_value(t, decimal_number(n));
	if (s === '') return;
	e.$dirty = true;
	set_value(e, clean_value(e, t, s));
}
const HTMLInputElement = html_interface(
	'HTMLInputElement',
	'input',
	'accept alpha:b alt defaultChecked:b=checked colorSpace:xcolorspace dirName disabled:b formEnctype:xformenctype formMethod:xformmethod formNoValidate:b formTarget max maxLength:m min minLength:m multiple:b name pattern placeholder readOnly:b required:b src:u step switch:b defaultValue=value align useMap hspace:n0 vspace:n0',
	{
		get autocomplete() {
			return filled_by(an_input(this));
		},
		set autocomplete(x) {
			put_attribute(an_input(this), 'autocomplete', text(x));
		},
		get checked() {
			return an_input(this).$checked;
		},
		set checked(x) {
			const e = an_input(this);
			e.$dirty_check = true;
			set_checked(e, !!x);
		},
		get files() {
			const e = an_input(this);
			return input_type(e) === 'file' ? (e.$files ??= new_file_list([])) : null;
		},
		set files(x) {
			const e = an_input(this);
			if (x !== null && x !== undefined && !is_file_list(x)) type_failure("Failed to convert value to 'FileList'.");
			if (input_type(e) === 'file' && x) e.$files = x;
		},
		get formAction() {
			const e = an_input(this);
			return get_attribute(e, 'formaction') ? url_in(e, 'formaction') : e.$document.$url;
		},
		set formAction(x) {
			put_attribute(an_input(this), 'formaction', well_formed(x));
		},
		get indeterminate() {
			return an_input(this).$mixed;
		},
		set indeterminate(x) {
			an_input(this).$mixed = !!x;
		},
		get list() {
			const e = an_input(this),
				id = get_attribute(e, 'list'),
				t = input_type(e);
			if (id === null || t === 'hidden' || t === 'password' || mode_of(t) !== 'value') return null;
			const x = by_id(root_of(e), id);
			return is_html(x, 'datalist') ? x : null;
		},
		get size() {
			return positive(an_input(this), 'size', 20) || 20;
		},
		set size(x) {
			x = ulong(x);
			if (x === 0) dom_error('IndexSizeError', 'The value provided is 0, which is an invalid size.');
			put_attribute(an_input(this), 'size', `${x > 2147483647 ? 20 : x}`);
		},
		get type() {
			return input_type(an_input(this));
		},
		set type(x) {
			put_attribute(an_input(this), 'type', text(x));
		},
		get value() {
			return input_value(an_input(this));
		},
		set value(x) {
			const e = an_input(this),
				t = input_type(e),
				s = text_or_empty(x);
			switch (mode_of(t)) {
				case 'value':
					e.$dirty = true;
					e.$typed = undefined;
					e.$bad_text = undefined;
					set_value(e, clean_value(e, t, s));
					break;
				case 'default':
				case 'on':
					put_attribute(e, 'value', s);
					break;
				default:
					if (s === '') empty_files(e);
					else
						invalid_state(
							"Failed to set the 'value' property on 'HTMLInputElement': This input element accepts a filename, which may only be programmatically set to the empty string."
						);
			}
		},
		get valueAsDate() {
			const e = an_input(this),
				t = input_type(e);
			if (t !== 'date' && t !== 'month' && t !== 'week' && t !== 'time') return null;
			const n = parse_date(t, e.$value);
			return n === undefined
				? null
				: new Date(t === 'month' ? days_from($math_floor(n / 12) + 1970, (((n % 12) + 12) % 12) + 1, 1) * DAY_MS : n);
		},
		set valueAsDate(x) {
			const e = an_input(this),
				t = input_type(e);
			if (x !== null && x !== undefined && !$is(x, 'Date')) type_failure('The provided value is not a Date.');
			if (t !== 'date' && t !== 'month' && t !== 'week' && t !== 'time')
				invalid_state('This input element does not support Date values.');
			const n = x === null || x === undefined ? NaN : $call(Date.prototype.getTime, x),
				c = n === n && t === 'month' ? civil($math_floor(n / DAY_MS)) : null;
			e.$dirty = true;
			set_value(e, n !== n ? '' : date_value(t, c === null ? n : (c.y - 1970) * 12 + c.m - 1));
		},
		get valueAsNumber() {
			const e = an_input(this),
				t = input_type(e);
			return ranged[t] === true ? (value_number(t, e.$value) ?? NaN) : NaN;
		},
		set valueAsNumber(x) {
			const e = an_input(this),
				t = input_type(e),
				n = unrestricted(x);
			if (n === Infinity || n === -Infinity) type_failure('The value provided is infinite.');
			if (ranged[t] !== true) invalid_state('This input element does not support Number values.');
			e.$dirty = true;
			set_value(e, clean_value(e, t, n !== n ? '' : number_value(t, n)));
		},
		stepUp(count = 1) {
			step_input(an_input(this), long(count), false);
		},
		stepDown(count = 1) {
			step_input(an_input(this), long(count), true);
		},
		showPicker() {
			const e = an_input(this);
			if (is_disabled(e) || (takes_readonly[input_type(e)] === true && has_attribute(e, 'readonly')))
				invalid_state('The element is not mutable.');
			if (!page.person_acts) dom_error('NotAllowedError', 'HTMLInputElement::showPicker() requires a user gesture.');
			use_up_act();
		}
	}
);
for (const side of ['width', 'height'])
	add_accessor(
		HTMLInputElement.prototype,
		side,
		function () {
			const e = an_input(this);
			return input_type(e) === 'image' ? picture_size(e, side) : 0;
		},
		function (x) {
			x = ulong(x);
			put_attribute(an_input(this), side, `${x > 2147483647 ? 0 : x}`);
		}
	);
$members(HTMLInputElement.prototype, selection_members());
add_validity(HTMLInputElement, an_input);
add_owner(HTMLInputElement, an_input, true);
/** What a browser may fill in. The second kind can come with a word for which telephone or address it is. */
const fill_fields = set_of(
		'name honorific-prefix given-name additional-name family-name honorific-suffix nickname username new-password current-password one-time-code organization-title organization street-address address-line1 address-line2 address-line3 address-level4 address-level3 address-level2 address-level1 country country-name postal-code cc-name cc-given-name cc-additional-name cc-family-name cc-number cc-exp cc-exp-month cc-exp-year cc-csc cc-type transaction-currency transaction-amount language bday bday-day bday-month bday-year sex url photo'
	),
	contact_fields = set_of(
		'tel tel-country-code tel-national tel-area-code tel-local tel-local-prefix tel-local-suffix tel-extension email impp'
	),
	contact_kinds = set_of('home work mobile fax pager');
function filled_by(e) {
	const all = words(ascii_lower(get_attribute(e, 'autocomplete') ?? '')),
		hidden = is_html(e, 'input') && input_type(e) === 'hidden';
	let i = all.length - 1;
	if (i < 0) return '';
	if (all[i] === 'on' || all[i] === 'off') return i === 0 && !hidden ? all[0] : '';
	let out = '';
	const take = () => {
		out = out === '' ? all[i] : `${all[i]} ${out}`;
		i--;
	};
	if (all[i] === 'webauthn') {
		take();
		if (i < 0) return out;
	}
	const contact = contact_fields[all[i]] === true;
	if (!contact && fill_fields[all[i]] !== true) return '';
	take();
	if (contact && i >= 0 && contact_kinds[all[i]] === true) take();
	if (i >= 0 && (all[i] === 'shipping' || all[i] === 'billing')) take();
	if (i >= 0 && starts_with(all[i], 'section-')) take();
	return i >= 0 ? '' : out;
}

// Text areas

make_steps.textarea = (e) => {
	e.$raw = undefined;
	e.$dirty = false;
	e.$select = [0, 0, 'forward'];
};
const area_value = (e) => normal_lines(e.$dirty && e.$raw !== undefined ? e.$raw : own_text(e));
children_steps.textarea = (e) => {
	if (!e.$dirty) {
		const n = area_value(e).length;
		if (e.$select[0] > n || e.$select[1] > n) e.$select = [$min(e.$select[0], n), $min(e.$select[1], n), 'forward'];
	}
};
copy_steps.textarea = (from, to) => {
	to.$raw = from.$raw;
	to.$dirty = from.$dirty;
	to.$typed = from.$typed;
	to.$touched = from.$touched;
};
const HTMLTextAreaElement = html_interface(
	'HTMLTextAreaElement',
	'textarea',
	'dirName disabled:b maxLength:m minLength:m name placeholder readOnly:b required:b wrap',
	{
		get autocomplete() {
			return filled_by(an_area(this));
		},
		set autocomplete(x) {
			put_attribute(an_area(this), 'autocomplete', text(x));
		},
		get cols() {
			return positive(an_area(this), 'cols', 20) || 20;
		},
		set cols(x) {
			x = ulong(x);
			put_attribute(an_area(this), 'cols', `${x === 0 || x > 2147483647 ? 20 : x}`);
		},
		get rows() {
			return positive(an_area(this), 'rows', 2) || 2;
		},
		set rows(x) {
			x = ulong(x);
			put_attribute(an_area(this), 'rows', `${x === 0 || x > 2147483647 ? 2 : x}`);
		},
		get type() {
			an_area(this);
			return 'textarea';
		},
		get defaultValue() {
			return own_text(an_area(this));
		},
		set defaultValue(x) {
			an_area(this).textContent = x;
		},
		get value() {
			return area_value(an_area(this));
		},
		set value(x) {
			const e = an_area(this),
				old = area_value(e);
			e.$raw = text_or_empty(x);
			e.$dirty = true;
			e.$typed = undefined;
			const now = area_value(e);
			if (now !== old) e.$select = [now.length, now.length, 'forward'];
		},
		get textLength() {
			return area_value(an_area(this)).length;
		}
	}
);
$members(HTMLTextAreaElement.prototype, selection_members());
add_validity(HTMLTextAreaElement, an_area);
add_owner(HTMLTextAreaElement, an_area, true);

// Selects and options

const a_select = (x) => only(x, 'select'),
	an_option = (x) => only(x, 'option');
make_steps.option = (e) => {
	e.$selected = false;
	e.$dirty = false;
};
make_steps.select = (e) => {
	e.$dirty = false;
	e.$size = 0;
	e.$shows = null;
	e.$stale = false;
};
/** The select that an option or a group is for, or null. Anything may be around an option, but no second select. */
function select_of(option) {
	for (let p = parent_element(option), group = is_html(option, 'optgroup'); p !== null; p = parent_element(p)) {
		if (is_html(p, 'select')) return p;
		if (is_html(p, 'datalist') || is_html(p, 'hr') || is_html(p, 'option')) return null;
		if (is_html(p, 'optgroup')) {
			if (group) return null;
			group = true;
		}
	}
	return null;
}
function options_in(select) {
	const out = [];
	for (let x = following(select, select); x !== null; x = following(x, select))
		if (is_html(x, 'option') && select_of(x) === select) $push(out, x);
	return out;
}
const is_list_box = (s) => has_attribute(s, 'multiple') || positive(s, 'size', 0) > 1;
const placeholder_of = (s) => {
	if (is_list_box(s)) return null;
	const o = options_in(s)[0];
	if (o === undefined || option_value(o) !== '') return null;
	for (let p = o.$parent; p !== s; p = p.$parent) if (is_html(p, 'optgroup')) return null;
	return o;
};
/** A select that shows one option always has one, if there is any that can be chosen. Says whether it now has another one. */
function settle_select(s) {
	if (has_attribute(s, 'multiple')) return false;
	const all = options_in(s);
	let last = null;
	for (let i = 0; i < all.length; i++)
		if (all[i].$selected) {
			if (last !== null) last.$selected = false;
			last = all[i];
		}
	if (last === null && positive(s, 'size', 0) <= 1)
		for (let i = 0; i < all.length && last === null; i++) if (!is_option_off(all[i])) last = all[i];
	if (last !== null) last.$selected = true;
	if (last === s.$shows) return false;
	s.$shows = last;
	return true;
}
/** The same after a change that shows only later in the elements for the chosen option. */
function settle_later(s) {
	if (settle_select(s)) show_later(s);
}
const settle_now = (s) => {
	if (settle_select(s)) update_selected_content(s);
};
function show_later(s) {
	if (s.$stale === true || page.old?.plain_select === true) return;
	s.$stale = true;
	$job(() => {
		if (s.$stale === true) reacting(() => update_selected_content(s));
	});
}
insert_steps.option = (e, connected, parent) => {
	const s = select_of(e);
	if (s === null || nearest_select(parent) !== s) return;
	let top = e;
	while (top.$parent !== parent) top = top.$parent;
	if (e.$selected) pick_only(s, e, top);
	settle_later(s);
};
move_steps.option = (e, from, itself, after, moved) => {
	const old = nearest_select(from),
		s = select_of(e);
	if (old !== null) settle_later(old);
	if (s === null || contains(moved, s)) return;
	if (e.$selected) pick_only(s, e, moved);
	settle_later(s);
};
remove_steps.option = (e, connected, parent) => {
	const s = nearest_select(parent);
	if (s === null) return;
	if (page.selects_wait !== undefined) $push(page.selects_wait, s);
	else settle_later(s);
};
/** Selects that lose all of their options at once choose none in between. */
removals_done = (all) => {
	for (let i = 0; i < all.length; i++) settle_later(all[i]);
};
const nearest_select = (p) => {
	for (; p !== null; p = p.$parent) if (is_html(p, 'select')) return p;
	return null;
};
attribute_steps.option = (e, local, old, value) => {
	if (local === 'selected' && !e.$dirty && (old === null) !== (value === null)) {
		const before = e.$selected;
		e.$selected = value !== null;
		const s = select_of(e);
		if (s !== null && before !== e.$selected) {
			if (e.$selected) pick_only(s, e);
			settle_now(s);
		}
	}
	if (local === 'disabled') {
		const s = select_of(e);
		if (s !== null) settle_now(s);
	}
};
attribute_steps.select = (e, local, old, value) => {
	if (local === 'size' && positive(e, 'size', 0) !== e.$size) {
		e.$size = positive(e, 'size', 0);
		if (is_list_open(e)) close_list(e, false);
		settle_now(e);
	}
	if (local !== 'multiple' || (old === null) === (value === null)) return;
	if (is_list_open(e)) close_list(e, false);
	// Of several that were chosen, the first stays.
	if (value === null) {
		const at = chosen_index(e),
			all = options_in(e);
		for (let i = at + 1; i < all.length; i++) all[i].$selected = false;
	}
	settle_select(e);
	update_selected_content(e);
};
/** Chooses this one alone. Those that come in together with it, after it and in `top`, have their turn later. */
const pick_only = (s, o, top = null) => {
	if (has_attribute(s, 'multiple')) return;
	const all = options_in(s);
	let after = false;
	for (let i = 0; i < all.length; i++) {
		if (all[i] === o) after = true;
		else if (!after || top === null || !contains(top, all[i])) all[i].$selected = false;
	}
};
const option_text = (o) => {
	let out = '';
	for (let x = following(o, o); x !== null; x = following(x, o)) {
		if (is_text(x)) {
			let hidden = false;
			for (let p = x.$parent; p !== o; p = p.$parent)
				if (p.$local === 'script' && (p.$ns === HTML || p.$ns === SVG)) hidden = true;
			if (!hidden) out += x.$data;
		}
	}
	return joined(words(out), ' ');
};
const option_value = (o) => get_attribute(o, 'value') ?? option_text(o);
const chosen_index = (s) => {
	const all = options_in(s);
	for (let i = 0; i < all.length; i++) if (all[i].$selected) return i;
	return -1;
};
function choose(s, o) {
	const all = options_in(s);
	for (let i = 0; i < all.length; i++) {
		all[i].$selected = all[i] === o;
	}
	if (o !== undefined) o.$dirty = true;
	s.$dirty = true;
	s.$shows = o ?? null;
	reacting(() => update_selected_content(s));
}
/** Shows the chosen option again in the elements that are there for it. */
function update_selected_content(s) {
	s.$stale = false;
	if (has_attribute(s, 'multiple') || page.old?.plain_select === true) return;
	const all = [];
	for (let x = following(s, s); x !== null; x = following(x, s))
		if (is_html(x, 'selectedcontent') && shown_by(x) === s) $push(all, x);
	if (all.length === 0) return;
	const at = chosen_index(s),
		o = at < 0 ? null : options_in(s)[at];
	for (let i = 0; i < all.length; i++) copy_chosen(all[i], o);
}
/** The select whose chosen option is shown in this element. There is none if it is in an option, in another such element or in
 * a select within a select. */
function shown_by(x) {
	let s = null;
	for (let p = x.$parent; p !== null; p = p.$parent) {
		if (is_html(p, 'option') || is_html(p, 'selectedcontent')) return null;
		if (is_html(p, 'select')) {
			if (s !== null) return null;
			s = p;
		}
	}
	return s;
}
function copy_chosen(x, o) {
	const f = new_fragment(x.$document);
	if (o !== null) for (let c = o.$first; c !== null; c = c.$after) insert(clone_node(c, x.$document, true), f, null);
	replace_all(f.$first === null ? null : f, x);
}
insert_steps.selectedcontent = (e, connected) => {
	const s = shown_by(e);
	if (s !== null && connected) show_later(s);
};
after_insert_steps.selectedcontent = after_insert_steps.option = (e) => {
	const s = nearest_select(e.$parent);
	if (s !== null && s.$stale === true) update_selected_content(s);
};
move_steps.selectedcontent = (e, from, itself, after, moved) => {
	const s = shown_by(e);
	if (s !== null && !contains(moved, s)) show_later(s);
};
const HTMLSelectedContentElement = html_interface('HTMLSelectedContentElement', 'selectedcontent', '');
const options_ops = {
	__proto__: element_list,
	kind: 'HTMLOptionsCollection',
	set_item(t, i, value) {
		set_option(t.$about.root, i, value);
	}
};
function set_option(s, i, value) {
	const all = options_in(s);
	if (value === null || value === undefined) {
		if (i < all.length) reacting(() => remove(all[i]));
		return;
	}
	if (!is_html(value, 'option'))
		type_failure(
			`Failed to set an indexed property [${i}] on 'HTMLSelectElement': parameter 2 is not of type 'HTMLOptionElement'.`
		);
	reacting(() => {
		if (i > all.length) grow_options(s, i);
		if (i < all.length) replace(value, all[i], all[i].$parent);
		else insert_checked(value, s, null);
	});
}
const grow_options = (s, n) => {
	const f = new_fragment(s.$document);
	for (let i = options_in(s).length; i < n; i++) insert(create_element(s.$document, HTML, null, 'option', null, false), f, null);
	insert_checked(f, s, null);
};
function resize_options(s, n) {
	const all = options_in(s);
	if (n > all.length) {
		if (n > 100000) return;
		reacting(() => grow_options(s, n));
	} else
		reacting(() => {
			for (let i = all.length - 1; i >= n; i--) remove(all[i]);
		});
}
function add_option(s, x, before) {
	if (!is_html(x, 'option') && !is_html(x, 'optgroup'))
		type_failure("The provided value is not of type '(HTMLOptGroupElement or HTMLOptionElement)'.");
	if (contains(x, s)) wrong_place('The new child element contains the parent.');
	let next = null;
	if (is_element(before)) {
		if (!contains(s, before) || before === s)
			dom_error('NotFoundError', 'The node before which the new node is to be inserted is not a descendant of this node.');
		next = before;
	} else if (before !== null && before !== undefined) next = options_in(s)[long(before)] ?? null;
	if (next === x) return;
	reacting(() => insert_checked(x, next === null ? s : next.$parent, next));
}
const options_ref = (x) => ($isObject(x) && x.$ops === options_ops ? x : illegal());
const HTMLOptionsCollection = new_interface('HTMLOptionsCollection', HTMLCollection, null, {
	get length() {
		return options_ops.length(options_ref(this));
	},
	set length(x) {
		resize_options(options_ref(this).$about.root, ulong(x));
	},
	add(x, before = null) {
		add_option(options_ref(this).$about.root, x, before);
	},
	remove(index = undefined) {
		const s = options_ref(this).$about.root,
			o = options_in(s)[long(index)];
		if (o !== undefined) reacting(() => remove(o));
	},
	get selectedIndex() {
		return chosen_index(options_ref(this).$about.root);
	},
	set selectedIndex(x) {
		const s = options_ref(this).$about.root;
		choose(s, options_in(s)[long(x)]);
	}
});
const old_length = $getOwn(HTMLCollection.prototype, 'length').get;
$members(HTMLCollection.prototype, {
	get length() {
		const x = this;
		return $isObject(x) && x.$ops !== undefined && x.$ops.length !== undefined && x.$ops.at === element_list.at
			? x.$ops.length(x)
			: $call(old_length, x);
	},
	item(index) {
		const x = this;
		return $isObject(x) && x.$ops?.at === element_list.at ? item_of(x, index) : illegal();
	},
	namedItem(name) {
		const x = this;
		return $isObject(x) && x.$ops?.at === element_list.at ? named_element(x, text(name)) : illegal();
	}
});
const HTMLSelectElement = html_interface('HTMLSelectElement', 'select', 'disabled:b multiple:b name required:b size:n0', {
	get autocomplete() {
		return filled_by(a_select(this));
	},
	set autocomplete(x) {
		put_attribute(a_select(this), 'autocomplete', text(x));
	},
	get type() {
		return has_attribute(a_select(this), 'multiple') ? 'select-multiple' : 'select-one';
	},
	get options() {
		const s = a_select(this);
		return kept(s, 'options', () =>
			new_list(HTMLOptionsCollection, options_ops, { __proto__: null, root: s, list: () => options_in(s) })
		);
	},
	get length() {
		return options_in(a_select(this)).length;
	},
	set length(x) {
		resize_options(a_select(this), ulong(x));
	},
	item(index) {
		return options_in(a_select(this))[ulong(index)] ?? null;
	},
	namedItem(name) {
		return a_select(this).options.namedItem(name);
	},
	add(x, before = null) {
		add_option(a_select(this), x, before);
	},
	remove(index = undefined) {
		const s = a_select(this);
		if ($count(arguments) === 0) {
			if (s.$parent !== null) reacting(() => remove(s));
			return;
		}
		const o = options_in(s)[long(index)];
		if (o !== undefined) reacting(() => remove(o));
	},
	get selectedOptions() {
		const s = a_select(this);
		return kept(s, 'chosen', () =>
			listed(s, () => {
				const all = options_in(s),
					out = [];
				for (let i = 0; i < all.length; i++) if (all[i].$selected) $push(out, all[i]);
				return out;
			})
		);
	},
	get selectedIndex() {
		return chosen_index(a_select(this));
	},
	set selectedIndex(x) {
		const s = a_select(this);
		choose(s, options_in(s)[long(x)]);
	},
	get value() {
		const s = a_select(this),
			i = chosen_index(s);
		return i < 0 ? '' : option_value(options_in(s)[i]);
	},
	set value(x) {
		const s = a_select(this),
			all = options_in(s);
		x = text(x);
		let found;
		for (let i = 0; i < all.length && found === undefined; i++) if (option_value(all[i]) === x) found = all[i];
		choose(s, found);
	},
	showPicker() {
		const s = a_select(this);
		if (is_disabled(s)) invalid_state('The element is not mutable.');
		if (!page.person_acts) dom_error('NotAllowedError', 'HTMLSelectElement::showPicker() requires a user gesture.');
		if (!is_shown(s)) dom_error('NotSupportedError', 'HTMLSelectElement::showPicker() requires the select is rendered.');
		use_up_act();
		if (!pops_up(s) || !is_all_drawn(s)) s.$picker = true;
		else if (!is_list_open(s)) open_list(s);
	}
});
add_validity(HTMLSelectElement, a_select);
add_owner(HTMLSelectElement, a_select, true);
/** A select has its options as numbered properties of its own. */
const select_items = {
	__proto__: null,
	kind: 'select',
	length: (t) => options_in(t.$self).length,
	at: (t, i) => options_in(t.$self)[i],
	set_item: (t, i, x) => set_option(t.$self, i, x)
};
item_steps.select = select_items;
const HTMLOptGroupElement = html_interface('HTMLOptGroupElement', 'optgroup', 'disabled:b label');
attribute_steps.optgroup = (e, local) => {
	if (local === 'disabled') {
		const s = nearest_select(e.$parent);
		if (s !== null) settle_now(s);
	}
};
const HTMLOptionElement = html_interface('HTMLOptionElement', 'option', 'disabled:b defaultSelected:b=selected', {
	get form() {
		const s = select_of(an_option(this));
		return s === null ? null : retarget_form(s, this);
	},
	get label() {
		return get_attribute(an_option(this), 'label') ?? option_text(this);
	},
	set label(x) {
		put_attribute(an_option(this), 'label', text(x));
	},
	get selected() {
		return an_option(this).$selected;
	},
	set selected(x) {
		const o = an_option(this),
			s = select_of(o),
			before = o.$selected;
		o.$selected = !!x;
		o.$dirty = true;
		if (s !== null && before !== o.$selected) {
			if (x) pick_only(s, o);
			settle_select(s);
			reacting(() => update_selected_content(s));
		}
	},
	get value() {
		return option_value(an_option(this));
	},
	set value(x) {
		put_attribute(an_option(this), 'value', text(x));
	},
	get text() {
		return option_text(an_option(this));
	},
	set text(x) {
		an_option(this).textContent = x;
	},
	get index() {
		const o = an_option(this),
			s = select_of(o);
		return s === null ? 0 : place_of(options_in(s), o);
	}
});
/** A second constructor for an element, such as `Option`. */
function named_constructor(name, F, length, make) {
	const f = function (...list) {
		if (new.target === undefined)
			type_failure(
				`Failed to construct '${name}': Please use the 'new' operator, this DOM object constructor cannot be called as a function.`
			);
		return $apply(make, new.target, list);
	};
	$name(f, name);
	$define(f, 'length', length, 4);
	$define(f, 'prototype', F.prototype, 0);
	return f;
}
const Option = named_constructor('Option', HTMLOptionElement, 0, function (label = '', value, chosen = false, selected = false) {
	const o = plain_element(page.document, HTML, null, 'option', proto_for(this, HTMLOptionElement));
	label = text(label);
	if (label !== '') insert(new_text(page.document, label), o, null);
	if (value !== undefined) set_attribute(o, 'value', text(value));
	if (chosen) set_attribute(o, 'selected', '');
	o.$selected = !!selected;
	return o;
});

// Buttons, outputs and the rest

const button_type = (e) => {
	const v = ascii_lower(get_attribute(e, 'type') ?? '');
	return v === 'reset' || v === 'button' || v === 'submit'
		? v
		: has_attribute(e, 'command') || has_attribute(e, 'commandfor') || is_html(e.$parent, 'select')
			? 'button'
			: 'submit';
};
const a_button = (x) => only(x, 'button');
const known_commands = set_of('toggle-popover show-popover hide-popover close request-close show-modal');
const HTMLButtonElement = html_interface(
	'HTMLButtonElement',
	'button',
	'commandForElement:e=commandfor disabled:b formEnctype:xformenctype formMethod:xformmethod formNoValidate:b formTarget name value',
	{
		get command() {
			const v = get_attribute(a_button(this), 'command');
			if (v === null) return '';
			if (starts_with(v, '--')) return v;
			const low = ascii_lower(v);
			return known_commands[low] === true ? low : '';
		},
		set command(x) {
			put_attribute(a_button(this), 'command', text(x));
		},
		get formAction() {
			const e = a_button(this);
			return get_attribute(e, 'formaction') ? url_in(e, 'formaction') : e.$document.$url;
		},
		set formAction(x) {
			put_attribute(a_button(this), 'formaction', well_formed(x));
		},
		get type() {
			return button_type(a_button(this));
		},
		set type(x) {
			put_attribute(a_button(this), 'type', text(x));
		}
	}
);
add_validity(HTMLButtonElement, a_button);
add_owner(HTMLButtonElement, a_button, true);
for (const F of [HTMLButtonElement, HTMLInputElement])
	reflect(F, 'popoverTargetElement:e=popovertarget popoverTargetAction:xpopoveraction');
const an_output = (x) => only(x, 'output');
make_steps.output = (e) => {
	e.$default = undefined;
};
const HTMLOutputElement = html_interface('HTMLOutputElement', 'output', 'htmlFor:t=for name', {
	get type() {
		an_output(this);
		return 'output';
	},
	get defaultValue() {
		const e = an_output(this);
		return e.$default ?? text_in(e);
	},
	set defaultValue(x) {
		const e = an_output(this);
		x = text(x);
		if (e.$default === undefined) e.textContent = x;
		else e.$default = x;
	},
	get value() {
		return text_in(an_output(this));
	},
	set value(x) {
		const e = an_output(this);
		e.$default = e.$default ?? text_in(e);
		e.textContent = text(x);
	}
});
add_validity(HTMLOutputElement, an_output);
add_owner(HTMLOutputElement, an_output, true);
const number_in = (e, name) => parse_float(get_attribute(e, name) ?? '');
const a_progress = (x) => only(x, 'progress'),
	progress_max = (e) => {
		const n = number_in(e, 'max');
		return n === undefined || n <= 0 ? 1 : n;
	},
	progress_value = (e) => {
		const n = number_in(e, 'value');
		return n === undefined || n < 0 ? 0 : $min(n, progress_max(e));
	};
const HTMLProgressElement = html_interface('HTMLProgressElement', 'progress', '', {
	get value() {
		return progress_value(a_progress(this));
	},
	set value(x) {
		put_attribute(a_progress(this), 'value', `${double(x)}`);
	},
	get max() {
		return progress_max(a_progress(this));
	},
	set max(x) {
		x = double(x);
		if (x > 0) put_attribute(a_progress(this), 'max', `${x}`);
	},
	get position() {
		const e = a_progress(this);
		return has_attribute(e, 'value') ? progress_value(e) / progress_max(e) : -1;
	},
	get labels() {
		return labels_of(a_progress(this));
	}
});
const a_meter = (x) => only(x, 'meter');
const meter = (e) => {
	const min = number_in(e, 'min') ?? 0,
		max = $max(number_in(e, 'max') ?? 1, min),
		fit = (n, a, b) => $min($max(n, a), b),
		low = fit(number_in(e, 'low') ?? min, min, max),
		high = fit(number_in(e, 'high') ?? max, low, max);
	return {
		__proto__: null,
		min,
		max,
		value: fit(number_in(e, 'value') ?? 0, min, max),
		low,
		high,
		optimum: fit(number_in(e, 'optimum') ?? (min + max) / 2, min, max)
	};
};
const HTMLMeterElement = html_interface('HTMLMeterElement', 'meter', '', {
	get labels() {
		return labels_of(a_meter(this));
	}
});
for (const name of ['value', 'min', 'max', 'low', 'high', 'optimum'])
	add_accessor(
		HTMLMeterElement.prototype,
		name,
		function () {
			return meter(a_meter(this))[name];
		},
		function (x) {
			put_attribute(a_meter(this), name, `${double(x)}`);
		}
	);
const a_fieldset = (x) => only(x, 'fieldset');
const HTMLFieldSetElement = html_interface('HTMLFieldSetElement', 'fieldset', 'disabled:b name', {
	get type() {
		a_fieldset(this);
		return 'fieldset';
	},
	get elements() {
		const e = a_fieldset(this);
		return kept(e, 'controls', () => collection(e, (x) => is_control(x) && !(is_html(x, 'input') && input_type(x) === 'image')));
	}
});
add_validity(HTMLFieldSetElement, a_fieldset);
add_owner(HTMLFieldSetElement, a_fieldset);
const an_object = (x) => only(x, 'object');
const HTMLObjectElement = html_interface(
	'HTMLObjectElement',
	'object',
	'data:u type name width height align archive code declare:b hspace:n0 standby vspace:n0 codeBase:u codeType useMap border',
	{
		get contentDocument() {
			return framed(an_object(this));
		},
		get contentWindow() {
			return framed(an_object(this));
		},
		getSVGDocument() {
			return framed(an_object(this));
		}
	}
);
add_validity(HTMLObjectElement, an_object);
add_owner(HTMLObjectElement, an_object);

// The form itself

const a_form = (x) => only(x, 'form');
const controls_of = (form) => {
	const out = [],
		root = root_of(form);
	for (let x = root; x !== null; x = following(x, root))
		if (x.$node === 1 && is_control(x) && form_of(x) === form && !(is_html(x, 'input') && input_type(x) === 'image'))
			$push(out, x);
	return out;
};
const all_controls = (form) => {
	const out = [],
		root = root_of(form);
	for (let x = root; x !== null; x = following(x, root)) if (x.$node === 1 && is_control(x) && form_of(x) === form) $push(out, x);
	return out;
};
const named_controls = (list, name) => {
	const out = [];
	for (let i = 0; i < list.length; i++)
		if (get_attribute(list[i], 'id') === name || get_attribute(list[i], 'name') === name) $push(out, list[i]);
	return out;
};
const several = (form, name, find) => {
	const now = find();
	return now.length === 1
		? now[0]
		: ((form.$lists ??= { __proto__: null })[name] ??= new_list(RadioNodeList, radio_ops, { __proto__: null, form, find }));
};
const radio_ops = { __proto__: null, kind: 'NodeList', length: (t) => t.$about.find().length, at: (t, i) => t.$about.find()[i] };
const RadioNodeList = new_interface('RadioNodeList', NodeList, null, {
	get value() {
		const all = list_for(this, 'NodeList').$about.find();
		for (let i = 0; i < all.length; i++)
			if (is_html(all[i], 'input') && input_type(all[i]) === 'radio' && all[i].$checked)
				return get_attribute(all[i], 'value') ?? 'on';
		return '';
	},
	set value(x) {
		const all = list_for(this, 'NodeList').$about.find();
		x = text(x);
		for (let i = 0; i < all.length; i++)
			if (is_html(all[i], 'input') && input_type(all[i]) === 'radio' && (get_attribute(all[i], 'value') ?? 'on') === x) {
				all[i].checked = true;
				return;
			}
	}
});
const control_ops = {
	__proto__: element_list,
	kind: 'HTMLCollection',
	named(t, name) {
		const root = t.$about.root;
		return several(root, name, () => named_controls(controls_of(root), name));
	},
	has_name: (t, name) => name !== '' && named_controls(controls_of(t.$about.root), name).length > 0
};
const HTMLFormControlsCollection = new_interface('HTMLFormControlsCollection', HTMLCollection, null, {
	namedItem(name) {
		const t = this;
		if (!$isObject(t) || t.$ops !== control_ops) illegal();
		name = text(name);
		return control_ops.has_name(t, name) ? control_ops.named(t, name) : null;
	}
});
/** A form goes on giving a control by a name that it was once asked for with, until the control goes to another form. */
const past_item = (form, name) => {
	const all = page.asked_of_forms;
	for (let i = 0; i < all.length; i++) if (all[i].form === form && all[i].name === name) return all[i];
	return null;
};
function forget_past_items() {
	const all = page.asked_of_forms;
	let left = 0;
	for (let i = 0; i < all.length; i++) if (form_of(all[i].item) === all[i].form) all[left++] = all[i];
	$setLength(all, left);
}
/** Names by which a form gives its controls. */
const form_items = {
	__proto__: null,
	kind: 'form',
	shows_names: false,
	override: true,
	own_first: true,
	length: (t) => controls_of(t.$self).length,
	at: (t, i) => controls_of(t.$self)[i],
	find(t, name) {
		const c = named_controls(controls_of(t.$self), name);
		if (c.length > 0) return c;
		const out = [],
			root = root_of(t.$self);
		for (let x = root; x !== null; x = following(x, root))
			if (is_html(x, 'img') && form_of(x) === t.$self && (get_attribute(x, 'id') === name || get_attribute(x, 'name') === name))
				$push(out, x);
		return out;
	},
	named(t, name) {
		const past = past_item(t.$self, name),
			all = form_items.find(t, name);
		if (all.length === 0) return past.item;
		if (all.length === 1) {
			if (past === null) $push(page.asked_of_forms, { __proto__: null, form: t.$self, name, item: all[0] });
			else past.item = all[0];
		}
		return several(t.$self, name, () => form_items.find(t, name));
	},
	has_name: (t, name) => name !== '' && (form_items.find(t, name).length > 0 || past_item(t.$self, name) !== null)
};
item_steps.form = form_items;
const HTMLFormElement = html_interface(
	'HTMLFormElement',
	'form',
	'acceptCharset=accept-charset autocomplete:xonoff enctype:xenctype encoding:xenctype=enctype method:xmethod name noValidate:b target rel relList:t=rel',
	{
		get action() {
			const e = a_form(this);
			return get_attribute(e, 'action') ? url_in(e, 'action') : e.$document.$url;
		},
		set action(x) {
			put_attribute(a_form(this), 'action', well_formed(x));
		},
		get elements() {
			const e = a_form(this);
			return kept(e, 'controls', () =>
				new_list(HTMLFormControlsCollection, control_ops, { __proto__: null, root: e, list: () => controls_of(e) })
			);
		},
		get length() {
			return controls_of(a_form(this)).length;
		},
		submit() {
			send_form(a_form(this), null, true);
		},
		requestSubmit(submitter = null) {
			const f = a_form(this);
			if (submitter !== null) {
				if (!is_element(submitter)) type_failure("parameter 1 is not of type 'HTMLElement'.");
				if (!is_submitter(submitter)) type_failure('The specified element is not a submit button.');
				if (form_of(submitter) !== f) dom_error('NotFoundError', 'The specified element is not owned by this form element.');
			}
			send_form(f, submitter, false);
		},
		reset() {
			const f = a_form(this);
			reacting(() => reset_form(f));
		},
		checkValidity() {
			return check_form(a_form(this), false);
		},
		reportValidity() {
			return check_form(a_form(this), true);
		}
	}
);
$define(HTMLFormElement.prototype, $$iterator, $$ArrayValues, 5);
const is_submitter = (e) =>
	(is_html(e, 'input') && (input_type(e) === 'submit' || input_type(e) === 'image')) ||
	(is_html(e, 'button') && button_type(e) === 'submit');
function check_form(f, report) {
	const all = all_controls(f),
		wrong = [];
	for (let i = 0; i < all.length; i++)
		if ((submittable[all[i].$local] === true || is_custom_control(all[i])) && can_validate(all[i]) && !valid_now(all[i]))
			$push(wrong, all[i]);
	let first = null;
	for (let i = 0; i < wrong.length; i++) if (fire(wrong[i], 'invalid', Event, false, true)) first ??= wrong[i];
	if (report && first !== null && is_focusable(first)) focus_in_view(first);
	return wrong.length === 0;
}
function reset_form(f) {
	if (f.$resetting === true) return;
	f.$resetting = true;
	try {
		if (!fire(f, 'reset', Event, true, true)) return;
	} finally {
		f.$resetting = undefined;
	}
	const all = all_controls(f);
	for (let i = 0; i < all.length; i++) {
		const e = all[i];
		e.$touched = undefined;
		switch (e.$local) {
			case 'input':
				e.$dirty = e.$dirty_check = false;
				e.$typed = undefined;
				e.$bad_text = undefined;
				empty_files(e);
				e.$mixed = e.$mixed && input_type(e) !== 'checkbox';
				if (mode_of(input_type(e)) === 'value') set_value(e, clean_value(e, input_type(e), get_attribute(e, 'value') ?? ''));
				set_checked(e, has_attribute(e, 'checked'));
				break;
			case 'textarea':
				e.$dirty = false;
				e.$raw = undefined;
				e.$typed = undefined;
				break;
			case 'select': {
				const o = options_in(e);
				e.$dirty = false;
				for (let j = 0; j < o.length; j++) {
					o[j].$selected = has_attribute(o[j], 'selected');
					o[j].$dirty = false;
				}
				settle_select(e);
				update_selected_content(e);
				break;
			}
			case 'output':
				if (e.$default !== undefined) {
					const v = e.$default;
					e.$default = undefined;
					replace_all(v === '' ? null : new_text(e.$document, v), e);
				}
				break;
			default:
				if (is_custom_control(e)) react(e, 'formResetCallback', []);
		}
	}
}
function send_form(f, submitter, by_program) {
	if (!by_program && is_connected(f) && f.$sending !== true) {
		const all = all_controls(f);
		for (let i = 0; i < all.length; i++) all[i].$touched = true;
	}
	if (!is_connected(f) || f.$document !== page.document || f.$sending === true) return;
	if (!by_program) {
		if (f.$firing === true) return;
		f.$firing = true;
		try {
			if (
				!has_attribute(f, 'novalidate') &&
				!(submitter !== null && has_attribute(submitter, 'formnovalidate')) &&
				!check_form(f, true)
			)
				return;
			if (
				!fire(
					f,
					'submit',
					SubmitEvent,
					true,
					true,
					{ submitter: submitter === f ? null : submitter },
					submitter !== f && submitter !== null
				)
			)
				return;
		} finally {
			f.$firing = undefined;
		}
		if (!is_connected(f)) return;
	}
	const data = form_entries(f, submitter);
	if (data === null || !is_connected(f)) return;
	const method =
		submitter !== null && has_attribute(submitter, 'formmethod')
			? enum_value(submitter, 'formmethod', enumerated.formmethod)
			: enum_value(f, 'method', enumerated.method);
	if (method === 'dialog') {
		for (let p = parent_element(f); p !== null; p = parent_element(p))
			if (is_html(p, 'dialog')) {
				if (has_attribute(p, 'open'))
					close_dialog(
						p,
						submitter === null
							? undefined
							: is_html(submitter, 'input') && input_type(submitter) === 'image'
								? '0,0'
								: (get_attribute(submitter, 'value') ?? undefined)
					);
				return;
			}
		return;
	}
	const action =
		submitter !== null && get_attribute(submitter, 'formaction')
			? url_in(submitter, 'formaction')
			: get_attribute(f, 'action')
				? url_in(f, 'action')
				: f.$document.$url;
	leave_page(action, (submitter !== null ? get_attribute(submitter, 'formtarget') : null) ?? get_attribute(f, 'target') ?? '');
}
const enum_value = (e, name, k) => {
	const v = get_attribute(e, name);
	if (v === null) return k.missing;
	const low = ascii_lower(v);
	return k.words[low] === true ? low : k.invalid;
};

/** What a form would send: a list of [name, value]. Null if the list is being made already. */
function form_entries(f, submitter) {
	if (f.$listing === true) return null;
	f.$listing = true;
	try {
		const out = [],
			all = all_controls(f),
			add = (name, value) => $push(out, [$wellFormed(name), typeof value === 'string' ? $wellFormed(value) : value]);
		for (let i = 0; i < all.length; i++) {
			const e = all[i];
			let below_datalist = false;
			for (let p = parent_element(e); p !== null; p = parent_element(p)) if (is_html(p, 'datalist')) below_datalist = true;
			if (below_datalist || is_disabled(e) || e.$local === 'fieldset' || e.$local === 'output' || e.$local === 'object') continue;
			const name = get_attribute(e, 'name') ?? '',
				t = e.$local === 'input' ? input_type(e) : '';
			if ((e.$local === 'button' || t === 'submit' || t === 'reset' || t === 'button' || t === 'image') && e !== submitter)
				continue;
			if ((t === 'checkbox' || t === 'radio') && !e.$checked) continue;
			if (t === 'image') {
				const p = name === '' ? '' : `${name}.`;
				add(`${p}x`, '0');
				add(`${p}y`, '0');
				continue;
			}
			if (is_custom_control(e)) {
				const v = e.$form_value;
				if (is_form_data(v)) {
					for (let j = 0; j < v.$entries.length; j++) add(v.$entries[j][0], v.$entries[j][1]);
				} else if (name !== '' && v !== null && v !== undefined) add(name, v);
				continue;
			}
			if (name === '') continue;
			if (e.$local === 'select') {
				const o = options_in(e);
				for (let j = 0; j < o.length; j++) if (o[j].$selected && !is_disabled(o[j])) add(name, option_value(o[j]));
			} else if (t === 'file') {
				const files = e.$files?.$about ?? [];
				if (files.length === 0) add(name, new_file('', 'application/octet-stream', []));
				for (let j = 0; j < files.length; j++) add(name, files[j]);
			} else if (t === 'hidden' && ascii_lower(name) === '_charset_') add(name, 'UTF-8');
			else
				add(
					name,
					e.$local === 'textarea' ? wrapped_value(e) : e.$local === 'button' ? (get_attribute(e, 'value') ?? '') : input_value(e)
				);
			const dir = get_attribute(e, 'dirname');
			if (dir && (e.$local === 'textarea' || pick_types[t] === true || t === 'hidden')) add(dir, direction_of(e));
		}
		const data = new_form_data(out);
		fire(f, 'formdata', FormDataEvent, true, false, { formData: data });
		return data.$entries;
	} finally {
		f.$listing = undefined;
	}
}
const directed_types = set_of('hidden text search tel url email password submit reset button');
const value_for_direction = (x) => {
	const t = input_type(x);
	return directed_types[t] !== true ? '' : mode_of(t) === 'value' ? x.$value : (get_attribute(x, 'value') ?? '');
};
function direction_of(e) {
	for (let x = e; x !== null; x = x.$parent?.$host ?? parent_element(x)) {
		const v = x.$ns === HTML ? ascii_lower(get_attribute(x, 'dir') ?? '') : '';
		if (v === 'ltr' || v === 'rtl') return v;
		if (v === 'auto' || is_html(x, 'bdi'))
			return is_html(x, 'input')
				? text_direction(value_for_direction(x))
				: is_html(x, 'textarea')
					? text_direction(area_value(x))
					: (direction_of_text(x) ?? 'ltr');
		if (x === e && is_html(x, 'input') && input_type(x) === 'tel') return 'ltr';
	}
	return 'ltr';
}
/** Whether an element says nothing about the direction of what is around it. */
const has_its_direction = (c) =>
	c.$ns === HTML &&
	(is_html(c, 'bdi') ||
		is_html(c, 'script') ||
		is_html(c, 'style') ||
		is_html(c, 'textarea') ||
		is_html(c, 'input') ||
		own_direction[ascii_lower(get_attribute(c, 'dir') ?? '')] === true);
const direction_in = (c) =>
	is_text(c)
		? (text_direction(c.$data, null) ?? undefined)
		: c.$node === 1 && !has_its_direction(c)
			? direction_below(c)
			: undefined;
/** The direction of the first strong letter in an element, or undefined. */
function direction_of_text(e) {
	if (!is_html(e, 'slot') || e.$assigned.length === 0) return direction_below(e);
	for (let i = 0; i < e.$assigned.length; i++) {
		const d = direction_in(e.$assigned[i]);
		if (d !== undefined) return d;
	}
	return undefined;
}
function direction_below(e) {
	for (let c = e.$first; c !== null; c = c.$after) {
		// A slot has the direction of the host, whatever is in it.
		if (is_html(c, 'slot') && !has_its_direction(c)) {
			const host = root_of(c).$host;
			if (host !== undefined) return direction_of(host);
		}
		const d = direction_in(c);
		if (d !== undefined) return d;
	}
	return undefined;
}
const own_direction = set_of('ltr rtl auto');
const text_direction = (s, none = 'ltr') => {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if ((c >= 0x590 && c <= 0x8ff) || (c >= 0xfb1d && c <= 0xfdff) || (c >= 0xfe70 && c <= 0xfeff)) return 'rtl';
		if (is_ascii_letter(c) || (c >= 0xaa && c < 0x590 && c !== 0xd7 && c !== 0xf7)) return 'ltr';
	}
	return none;
};

const is_form_data = (x) => $isObject(x) && x.$entries !== undefined;
const entries_of = (x) => (is_form_data(x) ? x.$entries : illegal());
const new_form_data = (entries) => {
	const d = $make(FormData.prototype, 'Plain');
	d.$entries = entries;
	return d;
};
const copy_form_data = (x) => {
	const out = [];
	for (let i = 0; i < x.$entries.length; i++) $push(out, [x.$entries[i][0], x.$entries[i][1]]);
	return new_form_data(out);
};
const entry_value = (x, name) => {
	if (!is_blob(x)) {
		if (name !== undefined) type_failure("parameter 2 is not of type 'Blob'.");
		return well_formed(x);
	}
	if (is_file(x) && name === undefined) return x;
	return new_file(name === undefined ? 'blob' : well_formed(name), x.$media, x.$bytes, is_file(x) ? x.$modified : undefined);
};
const FormData = new_interface(
	'FormData',
	null,
	function (form, submitter = null) {
		let entries = [];
		if (form !== undefined) {
			if (!is_html($isObject(form) && form.$node !== undefined ? form : null, 'form'))
				type_failure("Failed to construct 'FormData': parameter 1 is not of type 'HTMLFormElement'.");
			if (submitter !== null && submitter !== undefined) {
				if (!is_element(submitter) || !is_submitter(submitter)) type_failure('The specified element is not a submit button.');
				if (form_of(submitter) !== form) dom_error('NotFoundError', 'The specified element is not owned by this form element.');
			}
			entries = form_entries(form, submitter ?? null);
			if (entries === null) invalid_state('The form is constructing entry list.');
		}
		const d = new_form_data(copy(entries));
		$setProto(d, proto_for(this, FormData));
		return d;
	},
	{
		append(name, value, filename = undefined) {
			const all = entries_of(this);
			$push(all, [well_formed(name), entry_value(value, $count(arguments) < 3 ? undefined : filename)]);
		},
		delete(name) {
			const all = entries_of(this);
			name = well_formed(name);
			let to = 0;
			for (let i = 0; i < all.length; i++) if (all[i][0] !== name) all[to++] = all[i];
			$setLength(all, to);
		},
		get(name) {
			const all = entries_of(this);
			name = well_formed(name);
			for (let i = 0; i < all.length; i++) if (all[i][0] === name) return all[i][1];
			return null;
		},
		getAll(name) {
			const all = entries_of(this),
				out = [];
			name = well_formed(name);
			for (let i = 0; i < all.length; i++) if (all[i][0] === name) $push(out, all[i][1]);
			return out;
		},
		has(name) {
			const all = entries_of(this);
			name = well_formed(name);
			for (let i = 0; i < all.length; i++) if (all[i][0] === name) return true;
			return false;
		},
		set(name, value, filename = undefined) {
			const all = entries_of(this),
				e = [well_formed(name), entry_value(value, $count(arguments) < 3 ? undefined : filename)];
			let to = 0,
				done = false;
			for (let i = 0; i < all.length; i++)
				if (all[i][0] !== e[0]) all[to++] = all[i];
				else if (!done) {
					done = true;
					all[to++] = e;
				}
			$setLength(all, to);
			if (!done) $push(all, e);
		}
	}
);
$setFlags(FormData.prototype.append, 'length', 4);
/** Makes an object of pairs one that can be gone through. The pairs may change while somebody does. */
function pair_iteration(F, name, pairs) {
	const proto = $make($$IteratorPrototype, 'Plain');
	$methods(proto, {
		next() {
			if (!$isObject(this) || this.$pairs !== name) illegal();
			const all = pairs(this.$from);
			if (this.$at >= all.length) return { value: undefined, done: true };
			const p = all[this.$at++];
			return { value: this.$how === 0 ? p[0] : this.$how === 1 ? p[1] : [p[0], p[1]], done: false };
		}
	});
	$setFlags(proto, 'next', 7);
	$define(proto, $$toStringTag, `${name} Iterator`, 4);
	const make = (from, how) => {
		pairs(from);
		const it = $make(proto, 'Plain');
		it.$pairs = name;
		it.$from = from;
		it.$at = 0;
		it.$how = how;
		return it;
	};
	$members(F.prototype, {
		entries() {
			return make(this, 2);
		},
		forEach(f, self = undefined) {
			pairs(this);
			if (!$isCallable(f)) type_failure("parameter 1 is not of type 'Function'.");
			for (let i = 0; i < pairs(this).length; i++) {
				const p = pairs(this)[i];
				$call(f, self, p[1], p[0], this);
			}
		},
		keys() {
			return make(this, 0);
		},
		values() {
			return make(this, 1);
		}
	});
	$define(F.prototype, $$iterator, F.prototype.entries, 5);
}
pair_iteration(FormData, 'FormData', entries_of);

// What a click does

const has_activation = (t) =>
	t.$node === 1 &&
	((t.$ns === HTML && activated[t.$local] !== undefined && activated[t.$local](t)) ||
		(t.$ns === SVG && t.$local === 'a' && (has_attribute(t, 'href') || xlink_href(t) !== '')));
const activated = {
	__proto__: null,
	a: (e) => has_attribute(e, 'href'),
	area: (e) => has_attribute(e, 'href'),
	button: () => true,
	input: (e) => input_type(e) !== 'hidden',
	label: (e) => labeled(e) !== null,
	summary: (e) => is_html(e.$parent, 'details') && direct(e.$parent, (x) => is_html(x, 'summary')) === e,
	select: () => true,
	option: (e) => select_of(e) !== null && has_drawn_list(select_of(e))
};
function before_activation(e, event) {
	if (!is_html(e, 'input')) return undefined;
	const t = input_type(e);
	if (t === 'checkbox') {
		const undo = { __proto__: null, checked: e.$checked, mixed: e.$mixed };
		e.$checked = !e.$checked;
		e.$dirty_check = true;
		e.$mixed = false;
		return undo;
	}
	if (t === 'radio') {
		const all = radio_group(e),
			undo = { __proto__: null, checked: e.$checked, other: null };
		for (let i = 0; i < all.length; i++) if (all[i].$checked) undo.other = all[i];
		e.$dirty_check = true;
		set_checked(e, true);
		return undo;
	}
	return undefined;
}
function canceled_activation(e, undo) {
	if (undo === undefined) return;
	if (input_type(e) === 'checkbox') {
		e.$checked = undo.checked;
		e.$mixed = undo.mixed;
	} else {
		set_checked(e, undo.checked);
		if (undo.other !== null && !undo.checked) set_checked(undo.other, true);
	}
}
/** Does what a click on an element is for. Gives false if that leaves the click to a link around it. */
function activate(e, event, undo) {
	if (e.$ns === SVG) {
		follow_link(e, get_attribute(e, 'href') ?? xlink_href(e));
		return;
	}
	switch (e.$local) {
		case 'a':
		case 'area':
			follow_link(e, get_attribute(e, 'href'));
			break;
		case 'select':
			return false;
		case 'option': {
			const s = select_of(e);
			if (s === null || is_disabled(e) || is_disabled(s)) return false;
			choose_drawn(s, e);
			break;
		}
		case 'summary':
			if (is_control(event.$sent) && event.$sent.$local !== 'object') return false;
			for (let x = event.$sent; x !== e; x = flat_parent(x)) {
				if (x === null) break;
				if (x.$ns === HTML && stops_summary[x.$local] === true) return false;
			}
			reacting(() => {
				const d = e.$parent;
				if (has_attribute(d, 'open')) remove_attribute(d, 'open');
				else set_attribute(d, 'open', '');
			});
			break;
		case 'label': {
			const c = labeled(e);
			if (c === null) return false;
			if (contains_through_shadows(c, event.$sent) || is_interactive_below(event.$sent, e)) break;
			if (is_focusable(c) || hands_on(c)) {
				if (page.focused !== c) page.pointed = true;
				focus_element(c);
			}
			fire_click(c, event.$trusted, event);
			break;
		}
		case 'input': {
			const t = input_type(e);
			// A program can click them while they are disabled, and a listener can disable them during the click.
			if (t === 'checkbox' || t === 'radio') {
				if (undo === undefined) return false;
				if (is_connected(e) && undo.checked !== e.$checked) {
					e.$touched = true;
					fire(e, 'input', Event, true, false, undefined, true);
					fire(e, 'change', Event, true);
				}
			} else if (is_disabled(e)) return false;
			else if (opens_popovers[t] === true) {
				const f = t === 'button' ? null : form_of(e);
				if (f === null) {
					target_popover(e, event);
					return false;
				}
				if (t === 'reset') reset_form(f);
				else if (e.$document === page.document) send_form(f, e, false);
			} else if ((t === 'color' || t === 'file') && page.person_acts) use_up_act();
			else return false;
			break;
		}
		case 'button': {
			if (is_disabled(e) || e.$document !== page.document) return false;
			const f = form_of(e),
				t = button_type(e);
			if (f !== null) {
				if (t === 'submit') {
					send_form(f, e, false);
					break;
				}
				if (t === 'reset') {
					reset_form(f);
					break;
				}
				if (ascii_lower(get_attribute(e, 'type') ?? '') !== 'button') return false;
			}
			const c = e.commandForElement;
			if (c !== null) {
				run_command(e, c);
				return false;
			}
			target_popover(e, event);
			return false;
		}
	}
}
/** What keeps a click in it from the summary around it. */
const stops_summary = set_of('button input select label summary');
/** Whether a click on `x` is for something in the label that takes clicks itself. */
const is_interactive_below = (x, label) => {
	for (; x !== null && x !== undefined && x !== label; x = x.$parent ?? x.$host ?? null)
		if (
			x.$node === 1 &&
			x.$ns === HTML &&
			(((x.$local === 'a' || x.$local === 'area') && has_attribute(x, 'href')) ||
				x.$local === 'button' ||
				x.$local === 'select' ||
				x.$local === 'textarea' ||
				(x.$local === 'input' && input_type(x) !== 'hidden') ||
				x.$local === 'label' ||
				x.$local === 'details' ||
				x.$local === 'embed' ||
				x.$local === 'iframe' ||
				(x.$local === 'img' && has_attribute(x, 'usemap')) ||
				((x.$local === 'audio' || x.$local === 'video') && has_attribute(x, 'controls')) ||
				is_custom_control(x))
		)
			return true;
	return false;
};
const opens_popovers = set_of('button submit image reset');
function target_popover(e, event) {
	const p = e.popoverTargetElement;
	if (p === null || popover_kind(p) === null) return;
	// A click inside the popover is none on the button around it.
	if (contains_through_shadows(p, event.$sent) && p !== e && contains_through_shadows(e, p)) return;
	const how = ascii_lower(get_attribute(e, 'popovertargetaction') ?? 'toggle'),
		open = p.$popover_open === true;
	if (open && how !== 'show') hide_popover(p, true, true, false, e);
	else if (!open && how !== 'hide') show_popover(p, false, e);
	else p.$by_interest = undefined;
}
function run_command(e, target) {
	const command = e.command,
		own = starts_with(command, '--');
	if (command === '') return;
	if (!own && (!is_connected(target) || target.$ns !== HTML)) return;
	if ((command === 'close' || command === 'request-close' || command === 'show-modal') && !is_html(target, 'dialog')) return;
	if (!fire(target, 'command', CommandEvent, false, true, { command, source: e }, true) || own || !is_connected(target)) return;
	const open = target.$popover_open === true;
	if (is_html(target, 'dialog')) {
		if (command === 'close') {
			close_dialog(target, get_attribute(e, 'value') ?? undefined, e);
			return;
		}
		if (command === 'request-close') {
			request_close(target, get_attribute(e, 'value') ?? undefined, e);
			return;
		}
		if (command === 'show-modal') {
			if (!has_attribute(target, 'open') && !open) show_modal(target, e);
			return;
		}
	}
	if (popover_kind(target) === null) return;
	if ((command === 'toggle-popover' || command === 'hide-popover') && open) hide_popover(target, true, true, false, e);
	else if ((command === 'toggle-popover' || command === 'show-popover') && !open) show_popover(target, false, e);
	else if (command === 'show-popover') target.$by_interest = undefined;
}
/** A click that the browser makes for another event, or for a program that asked for it. */
function fire_click(e, trusted, like) {
	if (is_disabled(e) && e.$local !== 'fieldset') return true;
	const c = plain_event(PointerEvent.prototype, 'click', true, true, true),
		fields = event_fields.PointerEvent;
	c.$init = { __proto__: null };
	for (let i = 0; i < fields.length; i++)
		c.$init[fields[i][0]] = like?.$init?.[fields[i][0]] ?? (fields[i][2] === LIST ? [] : fields[i][2]);
	if (c.$init.pointerId === 0) c.$init.pointerId = -1;
	c.$init.view = page.window ?? null;
	c.$init.detail = like?.$init?.detail ?? 0;
	c.$trusted = trusted;
	return dispatch(c, e);
}
const fire_untrusted_click = (e) => fire_click(e, false, undefined);

// The focus

const can_be_focused = (e) => {
	if (parse_integer(get_attribute(e, 'tabindex') ?? '') !== undefined) return true;
	if (e.$ns === SVG) return e.$local === 'a' && (has_attribute(e, 'href') || xlink_href(e) !== '');
	if (e.$ns !== HTML) return false;
	switch (e.$local) {
		case 'a':
		case 'area':
			return has_attribute(e, 'href');
		case 'input':
			return input_type(e) !== 'hidden';
		case 'button':
		case 'select':
		case 'textarea':
		case 'iframe':
		case 'dialog':
			return true;
		case 'summary':
			return activated.summary(e);
		case 'audio':
		case 'video':
			return has_attribute(e, 'controls');
	}
	const v = get_attribute(e, 'contenteditable');
	return v !== null && ascii_lower(v) !== 'false' && (parent_element(e) === null || !is_editable(parent_element(e)));
};
/** Whether an element can have the focus: it takes it, is shown, and nothing around it forbids it. */
const is_focusable = (e) => with_known_rules(() => takes_focus(e));
function takes_focus(e) {
	return (
		e.$node === 1 &&
		(is_html(e, 'option') && select_of(e) !== null && is_all_drawn(select_of(e)) ? is_drawn_choice(e) : can_be_focused(e)) &&
		!(is_html(e, 'select') && has_drawn_list(e)) &&
		!(is_disabled(e) && !is_html(e, 'fieldset')) &&
		e.$document === page.document &&
		is_connected(e) &&
		(is_html(e, 'area') ? is_on_picture(e) : is_shown(e)) &&
		// Something without a box of its own cannot have the focus.
		(page.old !== undefined ? !is_html(e, 'slot') : computed(e, 'display') !== 'contents') &&
		!is_inert(e)
	);
}
/** Whether a picture that is shown has the map of an area. */
function is_on_picture(e) {
	let m = parent_element(e);
	while (m !== null && !is_html(m, 'map')) m = parent_element(m);
	if (m === null) return false;
	const root = root_of(e);
	for (let x = root; x !== null; x = following(x, root)) {
		if (!is_html(x, 'img')) continue;
		const v = get_attribute(x, 'usemap') ?? '',
			at = $indexOf(v, '#', 0),
			name = $sub(v, at + 1, v.length);
		if (at >= 0 && name !== '' && (name === get_attribute(m, 'name') || name === get_attribute(m, 'id')) && is_shown(x))
			return true;
	}
	return false;
}
function is_inert(e) {
	let front = null;
	for (let i = page.top_layer.length - 1; i >= 0 && front === null; i--)
		if (page.top_layer[i].$modal === true) front = page.top_layer[i];
	// What is around the modal dialog does not make it inert.
	for (let x = e; x !== null; x = x === front ? null : flat_parent(x)) {
		if (x.$node === 1 && x.$ns === HTML && (has_attribute(x, 'inert') || is_select_button(x))) return true;
		// What is only still seen, because its `display` changes later, is of no use any more.
		if (x.$node === 1 && is_leaving(x)) return true;
	}
	return front !== null && !is_shown_in(front, e);
}
/** The one above in the tree as it is shown, with shadow trees and slots. */
const flat_parent = (x) => {
	const s = slot_of(x);
	if (s !== null) return s;
	const p = x.$parent;
	if (p === null) return null;
	if (p.$mode !== undefined) return p.$host;
	if (is_html(p, 'select') && x.$node === 1 && pops_up(p) && !is_select_button(x) && is_page_drawn(p)) return options_popover(p);
	return p.$node === 1 ? p : null;
};
const given_tab_index = (e) => {
	const n = parse_integer(get_attribute(e, 'tabindex') ?? '');
	return n !== undefined && n <= 2147483647 && n >= -2147483648 ? n : undefined;
};
const in_tab_order = set_of('a area audio button frame iframe input object select textarea video');
/** What a page is told. That Tab goes to a link without an address or an element that can be edited shows only there. */
const told_tab_index = (e) =>
	given_tab_index(e) ??
	((e.$ns === HTML && in_tab_order[e.$local] === true) ||
	(e.$ns === SVG && e.$local === 'a') ||
	(is_html(e, 'summary') && activated.summary(e))
		? 0
		: -1);
const tab_index = (e) => {
	const n = given_tab_index(e);
	if (n !== undefined) return n;
	if (e.$ns === SVG) return e.$local === 'a' ? 0 : -1;
	if (e.$ns !== HTML) return -1;
	switch (e.$local) {
		case 'a':
		case 'area':
			return has_attribute(e, 'href') ? 0 : -1;
		case 'button':
		case 'iframe':
		case 'input':
		case 'object':
		case 'select':
		case 'textarea':
			return 0;
		case 'summary':
			return activated.summary(e) ? 0 : -1;
		case 'dialog':
			return -1;
	}
	return can_be_focused(e) ? 0 : -1;
};
function focus_element(e, or_nothing = false) {
	// Browsers work out the styles first, and what follows from them begins to move.
	if (page.old === undefined) update_motion();
	let t = e;
	if (hands_on(e)) {
		if (page.focused !== null && contains_through_shadows(e, page.focused)) return;
		t = focus_inside(e);
		if (t === null) return;
	}
	if (!is_focusable(t)) {
		if (is_html(t, 'label') && labeled(t) !== null) {
			focus_element(labeled(t), or_nothing);
			return;
		}
		if (or_nothing && page.focused !== null) move_focus(null);
		return;
	}
	if (page.focused !== t) move_focus(t);
}
/** What asks for the focus when it comes into the page. The first that can have it gets it, once, if nothing else has it. */
page.autofocus = [];
function focus_automatically() {
	const all = page.autofocus;
	if (all === undefined) return;
	page.autofocus = [];
	const u = parse_url(page.document.$url);
	if (page.focused !== null || (u !== null && !!u.fragment && target_element(page.document, u.fragment) !== null)) {
		page.autofocus = undefined;
		return;
	}
	for (let i = 0; i < all.length; i++)
		if (is_connected(all[i]) && all[i].$document === page.document) {
			const t = is_focusable(all[i]) ? all[i] : hands_on(all[i]) ? focus_inside(all[i]) : null;
			if (t === null) continue;
			page.autofocus = undefined;
			page.pointed = false;
			move_focus(t);
			if (page.old === undefined && page.focused === t) may_have_scrolled(t);
			return;
		}
}
function move_focus(to) {
	const from = page.focused,
		ring = page.asked_ring;
	if (from === to) return;
	page.asked_ring = undefined;
	page.held_by_key = null;
	// While the old one is told, nothing has the focus.
	page.focused = null;
	if (from !== null) {
		from.$picker = undefined;
		if (is_html(from, 'select')) page.hand.sought = undefined;
		commit_typing(from);
		if (page.has_focus) {
			fire(from, 'blur', FocusEvent, false, false, { relatedTarget: to, view: page.window }, true);
			fire(from, 'focusout', FocusEvent, true, false, { relatedTarget: to, view: page.window }, true);
			if (page.interests !== null) interest_leaves(from);
		}
	}
	if (to === null || page.focused !== null || !is_focusable(to)) return;
	page.focused = page.start = to;
	if (page.groups) note_group_focus(to);
	page.ring = ring;
	// The style for what has the focus may hide it.
	if (page.old === undefined && !is_focusable(to)) focus_may_go();
	if (to.$parts !== undefined) to.$parts.at = 0;
	if (is_text_field(to)) select_field(to);
	else if (to.$ns === HTML && is_editable(to) && !(parent_element(to) !== null && is_editable(parent_element(to))))
		select_editable(to);
	if (!page.has_focus) return;
	fire(to, 'focus', FocusEvent, false, false, { relatedTarget: from, view: page.window }, true);
	if (page.focused !== to) return;
	fire(to, 'focusin', FocusEvent, true, false, { relatedTarget: from, view: page.window }, true);
	if (page.interests !== null) interest_enters(to, true);
}
/** Where Tab goes on from: an element, or the gap that one left. */
page.start = null;
/** What Tab would go on from leaves the page. The place that it was in counts then. */
function start_leaves(n, parent) {
	const s = page.start;
	if (s === null || !contains_through_shadows(n, s.$gap === true ? s.range.$start.node : s)) return;
	const r = new_range(Range.prototype, parent),
		slot = slot_of(n);
	r.$start = { __proto__: null, node: parent, at: place_in_parent(n) };
	r.$end = { __proto__: null, node: parent, at: r.$start.at };
	if (s.$gap === true) drop_range(s.range);
	page.start = { __proto__: null, $gap: true, range: r, slot };
}
/** Chrome tells an element with the focus that it goes out of the page, before it is out. The standard, Firefox and Safari do not. */
page.tells_leaving = false;
/** The browser takes the focus away from an element that goes out of the page. Tab goes on from where it was. */
function focus_leaves() {
	if (page.old?.quiet_focus === true) {
		page.focused = null;
		return;
	}
	const e = page.focused;
	page.focused = null;
	e.$held = e.$picker = undefined;
	if (page.interests !== null) interest_leaves(e);
	if (!$unseen(FOCUSING)) $seen(BROWSER);
	if (!page.has_focus || !page.tells_leaving) return;
	fire(e, 'blur', FocusEvent, false, false, { relatedTarget: null, view: page.window }, true);
	fire(e, 'focusout', FocusEvent, true, false, { relatedTarget: null, view: page.window }, true);
}
/** At a frame, an element that can no longer have the focus loses it. */
function check_focus() {
	page.checks_focus = false;
	if (page.focused !== null && !is_focusable(page.focused)) move_focus(null);
}
/** The focus goes to what was clicked or the next thing around it that takes it. */
function focus_by_click(e) {
	for (let x = e; x !== null; x = flat_parent(x))
		if (x.$node === 1) {
			if (hands_on(x)) {
				focus_element(x);
				return;
			}
			if (is_focusable(x)) {
				if (page.focused !== x) move_focus(x);
				return;
			}
		}
	move_focus(null);
}
page.focused = null;
page.has_focus = true;
page.visibility = 'visible';
page.pointer = null;
page.person_acts = false;

for (const F of [HTMLOptionsCollection, RadioNodeList, HTMLFormControlsCollection, HTMLSelectElement]) list_iteration(F);
