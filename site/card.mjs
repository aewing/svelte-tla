// node card.mjs
// Makes the picture that is shown where somebody shares a link, and the icon for a home screen, from the drawing on the first page.
// It needs Chrome in CHROME, and the site in _site for the fonts.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { search } from './graph/draw.js';

const here = import.meta.dirname,
	at = mkdtempSync(join(tmpdir(), 'svelte-tla-card-')),
	font = (name) =>
		`data:font/woff2;base64,${readFileSync(join(here, `node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`)).toString('base64')}`,
	icon = readFileSync(join(here, 'src/images/icon.svg'), 'utf8');

function shoot(name, width, height, body) {
	const page = join(at, `${name}.html`);
	writeFileSync(
		page,
		`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;overflow:hidden}</style>${body}`
	);
	execFileSync(
		process.env.CHROME,
		[
			'--headless=new',
			'--no-sandbox',
			'--hide-scrollbars',
			'--force-device-scale-factor=1',
			`--window-size=${width},${height}`,
			`--screenshot=${join(here, 'src/images', `${name}.png`)}`,
			`file://${page}`
		],
		{ stdio: 'ignore' }
	);
}

try {
	shoot('icon-180', 180, 180, `<style>svg{display:block;width:180px;height:180px}</style>${icon.replace('rx="8"', 'rx="0"')}`);
	shoot(
		'share',
		1200,
		630,
		`<style>
@font-face { font-family: Sans; font-weight: 400 700; src: url(${font('instrument-sans')}); }
body { width: 1200px; height: 630px; background: radial-gradient(900px 700px at 78% 50%, #162a24, #0a1310 72%); color: #e8efec; font-family: Sans; }
svg.graph { position: absolute; left: 622px; top: 40px; width: 556px; overflow: visible; }
.name { position: absolute; left: 64px; top: 58px; display: flex; align-items: center; gap: 16px; font: 650 30px Sans; }
.name svg { width: 46px; height: 46px; }
h1 { position: absolute; left: 60px; top: 172px; margin: 0; font: 600 84px/0.99 Sans; letter-spacing: -0.045em; }
p { position: absolute; left: 64px; bottom: 60px; margin: 0; color: #b4c4be; font: 450 31px/1.32 Sans; letter-spacing: -0.012em; }
.graph path, .ring, .here { fill: none; }
.ring { stroke: #27403a; stroke-dasharray: 2 5; }
.e, .m { stroke: #7fbfae; stroke-opacity: .34; }
.m { stroke-dasharray: 1.5 4; stroke-opacity: .18; }
.n0 { --c: #5ee0bb; } .n1 { --c: #ffc56b; } .n2 { --c: #ff6a48; }
.dots circle { fill: var(--c); stroke: var(--c); stroke-width: 1.4; }
.dots .gone { fill: #0f1c18; stroke-opacity: .8; }
.w { stroke: var(--c); stroke-width: 6; stroke-linecap: round; }
.here { stroke: #fff; stroke-width: 2; }
.flag { fill: #ff8768; font: 650 23px Sans; }
</style>${search()}
<div class="name">${icon}Svelte TLA</div>
<h1>Formal<br>verification<br>for Svelte</h1>
<p>Finds the one order of events<br>that breaks your component.</p>`
	);
} finally {
	rmSync(at, { recursive: true, force: true });
}
