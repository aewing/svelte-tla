const Reflect = $make($$ObjectPrototype, 'Plain');
$methods(
	Reflect,
	{
		defineProperty(o, key, d) {
			check_object(o, 'Reflect.defineProperty');
			return $defineFrom(o, $toKey(key), $toDescriptor(d));
		},
		deleteProperty(o, key) {
			check_object(o, 'Reflect.deleteProperty');
			return $delete(o, $toKey(key));
		},
		apply(f, target, list) {
			if (!$isCallable(f)) $notFunction(f);
			return $apply(f, target, $listOf(list));
		},
		construct(f, list, target = f) {
			if (!$isConstructor(f)) $typeError(`${$show(f)} is not a constructor`);
			if (!$isConstructor(target)) $typeError(`${$show(target)} is not a constructor`);
			return $construct(f, target, $listOf(list));
		},
		get(o, key, receiver) {
			check_object(o, 'Reflect.get');
			return $get(o, $toKey(key), $count(arguments) > 2 ? receiver : o);
		},
		getOwnPropertyDescriptor(o, key) {
			check_object(o, 'Reflect.getOwnPropertyDescriptor');
			return own_property(o, $toKey(key));
		},
		getPrototypeOf(o) {
			check_object(o, 'Reflect.getPrototypeOf');
			return $getProto(o);
		},
		has(o, key) {
			check_object(o, 'Reflect.has');
			return $toKey(key) in o;
		},
		isExtensible(o) {
			check_object(o, 'Reflect.isExtensible');
			return $isExtensible(o);
		},
		ownKeys(o) {
			check_object(o, 'Reflect.ownKeys');
			return $ownKeys(o);
		},
		preventExtensions(o) {
			check_object(o, 'Reflect.preventExtensions');
			return $preventExtensions(o);
		},
		set(o, key, value, receiver) {
			check_object(o, 'Reflect.set');
			return $set(o, $toKey(key), value, $count(arguments) > 3 ? receiver : o);
		},
		setPrototypeOf(o, proto) {
			check_object(o, 'Reflect.setPrototypeOf');
			if (!$isObject(proto) && proto !== null) $typeError(`Object prototype may only be an Object or null: ${$show(proto)}`);
			return $setProto(o, proto);
		}
	},
	{ construct: 2, get: 2, set: 3 }
);
$define(Reflect, $$toStringTag, 'Reflect', 4);

const make_proxy = (target, handler) => {
	if (!$isObject(target) || !$isObject(handler)) $typeError('Cannot create proxy with a non-object as target or handler');
	return $proxy(target, handler);
};
function Proxy(target, handler) {
	if (new.target === undefined) $typeError("Constructor Proxy requires 'new'");
	return make_proxy(target, handler);
}
$length(Proxy, 2);
$methods(Proxy, {
	revocable(target, handler) {
		let proxy = make_proxy(target, handler);
		const out = {
			proxy,
			revoke: $anonymous(() => {
				if (proxy) {
					$revoke(proxy);
					proxy = null;
				}
			})
		};
		return out;
	}
});
