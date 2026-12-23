// node host.mjs SOCKET PID
// Answers the engine's questions about the world outside. Each connection is one question. Its first line says what kind it
// is, and the rest is what it is about. A program that cannot be answered gets nothing back. This process ends when the
// engine, PID, has, or when the engine has removed the socket.
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { image_of } from './parse.mjs';
import { answer_about_language } from './locale.mjs';
import { changes_of } from './zone.mjs';

const [socket, pid] = process.argv.slice(2);
const answers = {
	parse: (text) => image_of(text),
	locale: (text) => answer_about_language(text),
	zone: (text) => JSON.stringify(changes_of(text))
};
const server = createServer({ allowHalfOpen: true }, (c) => {
	const parts = [];
	c.on('data', (b) => parts.push(b));
	c.on('error', () => {});
	c.on('end', () => {
		const text = Buffer.concat(parts).toString(), at = text.indexOf('\n');
		let answer = '';
		try { answer = answers[text.slice(0, at)](text.slice(at + 1)); } catch (e) { console.error(e); }
		c.end(answer);
	});
});
server.listen(socket);
setInterval(() => {
	try { process.kill(+pid, 0); } catch { process.exit(); }
	if (!existsSync(socket)) process.exit();
}, 500);
