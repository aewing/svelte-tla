import type { Component, ComponentProps } from 'svelte';

declare const declared: unique symbol;
/** What may become of a prop. */
export interface Declared<T> {
	readonly [declared]: T;
}
/** What holds, in terms of whole runs. */
export interface Temporal {
	readonly temporal: string;
}
export interface Fairness {
	readonly fairness: 'weak';
}
/** One moment: the variables of the component by name, the ghost variables, and whether the component is gone. */
export interface Moment {
	readonly state: any;
	readonly ghost: any;
	readonly gone: boolean;
}
type Rule = (now: Moment) => boolean;

/** This at first, and the parent may change it to any other of them at any time. */
export function any<T>(...values: T[]): Declared<T>;
/** One of these, and it stays that. */
export function oneOf<T>(...values: T[]): Declared<T>;
/** A function that gives one of these at once. */
export function returns<T>(...values: T[]): Declared<(...given: any[]) => T>;
/** A function that gives a promise, which is kept or broken with one of these at any time, or never. */
export function settles<T>(answers: {
	ok?: T[];
	error?: unknown[];
	throws?: unknown[];
}): Declared<(...given: any[]) => Promise<T>>;

export function always(what: ((now: Moment) => boolean) | Temporal): Temporal;
export function eventually(what: ((now: Moment) => boolean) | Temporal): Temporal;
/** Whenever the first holds, the second holds then or at some time after that. */
export function leadsTo(first: (now: Moment) => boolean, then: (now: Moment) => boolean): Temporal;
/** Each call of these props is answered at some time. For 'timers': each timer runs at some time. */
export function weak(...names: string[]): Fairness;

export type Never =
	| 'actsTwice'
	| 'actsWhileCalled'
	| 'answersAtOnce'
	| 'changesProps'
	| 'clicks'
	| 'hurries'
	| 'interrupts'
	| 'waits'
	| 'keys'
	| 'otherBrowsers'
	| 'screenChanges'
	| 'unmounts';

export interface Parts<Props> {
	/** What the parent gives: a value, or what may become of it. */
	props?: { [K in keyof Props]?: Props[K] | Declared<any> };
	/** Variables that exist only in the spec. */
	ghost?: Record<string, unknown>;
	/** What changes them, by 'prop.called', 'prop.ok', 'prop.error' or 'prop.throws'. */
	on?: { [event: string]: (ghost: any, ...about: any[]) => void };
	/** What holds in every state. */
	invariants?: { [name: string]: Rule };
	/** What holds for every step from one state to the next. */
	steps?: { [name: string]: (before: Moment, after: Moment) => boolean };
	/** What holds for whole runs. */
	temporal?: { [name: string]: Temporal };
	fairness?: Fairness[];
	/** What does not happen. The report names each as an assumption. */
	never?: Never[];
	/** How many calls of a prop may be open at once. */
	atMost?: { [prop: string]: number };
	/** What is typed into a field, and which keys are pressed. */
	types?: any;
	presses?: any;
	/** What the component may leave behind when it is gone, and what may show old values. */
	leaves?: string[];
	mayBeStale?: string[];
}
export function spec<C extends Component<any>>(
	component: C,
	parts: Parts<ComponentProps<C>>
): { component: C; parts: Parts<ComponentProps<C>> };
