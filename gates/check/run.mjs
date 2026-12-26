// Runs the examples as somebody at a command line does: node gates/check/run.mjs [NAME...] [--part 0/3]
// Each has to end in the verdict below, after exactly these steps. Every violation is played again in Chrome, so CHROME has to
// name one. The search goes to the nearest states first, so the steps are the fewest that there are.
import { execFile } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { replay } from '../../cli/replay.mjs';
import { tested } from '../../front/versions.mjs';

const examples = join(import.meta.dirname, '../../examples');
const pay = 'click <button> pay',
	unheard = 'not everything was tried that the page depends on',
	wanted = [
		{
			spec: 'checkout/Checkout.spec.ts',
			why: 'neverChargedTwice',
			steps: [`${pay} > submit error answer lost`, `${pay} > submit ok true`]
		},
		{ spec: 'small/Search.spec.js', why: 'showsWhatWasAsked', steps: ['click <button> b > find 1 ok found > find ok found'] },
		{
			spec: 'small/Throws.spec.js',
			why: "TypeError: Cannot set properties of null (setting 'name')",
			steps: ['click <button> sign out', 'click <button> rename']
		},
		{
			spec: 'small/Late.spec.js',
			why: 'goneOnlyAfterSaving',
			steps: ['click <button> send', 'timer 2000']
		},
		{
			spec: 'small/EachVariable.spec.js',
			why: 'allBelowTwo',
			steps: ['click <button> 0 and 0', 'click <button> 1 and 0'],
			never: ['clicks+keys']
		},
		{ spec: 'small/Counter.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'small/Temporal.spec.js', verdict: 'refused', why: 'refused: spec: always of leadsTo', steps: [] },
		{
			spec: 'small/Measure.spec.ts',
			verdict: 'refused',
			why: 'refused: layout',
			asked: 'offsetWidth is read in examples/small/Measure.svelte:6',
			steps: ['click <button> Measure 0']
		},
		{
			spec: 'small/Measured.spec.js',
			verdict: 'refused',
			why: 'refused: layout',
			asked: 'clientWidth is read by svelte',
			steps: []
		},
		// What a component leaves behind (DESIGN 10), without a rule in the spec.
		{ spec: 'gone/Scrolls.spec.js', why: 'left behind: a listener for scroll on the window', steps: ['unmount'] },
		{
			spec: 'gone/LateListener.spec.js',
			why: 'left behind: a listener for resize on the window',
			steps: ['mount > load ok loaded > unmount']
		},
		{
			spec: 'gone/Leaves.spec.js',
			why: [
				'left behind: a MutationObserver of the document',
				'left behind: an element <aside> in <body>',
				'left behind: a listener for change on a media query'
			],
			steps: ['unmount']
		},
		{
			spec: 'gone/Watches.spec.js',
			why: [
				'left behind: a ResizeObserver of <div>',
				'left behind: an IntersectionObserver of <div>',
				'left behind: a PerformanceObserver'
			],
			steps: ['unmount']
		},
		{ spec: 'gone/Clean.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		// Whole runs, and rules for steps (DESIGN 8.2). `again` comes for ever, and [] means that nothing more happens.
		{ spec: 'runs/Stuck.spec.js', why: 'busyEnds', steps: ['click <button> save > save error offline'], again: [] },
		{
			spec: 'runs/Retry.spec.js',
			why: 'comes',
			steps: ['load error offline', 'load error offline'],
			again: ['load error offline']
		},
		{ spec: 'runs/Answered.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'runs/Unanswered.spec.js', why: 'busyEnds', steps: ['click <button> save'], again: [] },
		{
			spec: 'runs/Blinks.spec.js',
			why: 'stays',
			steps: ['timer 500'],
			again: Array(4).fill('timer 500')
		},
		{ spec: 'runs/BlinksOn.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'runs/Paused.spec.js', why: 'again', steps: [], again: [] },
		{
			spec: 'runs/Finished.spec.js',
			why: 'doneStays',
			steps: ['click <button> save > save ok 1', 'click <button> save'],
			never: ['clicks']
		},
		{ spec: 'runs/Grows.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'runs/Asks.spec.js', why: 'ends', steps: [], hangs: true },
		{
			spec: 'runs/AsksLater.spec.js',
			verdict: 'refused',
			why: 'refused: endless: a step with more than 200 choices',
			steps: ['click <button> save']
		},
		{ spec: 'runs/Forever.spec.js', why: 'soon', steps: ['timer 0'] },
		{
			spec: 'runs/Freezes.spec.js',
			verdict: 'refused',
			why: 'refused: endless: a task that goes on after 30000000 steps',
			steps: ['click <button> false']
		},
		{ spec: 'runs/Frame.spec.js', why: 'opens', steps: [], again: [] },
		{
			spec: 'runs/Spins.spec.js',
			verdict: 'refused',
			why: 'refused: endless: a task with more than 100000 jobs',
			steps: ['click <button> false']
		},
		{
			spec: 'runs/Given.spec.js',
			verdict: 'verified',
			why: [],
			assumed: [
				'title is "" or x',
				'load fails with TypeError: bad, or throws boom',
				'save returns an object or a symbol',
				'find returns Error: no',
				'the component is never unmounted',
				'no prop ever changes',
				'nobody presses a key',
				'no more than 1 calls of load are open at once, and longer runs are not covered'
			],
			steps: []
		},
		{
			spec: 'runs/Saves.spec.js',
			assumed: [
				'text is a or b, and can change',
				'the component is never unmounted',
				'nobody clicks',
				'nobody presses a key',
				'no prop changes twice in one task',
				'each timer runs at some time, unless it is stopped'
			],
			why: 'saves',
			steps: ['text is b'],
			again: ['text is a', 'text is b']
		},
		{
			spec: 'runs/Both.spec.js',
			assumed: [
				'save answers 1',
				'the component is never unmounted',
				'the parent does one thing at a time, and nothing between two microtasks',
				'no call is answered in the task that made it',
				'nobody clicks',
				'nobody presses a key',
				'each call of save is answered at some time'
			],
			verdict: 'verified',
			why: [],
			steps: []
		},
		{ spec: 'runs/BothTurns.spec.js', why: 'rests', steps: ['save ok 1', 'save ok 1'], again: ['save ok 1', 'save ok 1'] },
		{ spec: 'runs/BothNot.spec.js', why: 'comes', steps: [], again: [] },
		// Rules cannot disturb each other or the component, and nothing in a spec is dropped without a word.
		{ spec: 'rules/Sorts.spec.js', why: 'sorted', steps: ['click <button> ', 'click <button> 3'] },
		{ spec: 'rules/SortsStep.spec.js', why: 'sorted', steps: ['click <button> ', 'click <button> 3'] },
		{ spec: 'rules/Newest.spec.js', why: 'fine', steps: ['click <button> 5false', 'click <button> 7,5false'], again: [] },
		{ spec: 'rules/Always.spec.js', why: 'small', steps: ['click <button> 0', 'click <button> 1'] },
		{
			spec: 'rules/Chained.spec.js',
			assumed: [
				'save answers 1',
				'the component is never unmounted',
				'the parent does one thing at a time, and nothing between two microtasks',
				'nobody clicks',
				'nobody presses a key',
				'rules for steps say nothing of mounting, nor of a component that is gone unless they read "gone"'
			],
			why: 'slow',
			steps: ['save ok 1 > save ok 1']
		},
		{
			spec: 'rules/Pair.spec.js',
			verdict: 'refused',
			why: 'refused: nothing is left to check, because every way to begin goes beyond what atMost allows',
			steps: []
		},
		{ spec: 'rules/Same.spec.js', why: 'notDone', steps: ['click <button> 1 1'] },
		{
			spec: 'rules/NoAnswer.spec.js',
			verdict: 'refused',
			why: 'TypeError: weak: no answer is declared that save can get',
			steps: []
		},
		{ spec: 'rules/TwoConditions.spec.js', verdict: 'refused', why: 'TypeError: always in two takes one condition', steps: [] },
		// Whether the page shows what follows from the state (DESIGN 10).
		{
			spec: 'stale/Mutated.spec.js',
			why: 'the page is out of date: {#if} in <div> would show something else now',
			steps: ['click <button> a']
		},
		{
			spec: 'stale/Plain.spec.js',
			why: 'the page is out of date: it shows "0" in <p>, and now that would be "1" in <p>',
			steps: ['click <button> clicked']
		},
		{
			spec: 'stale/Parts.spec.js',
			why: [
				'{#if} in <h1> would show something else now',
				'{#each} in <h2> would show something else now',
				'{#each} in <h2> would show something else now',
				'{#key} in <h3> was 1 when it was read, and is 2',
				'the component in <h4> is another one now than when it was read',
				'<svelte:element> in <h5> was "i" when it was read, and is "b"',
				'{@render} in <h6> is another one now than when it was read',
				'{@html} in <pre> was 1 when it was read, and is 2',
				'{#await} in <div> is another one now than when it was read',
				'an attribute in <p> would show something else now',
				'what is bound in <input> was 1 when it was read, and is 2',
				'what is bound in <input> would show something else now',
				'what is bound in <details> was false when it was read, and is true',
				'it shows "1" in <title>, and now that would be "2" in <title>',
				'it shows "1" in <p>, and now that would be "2" in <p>',
				'it shows "1" in <b>, and now that would be "2" in <b>',
				'it shows "1" in <i>, and now that would be "2" in <i>',
				'it shows "1" in <u>, and now that would be "2" in <u>',
				'it shows <p> title="1", and now that would be <p> title="2"',
				'it shows <input> type="number" with the value "1", and now that would be <input> type="number" with the value "2"'
			].map((what) => `the page is out of date: ${what}`),
			steps: ['click <button> change']
		},
		{ spec: 'stale/Kept.spec.js', states: 400, verdict: 'incomplete', why: 'there are more than 400 states', steps: [] },
		{ spec: 'stale/Usual.spec.js', states: 400, verdict: 'incomplete', why: 'there are more than 400 states', steps: [] },
		{ spec: 'stale/Time.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{
			spec: 'stale/Items.spec.js',
			why: [
				'{#each} in <ul> would show something else now',
				'{#each} in <ol> would show something else now',
				'{#each} in <h1> would show something else now',
				'{#each} in <h2> would show something else now',
				'it shows "1" in <p>, and now that would be "2" in <p>'
			].map((what) => `the page is out of date: ${what}`),
			steps: ['click <button> change']
		},
		{ spec: 'stale/Resists.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'stale/Asks.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{
			spec: 'stale/Anew.spec.js',
			states: 200,
			verdict: 'verified',
			why: [],
			steps: []
		},
		{
			spec: 'stale/Once.spec.js',
			why: [
				'the page is out of date: {#each} in <ul> would show something else now',
				'the page is out of date: it shows "1" in <p>, and now that would be "2" in <p>'
			],
			steps: ['click <button> add']
		},
		{
			spec: 'stale/Counts.spec.js',
			assumed: [
				'the component is never unmounted',
				'nobody presses a key',
				'nobody looked whether the page is out of date in states where to read it changes the state'
			],
			verdict: 'verified',
			why: [],
			steps: []
		},
		{
			spec: 'stale/Live.spec.js',
			states: 200,
			verdict: 'verified',
			why: [],
			steps: []
		},
		{ spec: 'stale/Fresh.spec.js', verdict: 'verified', why: [], steps: [] },
		{
			spec: 'small/Broken.spec.js',
			verdict: 'refused',
			why: 'refused: Broken.svelte:7:1 does not compile: Block was left open',
			steps: []
		},
		{ spec: 'small/Fetches.spec.js', states: 400, verdict: 'refused', why: 'refused: network', steps: ['click <button> load'] },
		// What the surroundings can do (DESIGN 6). A spec can say that they never do it, and then the same mistake must be missed.
		{
			spec: 'around/Unmounted.spec.js',
			why: "not caught: TypeError: Cannot read properties of null (reading 'dataset')",
			steps: ['click <button> more > load ok a > unmount', 'timer 0'],
			never: ['unmounts']
		},
		{
			spec: 'around/Changed.spec.js',
			why: 'rightName',
			steps: ['click <button> who is it > user is bob > find ok Ann'],
			never: ['changesProps']
		},
		{
			spec: 'around/InTheCall.spec.js',
			why: "TypeError: Cannot set properties of null (setting 'scrollTop')",
			steps: ['click <button> done > unmount'],
			never: ['actsWhileCalled']
		},
		{
			spec: 'around/Thrown.spec.js',
			why: 'busyOnlyWhileOpen',
			steps: ['click <button> save > throw no room'],
			never: ['actsWhileCalled']
		},
		{ spec: 'around/AtOnce.spec.js', why: 'oneOfBoth', steps: ['click <button> send > send ok sent'], never: ['answersAtOnce'] },
		{
			spec: 'around/Blurred.spec.js',
			why: 'insideWhatIsThere',
			steps: ['press <button> remove', 'release'],
			never: ['otherBrowsers'],
			elsewhere: true
		},
		// What the parent does together, or between two microtasks.
		{ spec: 'parent/BothProps.spec.js', why: 'neverSkipped', steps: ['mount > page is 2 > size is 20'], never: ['changesProps'] },
		{
			spec: 'parent/ThenThrows.spec.js',
			why: 'sameVersion',
			steps: ['click <button> save > version is 2 > throw no room'],
			never: ['actsWhileCalled']
		},
		{
			spec: 'parent/Returns.spec.js',
			why: 'sameUser',
			steps: ['click <button> remove > user is bob > allowed gives true'],
			never: ['actsWhileCalled']
		},
		{
			spec: 'parent/AfterTheCall.spec.js',
			why: "not caught: TypeError: Cannot set properties of null (setting 'scrollTop')",
			steps: ['click <button> done > close ok closed > unmount', 'timer 0'],
			never: ['actsTwice+actsWhileCalled']
		},
		{
			spec: 'parent/AnswerAndChange.spec.js',
			why: 'noted',
			steps: ['click <button> save > save ok true > user is bob'],
			never: ['actsTwice']
		},
		{
			spec: 'parent/Together.spec.js',
			why: 'oneAtATime',
			steps: ['click <button> load', 'click <button> load > load ok a > load ok a'],
			never: ['actsTwice+actsWhileCalled']
		},
		{
			spec: 'parent/LaterCall.spec.js',
			why: 'busyWhileSaving',
			steps: ['click <button> save > load ok a'],
			never: ['actsTwice+actsWhileCalled']
		},
		{
			spec: 'parent/AnswerFirst.spec.js',
			why: 'neverLate',
			steps: ['click <button> load', 'click <button> note > load ok done > user is bob > note gives true'],
			never: ['changesProps']
		},
		{
			spec: 'parent/AfterGone.spec.js',
			why: 'neverSaved',
			steps: ['click <button> load > load ok done > unmount > user is bob > save gives true'],
			never: ['changesProps']
		},
		{
			spec: 'parent/InScript.spec.js',
			why: 'neverChanged',
			steps: ['mount > user is bob > note gives true'],
			never: ['changesProps']
		},
		{ spec: 'parent/Outro.spec.js', why: 'neverLeft', steps: ['mount > unmount'], never: ['unmounts'] },
		// What only the clock of the page brings about.
		{
			spec: 'time/Throws.spec.js',
			why: "TypeError: Cannot set properties of undefined (setting 'scrollTop')",
			steps: ['mount > unmount', 'timer 100'],
			never: ['unmounts']
		},
		{ spec: 'time/Cookie.spec.js', why: 'neverLost', steps: ['timer 3000'] },
		{ spec: 'time/Measured.spec.js', why: 'neverSlow', steps: ['timer 1500', 'timer 1500'], missed: ['seen'] },
		// The place next to the only thing in an element, and what Chrome has no place for that could be clicked.
		{ spec: 'mouse/Picture.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'mouse/Dragged.spec.js',
			why: 'neverDragged',
			steps: ['timer 0', 'move <img> ', 'press', 'move the page']
		},
		{
			spec: 'mouse/Stuck.spec.js',
			why: 'neverStuck',
			steps: ['timer 0', 'timer 0', 'move <img> ', 'press', 'move the page', 'release', 'move <img> ', 'press']
		},
		{
			spec: 'mouse/Reopens.spec.js',
			why: 'opensForDismissed',
			steps: ['move <div> Info', 'move <button> Close', 'press', 'release']
		},
		{
			spec: 'mouse/UnderCover.spec.js',
			why: 'movesFirst',
			steps: ['move <button> cover', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/EarlyEnter.spec.js',
			why: 'waitsForTheFade',
			steps: ['move <button> cover', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/NextRow.spec.js',
			why: 'movesFirst',
			steps: ['move <button> x', 'press', 'release', 'timer 15 > finds <button> x']
		},
		{
			spec: 'mouse/HoverCount.spec.js',
			why: 'atMostOne',
			steps: ['move <button> Info', 'move <span> Help', 'timer 15 > finds <span> Help']
		},
		{ spec: 'mouse/HelpStays.spec.js', why: 'helpNeedsButton', steps: ['move <button> Close', 'press', 'release'] },
		{
			spec: 'mouse/Grows.spec.js',
			why: 'movesFirst',
			steps: ['move <button> card', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/SmallUnder.spec.js',
			why: 'movesFirst',
			steps: ['move <div> ', 'press', 'release', 'timer 15 > finds <button> ']
		},
		{
			spec: 'mouse/LongText.spec.js',
			why: 'movesFirst',
			steps: ['move <div> a long text that is much wider than its…', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/RowRemoved.spec.js',
			why: 'hotIsThere',
			steps: ['move <li> a', 'move <button> x', 'press', 'release']
		},
		{
			spec: 'mouse/TwoWaysOut.spec.js',
			why: 'notHeld',
			steps: ['timer 500', 'timer 500', 'move <button> Saved', 'timer 500', 'timer 3 > finds <div> ']
		},
		// Nothing leaves the page here for good, and the browser looks again all the same.
		{
			spec: 'mouse/SkippedCard.spec.js',
			why: 'movesFirst',
			steps: ['move <button> card', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/ClearCard.spec.js',
			why: 'movesFirst',
			steps: ['move <button> card', 'press', 'release', 'press > finds <button> under']
		},
		{
			spec: 'mouse/InertCard.spec.js',
			why: 'movesFirst',
			steps: ['move <button> card', 'press', 'release', 'press > finds <button> under']
		},
		{ spec: 'mouse/HotCard.spec.js', verdict: 'verified', why: [], steps: [] },
		{
			spec: 'mouse/ClearByRule.spec.js',
			why: 'quiet',
			steps: [
				'move <button> card',
				'press',
				'release',
				'timer 15',
				'timer 16',
				'timer 269',
				'timer 3 > finds <button> under',
				'timer 500'
			]
		},
		{
			spec: 'mouse/ClearAndTold.spec.js',
			why: 'quiet',
			steps: ['move <button> card', 'press', 'release', 'timer 15 > finds <button> under', 'timer 500']
		},
		{
			spec: 'mouse/ClearThenGone.spec.js',
			why: 'quiet',
			steps: [
				'move <button> card',
				'press',
				'release',
				'timer 15',
				'timer 16',
				'timer 269',
				'timer 3 > finds <button> under',
				'timer 500'
			]
		},
		{
			spec: 'mouse/HiddenCard.spec.js',
			why: 'movesFirst',
			steps: ['move <button> card', 'press', 'release', 'timer 15 > finds <button> under']
		},
		{
			spec: 'mouse/ShutDialog.spec.js',
			why: 'movesFirst',
			steps: ['move <button> Close', 'press', 'release', 'timer 0 > finds <button> under']
		},
		{
			spec: 'mouse/SortedRows.spec.js',
			why: 'leavesByMoving',
			steps: ['move <button> a', 'press', 'release', 'timer 15 > finds <button> b']
		},
		{
			spec: 'mouse/PressedRows.spec.js',
			why: 'byMoving',
			steps: ['move <button> a', 'press', 'timer 15 > finds <button> b']
		},
		// What Chrome had under the mouse is not all that can be there. In the first three it can be the button.
		{
			spec: 'mouse/LeavesAtOnce.spec.js',
			verdict: 'refused',
			why: 'refused: layout: this breaks movesFirst, but Chrome had something else under the mouse',
			steps: ['move <button> card', 'timer 15 > finds <button> u']
		},
		{
			spec: 'mouse/Unfolds.spec.js',
			verdict: 'refused',
			why: 'refused: layout: this breaks movesFirst, but Chrome had something else under the mouse',
			steps: ['move <div> ', 'press', 'release', 'timer 15 > finds <button> second']
		},
		{
			spec: 'mouse/BesideItself.spec.js',
			verdict: 'refused',
			why: 'refused: layout: this breaks movesFirst, but Chrome had something else under the mouse',
			steps: ['move <div> ', 'press', 'release', 'timer 15 > finds <button> u']
		},
		{
			spec: 'mouse/LowInModal.spec.js',
			why: 'movesFirst',
			steps: ['move <div> ', 'press', 'release', 'timer 15 > finds <button> u']
		},
		{
			spec: 'mouse/FoundAtLast.spec.js',
			verdict: 'refused',
			why: 'refused: layout: this breaks found, but Chrome had something else under the mouse',
			steps: ['move <button> cover', 'press', 'release', 'timer 15'],
			again: []
		},
		{ spec: 'mouse/Tooltip.spec.js', verdict: 'verified', why: [], steps: [] },
		{ spec: 'mouse/Backdrop.spec.js', why: 'neverLost', steps: ['click <div> unsaved text'], never: ['clicks'] },
		{ spec: 'mouse/Covered.spec.js', why: 'neverClicked', steps: ['click <button> free'], never: ['clicks+keys'] },
		// Clicks that Svelte does not deliver by itself.
		{ spec: 'mouse/Later.spec.js', why: 'neverPaid', steps: ['click <button> next', 'click <button> pay'], never: ['clicks'] },
		{ spec: 'mouse/Checked.spec.js', why: 'neverPaid', steps: ['click <input> ', 'click <button> pay'], never: ['clicks'] },
		{ spec: 'mouse/Opened.spec.js', why: 'neverPaid', steps: ['click <button> open', 'click <button> pay'], never: ['clicks'] },
		{ spec: 'mouse/Room.spec.js', why: 'neverAll', steps: Array(5).fill('click <div> x'), never: ['clicks'] },
		{
			spec: 'mouse/Popover.spec.js',
			why: 'neverPaid',
			steps: ['click <button> accept', 'click <button> pay'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Under.spec.js',
			why: 'neverPaid',
			steps: ['move <div> ', 'press > finds <button> pay', 'release'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Sheet.spec.js',
			why: 'neverPaid',
			steps: ['timer 100', 'click <button> pay'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Slides.spec.js',
			why: 'neverPaid',
			steps: ['timer 15', 'timer 112', 'click <button> pay'],
			never: ['clicks']
		},
		{ spec: 'mouse/Loses.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{ spec: 'mouse/Within.spec.js', why: 'neverPaid', steps: ['click <input> ', 'click <button> pay'], never: ['clicks'] },
		{
			spec: 'mouse/Alone.spec.js',
			why: 'neverAll',
			steps: ['click <div> x', 'click <div> ', 'click <div> ', 'click <div> '],
			never: ['clicks']
		},
		{ spec: 'mouse/Bars.spec.js', verdict: 'verified', why: [], steps: [] },
		{
			spec: 'mouse/Empty.spec.js',
			why: 'neverAll',
			steps: ['span', 'th', 'li', 'i', 'section', 'h1', 'pre'].map((name) => `click <${name}> `),
			never: ['clicks']
		},
		{
			spec: 'mouse/Beside.spec.js',
			why: 'neverAll',
			steps: ['<section> short', '<article> at the left', '<main> round', '<header> above', '<footer> moved'].map(
				(on) => `click ${on}`
			),
			never: ['clicks']
		},
		{
			spec: 'mouse/BesideBody.spec.js',
			why: 'neverTwice',
			steps: ['click <button> in the layer', 'click <button> in the layer'],
			never: ['clicks+keys']
		},
		{ spec: 'mouse/OnWindow.spec.js', why: 'neverClicked', steps: ['click <p> text'], never: ['clicks'] },
		{ spec: 'mouse/Before.spec.js', why: 'neverClicked', steps: ['click <p> text'], never: ['clicks'] },
		// What a mouse can do besides whole clicks.
		{ spec: 'mouse/Active.spec.js', why: 'neverFound', steps: ['press <div> a', 'next ok now'], never: ['clicks'] },
		{ spec: 'mouse/Capture.spec.js', why: 'neverFound', steps: ['move <div> a', 'press', 'next ok now'], never: ['clicks'] },
		{
			spec: 'mouse/Dropped.spec.js',
			why: 'neverFound',
			steps: ['press <button> a', 'release <button> b'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Handle.spec.js',
			why: 'neverFound',
			steps: ['move <p> a', 'press', 'move <div> a b', 'next ok now', 'release']
		},
		{ spec: 'mouse/Taken.spec.js', why: 'neverAfter', steps: ['press <input> ', 'release', 'press <button> take'] },
		{ spec: 'mouse/Leave.spec.js', why: 'neverFound', steps: ['move <button> a', 'move <div> ab'], never: ['clicks'] },
		{ spec: 'mouse/Shadow.spec.js', why: 'neverFound', steps: ['press <button> b', 'release'], never: ['clicks'] },
		{
			spec: 'mouse/Swap.spec.js',
			why: 'neverFound',
			steps: ['press <button> a', 'next ok now', 'release <button> b'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Modal.spec.js',
			why: 'neverFound',
			steps: ['press <main> ax', 'next ok now', 'release beside the dialog'],
			never: ['clicks']
		},
		// The keyboard.
		{
			spec: 'keys/SpaceHeld.spec.js',
			why: 'doneOnceDown',
			steps: ['click <button> go', '  in <button> go']
		},
		{
			spec: 'keys/Typed.spec.js',
			why: 'neverBack',
			steps: ['click <input> ', 'a in <input>', 'b in <input> > find 1 ok found > find ok found'],
			never: ['keys']
		},
		{ spec: 'keys/Entered.spec.js', why: 'hasName', steps: ['click <input> ', 'Enter in <input>'], never: ['keys'] },
		{
			spec: 'keys/Chosen.spec.js',
			why: 'hasPrice',
			steps: ['press <select> smalllargehuge', 'release', 'choose huge'],
			never: ['keys']
		},
		{
			spec: 'keys/Shortcut.spec.js',
			why: 'openWhileSaving',
			steps: ['click <button> save', 'Escape in <button> save'],
			never: ['keys']
		},
		{
			spec: 'keys/LetGo.spec.js',
			why: 'downOnlyWhileThere',
			steps: ['click <button> hold', 'Tab in <button> hold', 'next ok now'],
			never: ['keys']
		},
		{
			spec: 'keys/Left.spec.js',
			why: 'neverWrong',
			steps: ['click <input> ', 'a in <input>', 'click <div> '],
			never: ['keys']
		},
		// Here the first half of a click takes the button away. A search that does not see that finds a mistake that is none.
		{
			spec: 'keys/Clicked.spec.js',
			why: 'neverTwice',
			steps: ['press <button> save', 'release', 'Enter in <button> save'],
			never: ['keys']
		},
		{ spec: 'keys/Held.spec.js', why: 'neverAgain', steps: ['F2 in the page', 'repeat F2'], never: ['keys'] },
		{
			spec: 'keys/Swallowed.spec.js',
			states: 3000,
			verdict: 'incomplete',
			why: 'not everything was tried that the page depends on',
			steps: []
		},
		// What a person leaves behind is no part of a state until somebody looks (DESIGN 6). With WITHOUT=seen the engine does not
		// notice that somebody does, and then it must miss what is wrong.
		{ spec: 'left/Loaded.spec.js', why: 'neverEarly', steps: ['click <button> look'], missed: ['seen'] },
		{ spec: 'left/LoadHeard.spec.js', why: 'neverLate', steps: ['click <button> go', 'timer 0'], missed: ['seen'] },
		{ spec: 'left/Focused.spec.js', why: 'neverFocused', steps: ['click <button> a', 'next ok now'], missed: ['seen'] },
		{ spec: 'left/Selected.spec.js', why: 'neverSelected', steps: ['press <p> text', 'next ok now'], missed: ['seen'] },
		{ spec: 'left/Hovered.spec.js', why: 'neverHovered', steps: ['move <button> a', 'next ok now'], missed: ['seen'] },
		{
			spec: 'left/Held.spec.js',
			why: 'neverHeld',
			steps: ['mount > next ok now', 'press <div> a', 'next ok now'],
			missed: ['seen']
		},
		// Numbers that only grow (DESIGN 7.2). Every step is done a second time with gaps that are said not to matter made larger,
		// and has to lead to the same state. That has to notice each rule that is left out.
		{ spec: 'counts/Gap.spec.js', verdict: 'verified', why: [], steps: [], noticed: ['gaps'] },
		{ spec: 'counts/Offset.spec.js', verdict: 'verified', why: [], steps: [], noticed: ['offsets', 'groups', 'restarts'] },
		{ spec: 'counts/Literal.spec.js', verdict: 'verified', why: [], steps: [], noticed: ['zero'] },
		{ spec: 'counts/Shown.spec.js', verdict: 'verified', why: [], steps: [], noticed: ['exact'] },
		{ spec: 'counts/Late.spec.js', verdict: 'verified', why: [], steps: [], noticed: ['gaps'] },
		{ spec: 'counts/Apart.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'counts/Meet.spec.js',
			states: 150,
			verdict: 'incomplete',
			why: 'there are more than 150 states',
			steps: [],
			noticed: ['apart']
		},
		// What nothing that is left can read is no part of a state. If it is read after all, that is refused.
		{ spec: 'counts/Unread.spec.js', verdict: 'verified', why: [], steps: [], endless: ['unread'] },
		{ spec: 'counts/Kept.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'counts/Rows.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'counts/First.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'counts/Ids.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'time/Steps.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'mouse/Box.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'mouse/Links.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'mouse/Resets.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'mouse/Agree.spec.js', why: 'neverTold', steps: ['click <label> I agree'] },
		{
			spec: 'stale/Said.spec.js',
			why: 'the page is out of date: it shows nothing in <p>, and now that would be "Saved" in <p>',
			steps: ['click <button> save > save ok undefined']
		},
		{ spec: 'time/Later.spec.js', why: 'limitFirst', steps: ['click <button> go', 'timer 15', 'timer 85', 'timer 200'] },
		{
			spec: 'counts/Told.spec.js',
			why: 'Error: nothing left after 9e3779b9-e17d-45ac-82fb-8d76a6435c38',
			steps: ['click <button> add', 'click <button> remove']
		},
		{
			spec: 'time/StepsFirst.spec.js',
			why: 'neverEarly',
			steps: ['click <button> go', 'timer 15', 'timer 85', 'timer 200', 'timer 0']
		},
		{ spec: 'mouse/Folded.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'counts/Seen.spec.js',
			why: 'neverFound',
			steps: ['click <button> next', 'click <button> next', 'click <button> next', 'click <button> next']
		},
		{ spec: 'time/Message.spec.js', why: 'neverLate', steps: ['click <button> go', 'timer 0', 'timer 0'], late: true },
		{
			spec: 'time/Chance.spec.js',
			verdict: 'incomplete',
			why: [unheard],
			steps: [],
			missed: ['what Math.random gives: only some numbers were tried']
		},
		// The clock is turned back while nobody looks at it, and animations with it.
		{ spec: 'time/Filled.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'time/Flashes.spec.js',
			states: 100,
			verdict: 'incomplete',
			why: 'there are more than 100 states',
			steps: [],
			never: ['hurries']
		},
		{ spec: 'keys/Dialog.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'keys/Stays.spec.js', why: 'neverShut', steps: ['click <button> open', 'Escape in the page', 'Escape in the page'] },
		{ spec: 'keys/Watchers.spec.js', why: 'neverBoth', steps: ['timer 20', 'timer 20', 'Escape in the page'] },
		{
			spec: 'keys/Groups.spec.js',
			why: 'neverOne',
			steps: ['click <button> go', 'timer 15', 'timer 5', 'timer 0', 'timer 20', 'Escape in the page']
		},
		{ spec: 'keys/Choice.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'time/Sooner.spec.js',
			why: 'neverTwice',
			steps: ['timer 15', 'click <button> 0', 'click <button> 1'],
			never: ['interrupts']
		},
		{
			spec: 'time/Moved.spec.js',
			why: 'neverOver',
			steps: ['timer 15', 'timer 32', 'timer 16', 'timer 37', 'timer 100', 'click <button> move after 12']
		},
		{
			spec: 'time/Longer.spec.js',
			why: 'neverOver',
			steps: ['timer 15', 'timer 32', 'timer 3', 'timer 13', 'timer 37', 'timer 50', 'timer 50', 'click <button> longer after 28']
		},
		{ spec: 'counts/Asked.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		// How many states there are says whether a rule leaves out too much.
		{ spec: 'time/Fades.spec.js', exactly: 18, verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'mouse/FadesAway.spec.js',
			why: 'quiet',
			steps: ['move <button> card', 'press', 'release', 'timer 15', 'timer 16', 'timer 192', 'press > finds <button> under']
		},
		{
			spec: 'time/EndOfFade.spec.js',
			exactly: 16,
			why: 'stays',
			steps: ['click <button> Close', 'timer 15', 'timer 16', 'timer 192']
		},
		{ spec: 'screen/BothSizes.spec.js', why: 'hasMenu', steps: ['screen 768', 'timer 0'], on: { width: 1280 } },
		{
			spec: 'screen/DrawerStays.spec.js',
			late: true,
			why: 'canClose',
			steps: ['screen 799', 'timer 0', 'screen 1280', 'click <button> Menu', 'timer 0']
		},
		{ spec: 'screen/Drawer.spec.js', verdict: 'verified', why: [], steps: [], screens: 2, noticed: [] },
		{
			spec: 'screen/Calm.spec.js',
			why: 'tellsClosed',
			steps: ['click <button> Close'],
			on: { 'prefers-reduced-motion': 'reduce' }
		},
		{ spec: 'screen/Looks.spec.js', verdict: 'verified', why: [], steps: [], screens: 1, exactly: 6, noticed: [] },
		{ spec: 'screen/Hidden.spec.js', why: 'once', steps: ['click <button> two'], on: { width: 600 } },
		{
			spec: 'screen/Measures.spec.js',
			why: 'fresh',
			steps: ['screen 390', 'timer 0'],
			assumed: [
				'the component is never unmounted',
				'nobody presses a key',
				"the window's width is 390 or 1280 pixels",
				"the window's height is 400 or 720 pixels"
			]
		},
		{ spec: 'screen/AddressBar.spec.js', late: true, why: 'stays', steps: ['screen 400', 'click <button> Menu', 'timer 0'] },
		{ spec: 'screen/Turned.spec.js', why: 'oneByOne', steps: ['screen 390 400', 'timer 0'] },
		{ spec: 'screen/FromSvelte.spec.js', verdict: 'verified', why: [], steps: [], screens: 8, noticed: [] },
		{ spec: 'mouse/Layers.spec.js', why: 'never', steps: ['click <button> More'] },
		{ spec: 'mouse/LayersTurned.spec.js', why: 'never', steps: ['click <button> More'] },
		{
			spec: 'mouse/HoverMenu.spec.js',
			why: 'never',
			steps: ['move <div> MenuDelete', 'move <button> Delete', 'press', 'release']
		},
		{
			spec: 'time/Undo.spec.js',
			why: 'alone',
			steps: ['click <button> Delete', 'timer 15', 'click <button> Save after 2928', 'timer 16', 'timer 984', 'timer 1057']
		},
		{
			spec: 'time/Chain.spec.js',
			why: 'before',
			steps: [
				'click <button> Start',
				'timer 15',
				'click <button> Begin after 48',
				'timer 16',
				'timer 21',
				'timer 200',
				'timer 13'
			]
		},
		{
			spec: 'time/Ticks.spec.js',
			why: 'two',
			steps: ['click <button> Begin after 944', 'timer 15', 'timer 41', 'timer 1000', 'timer 1000', 'timer 444']
		},
		{ spec: 'time/HalfWay.spec.js', why: 'whole', steps: ['click <button> Go', 'timer 15', 'timer 16', 'timer 69'] },
		{ spec: 'time/Countdown.spec.js', exactly: 26, verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'time/LastSecond.spec.js',
			why: 'seen',
			steps: ['click <button> 3', 'timer 15', 'timer 985', 'timer 1000', 'timer 1000', 'timer 0']
		},
		{ spec: 'time/FrameFirst.spec.js', why: 'inOrder', steps: ['timer 0', 'timer 10'] },
		{
			spec: 'time/NearlyDue.spec.js',
			why: 'ready',
			steps: ['click <button> Go', 'timer 10', 'timer 10', 'timer 10', 'timer 10']
		},
		{
			spec: 'time/NoTime.spec.js',
			why: 'quick',
			steps: [
				'click <button> Go',
				'timer 0',
				'timer 0',
				'timer 0',
				'timer 0',
				'timer 0',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 0',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4',
				'timer 4'
			]
		},
		{ spec: 'mouse/StillHidden.spec.js', why: 'focused', steps: ['click <button> Open'] },
		{ spec: 'mouse/LeavesLater.spec.js', exactly: 74, verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'mouse/FoldsUp.spec.js',
			verdict: 'refused',
			why: ['refused: CSS transitions of content-visibility'],
			steps: ['click <summary> More'],
			noticed: []
		},
		{ spec: 'time/Spinner.spec.js', exactly: 16, verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'time/FromStart.spec.js', why: 'apart', steps: ['click <button> Save after 2944', 'timer 15', 'timer 2041'] },
		{
			spec: 'time/TwoLimits.spec.js',
			why: 'late',
			steps: [
				'click <button> Start',
				'timer 15',
				'click <button> Go after 1424',
				'timer 16',
				'timer 2545',
				'timer 439',
				'click <button> Finish',
				'timer 8',
				'timer 492'
			]
		},
		{
			spec: 'mouse/PopsIn.spec.js',
			why: 'never',
			steps: ['click <button> Open', 'timer 15', 'timer 16', 'click <button> Delete']
		},
		{ spec: 'mouse/FadesOut.spec.js', why: 'inTime', steps: ['click <button> Close', 'timer 15', 'click <button> Save'] },
		{ spec: 'screen/Before.spec.js', late: true, why: 'same', steps: ['screen 390', 'click <button> Measure'] },
		{
			spec: 'mouse/Uncovered.spec.js',
			verdict: 'refused',
			why: 'refused: layout: this breaks never, but Chrome had something else under the mouse',
			steps: ['timer 15', 'click <button> Buy']
		},
		{ spec: 'screen/Lock.spec.js', verdict: 'verified', why: [], steps: [], screens: 1, noticed: [] },
		{ spec: 'time/OwnText.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'mouse/PulledCard.spec.js',
			why: 'stays',
			steps: ['move <button> card', 'press', 'move <button> card']
		},
		{ spec: 'time/Told.spec.js', exactly: 23, verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'time/Scrolls.spec.js',
			verdict: 'refused',
			why: 'refused: layout',
			steps: ['timer 0', 'timer 100', 'timer 0', 'timer 11', 'timer 0', 'timer 16']
		},
		{ spec: 'time/Spins.spec.js', why: 'neverClicked', steps: ['click <button> click'] },
		{ spec: 'time/Loops.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'time/Between.spec.js',
			why: 'fine',
			late: true,
			steps: ['click <button> go', 'timer 15', 'click <button> go']
		},
		{
			spec: 'time/Untold.spec.js',
			why: 'fine',
			late: true,
			steps: ['timer 15', 'click <button> stop', 'click <button> stop']
		},
		{
			spec: 'time/Clocks.spec.js',
			why: 'fine',
			steps: ['timer 50', 'timer 50', 'timer 50', 'timer 50', 'click <button> 4']
		},
		{
			spec: 'time/Slower.spec.js',
			why: 'fine',
			elsewhere: true,
			steps: ['timer 15', 'timer 32', 'click <button> slower']
		},
		{ spec: 'keys/Shut.spec.js', why: 'fine', late: true, steps: ['press <button> close', 'release', 'click <button> close'] },
		{ spec: 'time/Asks.spec.js', exactly: 11, verdict: 'incomplete', why: unheard, steps: [] },
		{ spec: 'counts/Debounce.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'time/Comes.spec.js', verdict: 'verified', why: [], steps: [], noticed: [], forged: ['click', 0, 160] },
		{ spec: 'mouse/Slotted.spec.js', why: 'fine', steps: ['press <button> take'] },
		{ spec: 'mouse/Sorted.spec.js', why: 'fine', steps: ['press <button> b'] },
		{ spec: 'mouse/Follows.spec.js', why: 'fine', steps: ['press <button> b', 'release'] },
		{
			spec: 'guide/Search.spec.ts',
			why: 'showsWhatWasTyped',
			steps: ['click <input> ', 'a in <input> search', 'b in <input> search > find 1 ok found > find ok found']
		},
		{
			spec: 'guide/Feedback.spec.ts',
			why: 'neverLosesText',
			steps: ['click <textarea> ', 'a in <textarea> feedback', 'click <div> Send']
		},
		{
			spec: 'guide/Comments.spec.ts',
			why: "not caught: TypeError: Cannot set properties of null (setting 'scrollTop')",
			steps: ['click <button> Load comments > load ok ["Hello"] > unmount', 'timer 0']
		},
		{ spec: 'checkout/Fixed.spec.ts', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'guide/CheckoutWithoutRule.spec.ts', exactly: 856, verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'small/Pasted.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		// Time that passes with no timer waiting for it.
		{
			spec: 'clock/Twice.spec.js',
			why: 'sentOnce',
			steps: ['click <button> send > send gives true', 'wait 501', 'click <button> send > send gives true']
		},
		{ spec: 'clock/Session.spec.js', why: 'neverExpires', steps: ['wait 3600000', 'click <button> save'] },
		{ spec: 'clock/Once.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{ spec: 'clock/Still.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{
			spec: 'clock/Active.spec.js',
			why: 'neverRefused',
			steps: ['press <button> save', 'release', 'wait 3600000', 'save ok true']
		},
		{
			spec: 'small/Ghostly.spec.js',
			verdict: 'refused',
			why: 'refused: ghost.snet: the ghost of the spec has no such variable',
			steps: []
		},
		{ spec: 'small/Older.spec.js', why: 'small', steps: ['click <button> 1', 'click <button> 3'] },
		{ spec: 'clock/ByTime.spec.js', why: 'neverLate', steps: ['timer 15', 'wait 1001', 'click <button> look'] },
		{ spec: 'clock/ByStyle.spec.js', why: 'neverLate', steps: ['timer 15', 'wait 1001', 'click <button> look'] },
		{ spec: 'clock/ByWritten.spec.js', why: 'neverLate', steps: ['timer 15', 'wait 1001', 'click <button> look'] },
		{ spec: 'clock/ByTiming.spec.js', why: 'neverLate', steps: ['timer 15', 'wait 1001', 'click <button> look'] },
		{ spec: 'small/Away.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{ spec: 'small/Shared.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'small/Typed.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'small/Hidden.spec.js', verdict: 'incomplete', why: unheard, steps: [] },
		{
			spec: 'small/Misspelled.spec.js',
			verdict: 'refused',
			why: 'refused: state.expierd: the component has no such variable',
			steps: []
		},
		{ spec: 'small/NoProp.spec.js', verdict: 'refused', why: 'TypeError: the component has no prop sent', steps: [] },
		{ spec: 'mouse/Emptied.spec.js', why: 'fine', steps: ['press <button> take'] },
		{ spec: 'runs/Resets.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'counts/Middle.spec.js', verdict: 'verified', why: [], steps: [], noticed: [] },
		{ spec: 'counts/Zero.spec.js', why: 'neverFound', steps: ['mount > next ok up'] }
	];
/** Every state was seen, and nothing is wrong. */
const ends = (got) => got?.verdict === 'verified' || got?.why[0] === unheard;
const codes = { verified: 0, violated: 1, refused: 2, incomplete: 3, fault: 4 };
const say = (s) =>
	(({
		mount: () => 'mount',
		unmount: () => 'unmount',
		change: () => `${s.prop} is ${s.value}`,
		answer: () => `${s.to} ${s.open ? `${s.open} ` : ''}${s.how} ${s.value}`,
		return: () => `${s.to} gives ${s.value}`,
		throw: () => `throw ${s.value}`,
		timer: () => `timer ${s.wait}`,
		key: () => `${s.key} in ${s.on}`,
		repeat: () => `repeat ${s.key}`,
		choose: () => `choose ${s.value}`,
		wait: () => `wait ${s.wait}`,
		screen: () => `screen ${Object.values(s.set).join(' ')}`
	})[s.do]?.() ?? [s.do, s.on].filter(Boolean).join(' ')) + (s.later ? ` after ${s.later}` : '');
const say_all = (s) => [s, ...(s.chosen ?? [])].map(say).join(' > ');

/** With another Svelte than the one that the list was made with, the same is found, but not in the same order or number of states. */
const { version } = JSON.parse(readFileSync(join(examples, 'node_modules/svelte/package.json'), 'utf8')),
	is_other = version !== tested.last,
	same_everywhere = ['verdict', 'exit code', 'reason', 'in Chrome', 'in Chrome without the last step'];
if (is_other) console.log(`Svelte ${version}`);
if (!process.env.CHROME) throw new Error('CHROME does not name a browser');
const { values, positionals: names } = parseArgs({
	allowPositionals: true,
	options: { part: { type: 'string', default: '0/1' } }
});
const [part, parts] = /^\d+\/[1-9]\d*$/.test(values.part) ? values.part.split('/').map(Number) : [];
if (!(part < parts)) throw new Error(`--part is as 0/3, and not ${values.part}`);
let failed = 0;
const check = (name, problems) => {
	if (problems.length) failed++;
	console.log(`${problems.length ? 'WRONG' : 'right'}  ${name}${problems.map((p) => `\n       ${p}`).join('')}`);
};
async function run(want, more, spec = join(examples, want.spec)) {
	const { stdout, stderr, status } = await new Promise((done) => {
		const child = execFile(
			process.execPath,
			[join(import.meta.dirname, '../../cli/svelte-tla.mjs'), 'check', spec, '--json', '--states', `${want.states ?? 20000}`],
			{ maxBuffer: 1 << 28, env: { ...process.env, WITHOUT: '', ...more } },
			(_, stdout, stderr) => done({ stdout, stderr, status: child.exitCode })
		);
	});
	try {
		return { got: JSON.parse(stdout), status, stderr };
	} catch {
		return { status, stderr: stderr || stdout };
	}
}
/** The same search, where the spec says that something never happens. */
async function run_without(want, never) {
	const file = join(examples, want.spec),
		other = file.replace('.spec.', `.${never}.spec.`),
		text = readFileSync(file, 'utf8'),
		// Some specs already say so of something else.
		before = /never: \[([^\]]*)\],?/.exec(text),
		list = JSON.stringify([...(before?.[1].match(/\w+/g) ?? []), ...never.split('+')]),
		changed = text.replace(before?.[0] ?? '', '').replace(/(export default spec\(\w+, \{)/, `$1 never: ${list},`);
	writeFileSync(other, changed);
	try {
		return (await run(want, {}, other)).got;
	} finally {
		rmSync(other);
	}
}
async function check_one(want) {
	want.verdict ??= 'violated';
	const doubt = want.noticed !== undefined,
		{ got, status, stderr } = await run(want, { DOUBT: doubt ? '1' : '' });
	if (!got) {
		check(want.spec, [stderr]);
		return;
	}
	const steps = got.steps.filter((s) => s.do !== 'mount' || s.chosen).map(say_all),
		problems = [];
	const compare = (what, a, b) => {
		if (is_other && !same_everywhere.includes(what)) return;
		if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${what}: ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
	};
	compare('verdict', got.verdict, want.verdict);
	compare('exit code', status, codes[want.verdict]);
	compare('reason', got.why, [want.why].flat());
	if (want.asked !== undefined) compare('what was asked', got.asked, want.asked);
	compare('steps', steps, want.steps);
	if (want.on !== undefined) compare('screen', got.screen, want.on);
	if (want.screens !== undefined) compare('screens', got.screens, want.screens);
	if (want.exactly !== undefined) compare('states', got.states, want.exactly);
	compare('again', got.stops ? [] : got.again.length ? got.again.map(say_all) : undefined, want.again);
	if (want.assumed) compare('assumed', got.assumed, want.assumed);
	compare('hangs', got.hangs === true, want.hangs === true);
	if (want.elsewhere) compare('in Chrome', got.replay, undefined);
	else if (got.not_played && process.platform === 'darwin') console.log(`       ${want.spec}: ${got.not_played}`);
	else if (want.verdict === 'violated') {
		compare('in Chrome', got.replay?.same, true);
		// The Macs of the automatic tests have no graphics card, and there frames are really late. What is found has to be the same.
		if (process.platform === 'darwin' && got.replay?.late && !want.late)
			console.log(`       ${want.spec}: the frames of this Mac are late`);
		else compare('only with late frames', got.replay?.late === true, want.late === true);
		// Chrome only counts as a witness if it says no when a step is missing. Timers that
		// are due run by themselves there, and it looks by itself at what is under the mouse.
		const by_itself = (s) => (s.do === 'timer' && !(s.wait > 0)) || s.log?.some((x) => x.do === 'finds'),
			last = got.steps.findLastIndex((s) => !by_itself(s)),
			spec = join(examples, want.spec),
			less =
				last > 0 &&
				want.again === undefined &&
				(await replay({ root: dirname(spec), spec }, { ...got, steps: got.steps.slice(0, last) }, process.env.CHROME));
		if (less) compare('in Chrome without the last step', less.same, false);
	}
	if (want.forged) {
		// As if the engine had forgotten a frame. The replay does not hold that of the browser back for so long.
		const spec = join(examples, want.spec),
			steps = [{ do: 'mount', after: 1, with: [] }];
		for (const x of want.forged)
			steps.push(
				typeof x === 'number'
					? { do: 'timer', wait: x, own: true, frame: false }
					: { do: x, on: '<button>', at: '0 0', page: '{}' }
			);
		const said = await replay({ root: dirname(spec), spec }, { why: ['fine'], steps }, process.env.CHROME);
		compare('with a frame missing', said.same, false);
	}
	for (const never of want.never ?? []) {
		const other = await run_without(want, never);
		compare(`if never ${never}`, ends(other), true);
		compare(
			`what never ${never} assumes`,
			other?.assumed.some((x) => !got.assumed.includes(x)),
			true
		);
	}
	for (const rule of want.missed ?? []) compare(`without ${rule}`, ends((await run(want, { WITHOUT: rule })).got), true);
	for (const rule of want.endless ?? []) {
		const other = (await run({ ...want, states: 100 }, { WITHOUT: rule })).got;
		compare(`without ${rule}`, other?.why, ['there are more than 100 states']);
	}
	for (const rule of want.noticed ?? [])
		compare(`without ${rule}`, / leads to two states$/.test((await run(want, { DOUBT: '1', WITHOUT: rule })).got?.why[0]), true);
	check(`${want.spec}: ${got.verdict}, ${got.states} states`, problems);
}
const todo = wanted
	.filter(({ spec }) => names.length === 0 || names.some((n) => spec.includes(n)))
	.filter((_, i) => i % parts === part);
if (todo.length === 0) throw new Error('nothing to check');
await Promise.all(
	Array.from({ length: Number(process.env.WORKERS ?? availableParallelism()) }, async () => {
		while (todo.length > 0) await check_one(todo.shift());
	})
);
process.exit(failed ? 1 : 0);
