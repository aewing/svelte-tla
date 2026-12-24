import { spec } from 'svelte-tla';
import Clean from './Clean.svelte';

export default spec(Clean, { never: ['clicks', 'keys'] });
