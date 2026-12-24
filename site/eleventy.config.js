// Builds the site into _site. BASE is the folder it is served from, such as /svelte-tla/ on GitHub Pages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { createCssVariablesTheme, createHighlighter } from 'shiki';
import { orders, paths } from './figures.js';
import { slug } from './slug.js';

const root = join(import.meta.dirname, '..');
const github = 'https://github.com/aewing/svelte-tla';

const languages = ['svelte', 'ts', 'js', 'sh', 'json'];
const highlighter = await createHighlighter({
	langs: languages,
	themes: [createCssVariablesTheme({ name: 'site', variablePrefix: '--code-' })]
});

/** The address on GitHub of a file or folder in this repository. */
function repo(path) {
	return `${github}/blob/main/${path}`;
}

/** A line that a program printed. If it is too long, it goes on below where its text began, as in a list. */
function printed(text, escape) {
	const kind = text.includes('✗') ? ' bad' : text.includes('✓') ? ' good' : '',
		hang = /^(\s*((?:Tried|Not tried|Given): +|\d+\. |[✗✓] )?)/.exec(text)[1].length;
	return `<span class="line${kind}" style="--hang: ${hang}ch">${escape(text)}\n</span>`;
}

/** `title="..."` names a block of code, `design` marks code that does not run yet, and `output` is what a program printed. */
function fence(tokens, index, options, env, self) {
	const { info, content } = tokens[index];
	const { escapeHtml } = env.markdown_it.utils;
	const language = info.split(' ')[0];
	const words = info.replace(/title="[^"]*"/, '').split(' ');
	const title = /title="([^"]*)"/.exec(info)?.[1];
	const design = words.includes('design');
	const output = words.includes('output');
	if (!output && !languages.includes(language)) throw new Error(`unknown language in a block of code: ${info}`);
	const label = [title && escapeHtml(title), design && '<strong>Design only. This does not run yet.</strong>'].filter(Boolean);
	const code = output
		? `<pre tabindex="0"><code>${content
				.trimEnd()
				.split('\n')
				.map((text) => printed(text, escapeHtml))
				.join('')}</code></pre>`
		: highlighter
				.codeToHtml(content.trimEnd(), { lang: language, theme: 'site' })
				// Colours come from the style sheet, so that they follow light and dark.
				.replace(/ style="color:var\(--code-([\w-]+)\)"/g, (_, name) => (name === 'foreground' ? '' : ` class="${name}"`))
				.replace(/<pre [^>]*>/, '<pre tabindex="0">');
	const kinds = ['code', design && 'design', output && 'output', language === 'sh' && 'commands'].filter(Boolean).join(' ');
	return `<figure class="${kinds}">${label.length ? `<figcaption>${label.join(' ')}</figcaption>` : ''}${code}</figure>\n`;
}

export default function (config) {
	config.addPlugin(HtmlBasePlugin);
	config.addPassthroughCopy({ 'src/style.css': 'style.css', 'src/copy.js': 'copy.js', 'src/images': 'images' });
	config.addPassthroughCopy({ '../prototypes/checkout-bug.gif': 'images/checkout-bug.gif' });
	config.addWatchTarget('../examples/guide');
	config.addWatchTarget('outputs');
	for (const family of ['sans', 'mono']) {
		const dir = `node_modules/@fontsource/ibm-plex-${family}`;
		for (const weight of family === 'sans' ? [400, 600] : [400]) {
			const file = `ibm-plex-${family}-latin-${weight}-normal.woff2`;
			config.addPassthroughCopy({ [`${dir}/files/${file}`]: `fonts/${file}` });
		}
		config.addPassthroughCopy({ [`${dir}/LICENSE`]: `fonts/ibm-plex-${family}-LICENSE.txt` });
	}

	config.addFilter('repo', repo);
	config.addFilter('capitalize_first', (text) => text.charAt(0).toUpperCase() + text.slice(1));
	/** A file of examples/guide as a block of code, under the name that it would have in a project. */
	config.addShortcode('example', (file) => {
		const language = file.endsWith('.svelte') ? 'svelte' : 'ts',
			text = readFileSync(join(root, 'examples/guide', file), 'utf8').trimEnd();
		return `\n\`\`\`${language} title="src/${file}"\n${text}\n\`\`\`\n`;
	});
	/** What a check printed. outputs.mjs makes these files. */
	config.addShortcode('output', (name) => {
		const [command, ...lines] = readFileSync(join(import.meta.dirname, 'outputs', `${name}.txt`), 'utf8').split('\n');
		return `\n\`\`\`output title="${command.replace(/^\$ /, '')}"\n${lines.join('\n').trimEnd()}\n\`\`\`\n`;
	});
	config.addShortcode('orders', orders);
	config.addShortcode('paths', paths);
	// The last picture of a recording. It plays only when somebody asks for that, so nothing on a page moves by itself.
	config.addShortcode(
		'film',
		(name, end) =>
			`<details class="film"><summary><img src="/images/${name}-end.png" width="1290" height="585" alt="${end}"><span>Play the recording</span></summary>` +
			`<img src="/images/${name}.gif" width="1290" height="585" loading="lazy" alt="Recording of the same steps in Chrome"></details>`
	);
	config.addFilter('sections', (html) =>
		[...html.matchAll(/<h2 id="([^"]+)"><a [^>]*>(.*?)<\/a><\/h2>/g)].map(([, id, title]) => ({ id, title }))
	);

	config.amendLibrary('md', (md) => {
		const plain = md.renderer.renderToken.bind(md.renderer);
		const { rules } = md.renderer;
		rules.fence = (tokens, index, options, env, self) => fence(tokens, index, options, { markdown_it: md }, self);
		// A wide table scrolls by itself, so the keyboard has to reach it, and it is named after its heading.
		rules.table_open = (tokens, index) => {
			const heading = tokens.slice(0, index).findLastIndex((token) => token.type === 'heading_open');
			const name = md.utils.escapeHtml(tokens[heading + 1].content);
			return `<div class="table" role="region" aria-label="${name}" tabindex="0"><table>\n`;
		};
		rules.table_close = () => '</table></div>\n';
		// Links written as repo:DESIGN.md#anchor go to that file on GitHub.
		rules.link_open = (tokens, index, options) => {
			const href = tokens[index].attrGet('href');
			if (href.startsWith('repo:')) tokens[index].attrSet('href', repo(href.slice(5)));
			return plain(tokens, index, options);
		};
		rules.heading_open = (tokens, index) => {
			const id = slug(tokens[index + 1].content.replace(/`/g, ''));
			return `<${tokens[index].tag} id="${id}"><a href="#${id}">`;
		};
		rules.heading_close = (tokens, index) => `</a></${tokens[index].tag}>\n`;
	});

	return {
		dir: { input: 'src', output: process.env.OUT ?? '_site' },
		pathPrefix: process.env.BASE ?? '/',
		markdownTemplateEngine: 'njk'
	};
}
