import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: { dev: true },
	warnings: ['this warning never comes']
});
