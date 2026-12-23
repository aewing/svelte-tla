// Plays the steps of a bug in a real browser: Svelte's normal output, on a real page, with real clicks. The server is played
// here too, and counts its own charges. So the browser confirms what the page sends and shows, not what a server does.
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { compile } from 'svelte/compiler';

const plain = (source) => source.replace(/^<svelte:options .*customRenderer.*\/>\n/, '');
async function page_code(component) {
	const r = await build({
		stdin: {
			contents: `import { mount } from 'svelte'; import C from './${component}'; window.start = (props) => mount(C, { target: document.querySelector('main'), props });`,
			resolveDir: process.cwd()
		},
		bundle: true,
		write: false,
		format: 'iife',
		conditions: ['browser', 'production'],
		plugins: [
			{
				name: 'svelte',
				setup(b) {
					b.onLoad({ filter: /\.svelte$/ }, async (a) => ({
						resolveDir: process.cwd(),
						contents: compile(plain(await readFile(a.path, 'utf8')), { filename: a.path, generate: 'client' }).js.code
					}));
				}
			}
		]
	});
	return r.outputFiles[0].text;
}
const style = `
	body { margin: 0; font: 17px system-ui, sans-serif; color: #1d1d1f; background: #f4f4f6; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; padding: 22px; box-sizing: border-box; height: 100vh; grid-template-rows: 1fr 58px; }
	section { background: #fff; border: 1px solid #d9d9de; border-radius: 10px; padding: 18px 20px; } h2 { font-size: 13px; margin: 0 0 14px; color: #63636b; font-weight: 600; }
	main button { font: inherit; padding: 6px 16px; margin: 0 6px 12px 0; border: 1px solid #b9b9c1; border-radius: 7px; background: #fff; } main label, main query, main result { display: block; margin: 6px 0 12px; }
	main query::before { content: 'searching for: '; color: #63636b; } main result::before { content: 'showing results for: '; color: #63636b; } main label:first-of-type::before { content: 'total: '; color: #63636b; }
	ol, ul { margin: 0; padding-left: 22px; line-height: 1.55; } .now { font-weight: 600; } .bad { grid-column: 1 / 3; color: #fff; background: #b3261e; border: 0; font-weight: 600; } #server p { margin: 14px 0 0; }`;

export async function play(name, component, steps, words) {
	const browser = await chromium.launch(
		process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: 'chrome' }
	);
	const page = await browser.newPage({ viewport: { width: 860, height: 390 }, deviceScaleFactor: 2 });
	await page.setContent(
		`<!doctype html><style>${style}</style><section><h2>${component}, in ${browser.version().split('.')[0] ? `Chrome ${browser.version().split('.')[0]}` : 'Chrome'}</h2><main></main></section><section><h2>Steps</h2><ol></ol><div id="server"></div></section>`
	);
	await page.addScriptTag({ content: await page_code(component) });
	await page.evaluate((search) => {
		window.open_requests = [];
		window.charged = [];
		window.orders = {};
		let sent = 0;
		const submit = (what, order) =>
			new Promise((settle) => {
				open_requests.push({ n: ++sent, what, order, settle });
			});
		start({ submit, guarded: true, order: 'order 1' });
		window.server = () => {
			document.querySelector('#server').innerHTML =
				`<p>${open_requests.length ? `Waiting: ${open_requests.map((r) => `request ${r.n}${search ? ` for "${r.what}"` : ''}`).join(', ')}` : 'No request is open'}${search ? '' : `. Charged: ${charged.join(' and ') || 'nothing'}`}</p>`;
		};
	}, name === 'search');
	mkdirSync('film', { recursive: true });
	let shot = 0;
	const picture = async () => {
		await page.evaluate(
			() =>
				new Promise((r) =>
					setTimeout(() => {
						server();
						requestAnimationFrame(r);
					}, 30)
				)
		);
		await page.screenshot({ path: `film/${name}-${shot++}.png` });
	};
	await picture();
	for (const [i, step] of steps.entries()) {
		const [verb, what, how] = step.split(' ');
		await page.evaluate((s) => {
			const li = document.createElement('li');
			li.textContent = s;
			document.querySelector('.now')?.classList.remove('now');
			li.className = 'now';
			document.querySelector('ol').append(li);
		}, words[i]);
		if (verb === 'click') await page.click(`main button[name="${what}"]`);
		else
			await page.evaluate(
				([i, how]) => {
					const [r] = open_requests.splice(i, 1);
					if ((how === 'ok' || how === 'lost') && !(r.order && orders[r.order])) {
						charged.push(r.what);
						if (r.order) orders[r.order] = true;
					}
					r.settle(how === undefined ? r.what : how === 'ok');
				},
				[+what, how]
			);
		await picture();
	}
	const seen = await page.evaluate(() => ({
		query: document.querySelector('main query')?.textContent,
		result: document.querySelector('main result')?.textContent,
		total: document.querySelector('main label')?.textContent,
		thanks: !!document.querySelector('main label ~ label'),
		charged,
		open: open_requests.length
	}));
	const wrong =
		name === 'search'
			? seen.open === 0 && seen.query !== seen.result && `Searching for "${seen.query}", showing the results for "${seen.result}"`
			: name === 'order'
				? seen.thanks &&
					seen.charged.length === 1 &&
					+seen.total !== seen.charged[0] &&
					`The page says ${seen.total}, and the customer was charged ${seen.charged[0]}`
				: seen.charged.length > 1 && `The customer has been charged ${seen.charged.length} times`;
	if (!wrong) throw new Error(`the browser does not show the bug: ${JSON.stringify(seen)}`);
	await page.evaluate((s) => {
		const e = document.createElement('section');
		e.className = 'bad';
		e.textContent = s;
		document.body.append(e);
	}, wrong);
	await picture();
	await browser.close();
	console.log(`\nIn a real browser (${name}): ${wrong}. ${shot} pictures in film/`);
}
