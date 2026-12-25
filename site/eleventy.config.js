// Builds the site into _site. BASE is the folder it is served from, such as /svelte-tla/ on GitHub Pages.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { build } from 'esbuild';
import { createCssVariablesTheme, createHighlighter } from 'shiki';
import { compile } from 'svelte/compiler';
import { bloom } from './graph/draw.js';
import { changed } from './changed.js';
import { index } from './search.js';
import { slug } from './slug.js';
import { tables } from './tables.js';
import events from './src/_data/events.js';
import nav from './src/_data/nav.js';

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

/** An option of a command does not break after its hyphens. */
const whole_options = (html) => html.replace(/(?<=[\s>])--[a-z]+/g, '<span class="option">$&</span>');

const escape_html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `title="..."` names a block of code, `design` marks code that does not run yet, and `output` is what a program printed. `together` is
 * for commands that are copied as one line, in which each runs only if the one before worked. */
function block(info, content) {
	const language = info.split(' ')[0];
	const words = info.replace(/title="[^"]*"/, '').split(' ');
	const title = /title="([^"]*)"/.exec(info)?.[1];
	const design = words.includes('design');
	const output = words.includes('output');
	if (!output && !languages.includes(language)) throw new Error(`unknown language in a block of code: ${info}`);
	const label = [
		title && `<span>${whole_options(escape_html(title))}</span>`,
		design && '<strong>Design only. This does not run yet.</strong>'
	].filter(Boolean);
	const code = output
		? `<pre tabindex="0"><code>${content
				.trimEnd()
				.split('\n')
				.map((text) => printed(text, escape_html))
				.join('')}</code></pre>`
		: highlighter
				.codeToHtml(content.trimEnd(), { lang: language, theme: 'site' })
				// Colours come from the style sheet, so that they follow light and dark.
				.replace(/ style="color:var\(--code-([\w-]+)\)"/g, (_, name) => (name === 'foreground' ? '' : ` class="${name}"`))
				.replace(/<pre [^>]*>/, '<pre tabindex="0">');
	const kinds = ['code', design && 'design', output && 'output ink', language === 'sh' && 'commands ink']
		.filter(Boolean)
		.join(' ');
	const copied = words.includes('together') ? ` data-copy="${escape_html(content.trim().split('\n').join(' && '))}"` : '';
	return `<figure class="${kinds}"${copied}>${label.length ? `<figcaption>${label.join(' ')}</figcaption>` : ''}${language === 'sh' ? whole_options(code) : code}</figure>\n`;
}

/** The scripts of the pages. The checkout that a visitor can try is the component of the guide, compiled by the Svelte that it is checked with. */
const scripts = (to) =>
	build({
		entryPoints: ['site', 'explorer', 'try', 'recording'].map((name) => join(import.meta.dirname, 'src/js', `${name}.js`)),
		outdir: to,
		bundle: true,
		minify: true,
		format: 'esm',
		target: 'es2022',
		conditions: ['svelte', 'browser', 'production'],
		banner: { js: '/* Svelte TLA, MIT licence. try.js includes the runtime of Svelte, MIT licence, (c) Svelte contributors. */' },
		plugins: [
			{
				name: 'svelte',
				setup: (esbuild) =>
					esbuild.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({
						contents: compile(readFileSync(path, 'utf8'), { filename: path, generate: 'client' }).js.code,
						// It gets the Svelte of the site and not one that is in examples/, because there can only be one.
						resolveDir: import.meta.dirname
					}))
			}
		]
	});

export default function (config) {
	config.addPlugin(HtmlBasePlugin);
	config.addPassthroughCopy({ 'src/style.css': 'style.css', 'src/images': 'images' });
	config.addWatchTarget('src/js');
	config.on('eleventy.after', async ({ directories, results }) => {
		await scripts(join(directories.output, 'js'));
		writeFileSync(join(directories.output, 'images/fixed.svg'), bloom());
		writeFileSync(join(directories.output, 'search.json'), JSON.stringify(index(results, nav)));
	});
	config.addTransform('tables', (html) => tables(html));
	config.addWatchTarget('../examples/guide');
	config.addWatchTarget('outputs');
	for (const family of ['instrument-sans', 'jetbrains-mono']) {
		const dir = `node_modules/@fontsource-variable/${family}`,
			file = `${family}-latin-wght-normal.woff2`;
		config.addPassthroughCopy({ [`${dir}/files/${file}`]: `fonts/${file}`, [`${dir}/LICENSE`]: `fonts/${family}-LICENSE.txt` });
	}

	config.addFilter('repo', repo);
	config.addFilter('signed', (items) => items.filter((item) => item.done).length);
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
	/** The same two as finished HTML, for pages that are not Markdown. `marks` puts a number on groups of lines, such as `1: 6-11`. */
	config.addShortcode('file', (file, title, marks = '') => {
		const from = file.includes('/') ? join(root, 'examples', file) : join(root, 'examples/guide', file),
			lines = block(`${file.endsWith('.svelte') ? 'svelte' : 'ts'} title="${title}"`, readFileSync(from, 'utf8').trimEnd());
		const groups = [...marks.matchAll(/(\d+): (\d+)-(\d+)/g)].map(([, ...numbers]) => numbers.map(Number));
		let line = 0;
		return lines.replace(/<span class="line"/g, (tag) => {
			line++;
			const [mark, first] = groups.find(([, from, to]) => line >= from && line <= to) ?? [];
			return mark ? `<span${line === first ? ` data-mark="${mark}"` : ''} class="line m${mark}"` : tag;
		});
	});
	/** A file with the lines marked that another one does not have. */
	config.addShortcode('changed', (file, before, title) => {
		const read = (name) => readFileSync(join(root, 'examples', name), 'utf8').trimEnd(),
			lines = new Set(changed(read(before), read(file)));
		let line = 0;
		return block(`${file.endsWith('.svelte') ? 'svelte' : 'ts'} title="${title}"`, read(file)).replace(
			/<span class="line"/g,
			(tag) => (lines.has(++line) ? '<span class="line new"' : tag)
		);
	});
	config.addShortcode('shell', (text, more = '') => block(`sh ${more}`, text));
	config.addShortcode('printed', (name) => {
		const [command, ...lines] = readFileSync(join(import.meta.dirname, 'outputs', `${name}.txt`), 'utf8').split('\n');
		return block(`output title="${command.replace(/^\$ /, '')}"`, lines.join('\n').trimEnd());
	});
	/** Which events a check brings about, or examples of others. */
	config.addShortcode(
		'events',
		(list, name) =>
			`| Kind | ${name} |\n| --- | --- |\n${events[list].map(({ kind, names }) => `| ${kind} | ${names.map((n) => `\`${n}\``).join(', ')} |`).join('\n')}`
	);
	/** The name of a result as it is shown everywhere. */
	config.addShortcode('verdict', (name) => `<strong class="verdict ${name.toLowerCase().split(' ')[0]}">${name}</strong>`);
	/** The pages before and after one, and the group that it is in. */
	config.addFilter('neighbours', (url, nav) => {
		const pages = nav.flatMap((group) => group.pages.map((page) => ({ ...page, group: group.title }))),
			at = pages.findIndex((page) => page.url === url);
		return at < 0 ? {} : { group: pages[at].group, before: pages[at - 1], after: pages[at + 1] };
	});
	/** Puts something after the first paragraph, which says what the page is about. */
	config.addFilter('after_lead', (html, more) => html.replace(/<p class="lead">.*?<\/p>/s, (lead) => `${lead}${more}`));
	config.addFilter('sections', (html) =>
		[...html.matchAll(/<h2 id="([^"]+)"><a [^>]*>(.*?)<\/a><\/h2>/g)].map(([, id, title]) => ({ id, title }))
	);

	config.amendLibrary('md', (md) => {
		const plain = md.renderer.renderToken.bind(md.renderer);
		const { rules } = md.renderer;
		rules.fence = (tokens, index) => block(tokens[index].info, tokens[index].content);
		// A wide table scrolls by itself, so the keyboard has to reach it, and it is named after its heading.
		rules.table_open = (tokens, index) => {
			const heading = tokens.slice(0, index).findLastIndex((token) => token.type === 'heading_open');
			const before = tokens.slice(Math.max(heading, 0), index).filter((token) => token.type === 'table_open').length;
			// Before the first heading, the names of its columns say what it is.
			const columns = tokens.slice(
				index,
				tokens.findIndex((token, i) => i > index && token.type === 'thead_close')
			);
			const said =
				heading < 0
					? columns
							.filter((token) => token.type === 'inline')
							.map((token) => token.content.replace(/<[^>]+>/g, ''))
							.join(', ')
					: tokens[heading + 1].content;
			const name = md.utils.escapeHtml(said.replace(/`/g, '')) + (before ? `, table ${before + 1}` : '');
			return `<div class="table" role="region" aria-label="${name}" tabindex="0"><table>\n`;
		};
		// A short word in code does not break, also not after a hyphen.
		rules.code_inline = (tokens, index) => {
			const { content } = tokens[index];
			return `<code${content.length <= 12 ? ' class="one"' : ''}>${md.utils.escapeHtml(content)}</code>`;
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
