/** The pages in the order in which they are read, and under what they are listed. */
export default [
	{
		title: 'Guide',
		pages: [
			{ url: '/start/', title: 'Get started' },
			{ url: '/specs/', title: 'Writing specs' },
			{ url: '/examples/', title: 'Bugs it finds' },
			{ url: '/verdicts/', title: 'Understanding results' },
			{ url: '/how-it-works/', title: 'How it works' }
		]
	},
	{
		title: 'Reference',
		pages: [
			{ url: '/supported/', title: 'What is supported' },
			{ url: '/comparison/', title: 'Comparison with tests' }
		]
	},
	{
		title: 'Project',
		pages: [
			{ url: '/contributing/', title: 'About the project' },
			{ url: '/engine/', title: 'Engine and browser model' },
			{ url: '/gates/', title: 'Gates' },
			{ url: '/status/', title: 'Status' }
		]
	}
];
