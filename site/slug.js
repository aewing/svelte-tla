/** The anchor of a heading, made as GitHub makes it. */
export const slug = (heading) =>
	heading
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
		.trim()
		.replace(/\s/g, '-');
