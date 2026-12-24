import { returns, spec } from 'svelte-tla';
import Once from '../clock/Once.svelte';

export default spec(Once, { props: { sent: returns(true) } });
