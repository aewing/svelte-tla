// What the pages here say. The last thing they say is that they are done.
const say = (...x) => gate_print(x.join(' '));
const done = () => gate_print('{"harness":"same"}');
addEventListener('error', (e) => say('error', e.message));
