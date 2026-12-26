// node host.mjs SOCKET PID
// Answers the engine's questions about the world outside. Each connection is one question. Its first line says what kind it
// is, and the rest is what it is about. A program that cannot be answered gets nothing back. This process ends when the
// engine, PID, has, or when the engine has removed the socket.
// It ends the engine when the command that started it, SVELTE_TLA_CLI, is gone.
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { image_of } from './parse.mjs';
import { answer_about_language } from './locale.mjs';
import { project_of } from './project.mjs';
import { changes_of } from './zone.mjs';

const [socket, pid] = process.argv.slice(2);
const answers = {
	/** If it fails, the answer is why, after a "!", which no image begins with. */
	parse: (text) => {
		try {
			return image_of(text, project_of);
		} catch (e) {
			return `!${e?.refused ? e.message : (e?.stack ?? e)}`;
		}
	},
	/** The path of a module whose name was not known before the program ran, or "-" if there is none: [project, name, from]. */
	find: (text) => {
		const [project, name, from] = JSON.parse(text);
		return project_of(project).find(name, from) || '-';
	},
	/** Something that only the project of a test asks for: [project, what, ...]. */
	project: async (text) => {
		const [project, what, ...about] = JSON.parse(text);
		return JSON.stringify(await project_of(project).answer(what, about));
	},
	locale: (text) => answer_about_language(text),
	zone: (text) => JSON.stringify(changes_of(text))
};
const server = createServer({ allowHalfOpen: true }, (c) => {
	const parts = [];
	c.on('data', (b) => parts.push(b));
	c.on('error', () => {});
	c.on('end', async () => {
		const text = Buffer.concat(parts).toString(),
			at = text.indexOf('\n');
		let answer = '';
		try {
			answer = await answers[text.slice(0, at)](text.slice(at + 1));
		} catch (e) {
			console.error(e);
		}
		c.end(answer);
	});
});
server.listen(socket);
const goes_on = (id) => {
		try {
			process.kill(+id, 0);
			return true;
		} catch {
			return false;
		}
	},
	cli = process.env.SVELTE_TLA_CLI;
setInterval(() => {
	// Nobody waits for the result any more.
	if (cli && !goes_on(cli) && goes_on(pid)) process.kill(+pid);
	if (!goes_on(pid) || !existsSync(socket)) process.exit();
}, 500);
