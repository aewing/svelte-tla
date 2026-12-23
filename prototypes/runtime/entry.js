import { mount } from 'svelte';
import renderer from './renderer.js';
import Component from './Component.svelte';
globalThis.__start = (props) => {
	const target = renderer.createFragment();
	const instance = mount(Component, { target, renderer, props });
	return { target, instance };
};
