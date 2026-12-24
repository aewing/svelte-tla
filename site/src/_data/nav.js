/** The guide, and then what only matters to who works on the project. */
export default [
	{ url: '/start/', title: 'Get started' },
	{ url: '/specs/', title: 'Writing specs' },
	{ url: '/verdicts/', title: 'Understanding results' },
	{ url: '/how-it-works/', title: 'How it works' },
	{ url: '/supported/', title: 'What is supported' },
	{ url: '/comparison/', title: 'Comparison with tests' },
	{
		url: '/contributing/',
		title: 'Project',
		project: true,
		pages: [
			{ url: '/engine/', title: 'Engine and browser model' },
			{ url: '/gates/', title: 'Gates' },
			{ url: '/status/', title: 'Status' }
		]
	}
];
