import { spec } from 'svelte-tla';
import Fresh from './Fresh.svelte';

export default spec(Fresh, { never: ['keys', 'unmounts'] });
