/** What there is today of each part of the work plan. The numbers are those of the README, and site.test.mjs compares them. */
export default {
	1: 'Gates for 8 parts, tested with engines that are broken on purpose',
	2: 'More than 180 small examples with known results, in gates/check',
	3: 'Components are compiled with the Svelte and the config of your project',
	4: 'test262: 43,020 of 44,809 runs of the core pass, 1,789 are refused, none is wrong',
	5: 'test262: 39,371 of 52,194 runs of the built-ins pass, the rest are refused',
	6: 'Used by every check. Copies of the memory are compared in gates/same',
	7: 'Web platform tests, for parts 5, 7, 8 and 9 together: 3,866 of 7,758 pages pass, 11 give a wrong result, the rest are refused, 134 of them without being on the list of what may be',
	8: 'See part 7',
	9: 'See part 7',
	10: 'Svelte’s own tests: 17,841 of 17,880 runs pass, 38 are refused, 1 fails as in Svelte',
	11: 'Everything on the page “Writing specs”',
	12: 'Visits every state, on one core and in memory, up to 20,000 by default',
	13: 'All steps on the page “What is supported”',
	14: 'Errors, old values on the page, and things left behind',
	15: 'Counters count only as far as the program compares them. Steps that do not touch each other are still tried in both orders',
	17: 'Rules on whole runs, compared with TLC on random models',
	22: 'Bugs are played back in Chrome. Firefox and WebKit are not there yet',
	23: 'The command check, with pictures and JSON',
	24: 'Parts of the search can be switched off, and gates/check sees that this is noticed',
	25: 'This site, and a package that you build from source'
};
