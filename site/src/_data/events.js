// The events that a check brings about. site.test.mjs compares them with the engine, so that this page and the engine say the same.
export default {
	tried: [
		{ kind: 'Mouse', names: ['click', 'mousedown', 'mouseup', 'mousemove', 'mouseover', 'mouseout', 'mouseenter', 'mouseleave'] },
		{
			kind: 'Pointer',
			names: [
				'pointerdown',
				'pointerup',
				'pointermove',
				'pointerrawupdate',
				'pointerover',
				'pointerout',
				'pointerenter',
				'pointerleave',
				'gotpointercapture',
				'lostpointercapture'
			]
		},
		{ kind: 'Keyboard', names: ['keydown', 'keypress', 'keyup'] },
		{ kind: 'Fields and forms', names: ['input', 'beforeinput', 'change', 'submit', 'reset'] },
		{ kind: 'Focus', names: ['focus', 'blur', 'focusin', 'focusout'] },
		{ kind: 'Dialogs, details and popovers', names: ['toggle', 'beforetoggle', 'cancel', 'close'] }
	],
	/** What Svelte itself sends for transitions. */
	svelte: ['introstart', 'introend', 'outrostart', 'outroend'],
	/** Examples of what is not tried. */
	missing: [
		{
			kind: 'Mouse and touch',
			names: ['dblclick', 'contextmenu', 'auxclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'pointercancel']
		},
		{ kind: 'Drag and drop', names: ['dragstart', 'drag', 'dragenter', 'dragover', 'dragleave', 'drop', 'dragend'] },
		{ kind: 'Clipboard and selection', names: ['copy', 'cut', 'paste', 'select', 'selectionchange'] },
		{ kind: 'Typing with an input method', names: ['compositionstart', 'compositionupdate', 'compositionend'] },
		{
			kind: 'Page and window',
			names: ['scroll', 'resize', 'visibilitychange', 'popstate', 'hashchange', 'beforeunload', 'pagehide', 'fullscreenchange']
		},
		{ kind: 'Other pages and the network', names: ['message', 'storage', 'online', 'offline'] },
		{ kind: 'Ends of CSS transitions and animations', names: ['transitionend', 'animationend'] }
	]
};
