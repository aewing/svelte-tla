import { createRenderer } from 'svelte/renderer';
const kids = (n) => n.children ?? [];
export default createRenderer({
	createFragment: () => ({ type: 'fragment', children: [], parent: null }),
	createElement: (name) => ({ type: 'element', name, attributes: {}, listeners: {}, children: [], parent: null }),
	createText: (data) => ({ type: 'text', data, parent: null }),
	createComment: (data) => ({ type: 'comment', data, parent: null }),
	getNodeType: (n) => n.type,
	getText: (n) => n.data,
	setText(n, t) {
		n.data = t;
	},
	getAttribute: (e, k) => e.attributes[k] ?? null,
	setAttribute(e, k, v) {
		e.attributes[k] = v;
	},
	removeAttribute(e, k) {
		delete e.attributes[k];
	},
	hasAttribute: (e, k) => k in e.attributes,
	getFirstChild: (n) => kids(n)[0] ?? null,
	getLastChild: (n) => kids(n).at(-1) ?? null,
	getNextSibling(n) {
		const s = n.parent?.children ?? [];
		return s[s.indexOf(n) + 1] ?? null;
	},
	getParent: (n) => n.parent,
	insert(parent, node, anchor) {
		const nodes = node.type === 'fragment' ? node.children.splice(0) : [node];
		for (const c of nodes) this.remove(c);
		const at = anchor ? parent.children.indexOf(anchor) : parent.children.length;
		parent.children.splice(at, 0, ...nodes);
		for (const c of nodes) c.parent = parent;
	},
	remove(n) {
		if (n.parent) {
			n.parent.children.splice(n.parent.children.indexOf(n), 1);
			n.parent = null;
		}
	},
	addEventListener(e, t, h) {
		(e.listeners[t] ??= new Set()).add(h);
	},
	removeEventListener(e, t, h) {
		e.listeners[t]?.delete(h);
	}
});
