// Which globals there are: those that every environment of JavaScript has today, and those of a page.

const common = {
	__proto__: null,
	AbortController,
	AbortSignal,
	Blob,
	BroadcastChannel,
	CustomEvent,
	DOMException,
	Event,
	EventTarget,
	File,
	FormData,
	MessageChannel,
	MessageEvent,
	MessagePort,
	Performance,
	PerformanceEntry,
	PerformanceMark,
	PerformanceMeasure,
	PerformanceObserver,
	PerformanceObserverEntryList,
	TextDecoder,
	TextEncoder,
	URL,
	URLSearchParams,
	Crypto,
	SubtleCrypto
};
for (const name in common) $define($global(), name, common[name], 5);
for (const name in data_functions) $define($global(), name, data_functions[name], 7);
$accessor(
	$global(),
	'performance',
	() => page.performance,
	(v) => {
		$define($global(), 'performance', v, 7);
	}
);
$accessor($global(), 'crypto', () => page.crypto, undefined);
for (const name of ['performance', 'crypto']) $setFlags($global(), name, 6);
$define(
	$global(),
	'reportError',
	{
		reportError(e) {
			if ($count(arguments) === 0)
				type_failure("Failed to execute 'reportError' on 'Window': 1 argument required, but only 0 present.");
			report_error(e, true);
		}
	}.reportError,
	7
);
$$Unhandled = report_rejection;
report_uncaught = report_error;

/** What the gates call a part of the browser that is not there. Everything else is refused under its own name. */
const absent_kinds = [
	['network', set_of('EventSource WebSocket WebTransport caches Cache CacheStorage fetchLater FetchLaterResult')],
	['worker', set_of('Worker SharedWorker ServiceWorker ServiceWorkerContainer ServiceWorkerRegistration Worklet AudioWorklet')],
	[
		'canvas',
		set_of(
			'CanvasRenderingContext2D OffscreenCanvas OffscreenCanvasRenderingContext2D Path2D ImageBitmap ImageData WebGLRenderingContext WebGL2RenderingContext'
		)
	],
	['navigation', set_of('navigation Navigation NavigateEvent NavigationHistoryEntry')]
];
function absent_name(name) {
	for (let i = 0; i < absent_kinds.length; i++) if (absent_kinds[i][1][name] === true) return absent_kinds[i][0];
	return name;
}
/** An interface that is not there. It can be asked for and compared with, and nothing is an instance of it, because nothing
 *  here makes one. Any use of it is refused. */
function stand_in(shown, name) {
	const no = () => {
			$refuse(name);
		},
		all = {
			get: no,
			set: no,
			has: no,
			deleteProperty: no,
			defineProperty: no,
			getOwnPropertyDescriptor: no,
			ownKeys: no,
			getPrototypeOf: no,
			setPrototypeOf: no,
			isExtensible: no,
			preventExtensions: no
		};
	const F = function () {
			no();
		},
		proto = $proxy({ __proto__: null }, all);
	return $proxy(F, {
		__proto__: all,
		apply: no,
		construct: no,
		get: (t, key) =>
			key === 'prototype' ? proto : key === 'name' ? shown : key === $$hasInstance ? $$FunctionPrototype[$$hasInstance] : no()
	});
}
/** Puts something in the place of what is absent that refuses to be used. */
function refuse_absent(w) {
	const put = (o, key, name) => {
		const refuse = () => {
			$refuse(name);
		};
		$accessor(o, key, refuse, refuse);
		$setFlags(o, key, 6);
	};
	const list = words(absent_globals);
	for (let i = 0; i < list.length; i++) {
		const name = absent_name(list[i]),
			c = $charCode(list[i], 0);
		let made;
		const refuse =
			(c >= 65 && c <= 90) || starts_with(list[i], 'webkit')
				? () => (made ??= stand_in(list[i], name))
				: () => {
						$refuse(name);
					};
		$accessor(w, list[i], refuse, (v) => {
			$define(w, list[i], v, 7);
		});
	}
	for (const name in absent_members) {
		const all = words(absent_members[name]),
			F = interfaces[name] ?? $getOwn(w, name)?.value;
		for (let i = 0; i < all.length; i++) put(F.prototype, all[i], all[i] === 'serviceWorker' ? 'worker' : `${name}.${all[i]}`);
	}
	for (const name in absent_statics) {
		const all = words(absent_statics[name]),
			F = interfaces[name] ?? $getOwn(w, name)?.value;
		for (let i = 0; i < all.length; i++) put(F, all[i], `${name}.${all[i]}`);
	}
}

/** Documents and elements have these handlers, and windows do not. */
const no_window_handlers = set_of('');
const window_only_handlers = (all) => {
	const list = words(all);
	let out = '';
	for (let i = 0; i < list.length; i++) if (no_window_handlers[list[i]] !== true) out += ` ${list[i]}`;
	return out;
};

/** Whether what comes over the network to this page can be read by others. Then it has fewer means. */
const is_open_to_others = (u) => {
	if (u === null || u.scheme !== 'http') return false;
	const h = host_text(u.host);
	return h !== 'localhost' && !ends_with(h, '.localhost') && !starts_with(h, '127.') && h !== '[::1]';
};
const only_when_secure = {
	__proto__: null,
	Window:
		'AbsoluteOrientationSensor Accelerometer AudioDecoder AudioEncoder AudioPlaybackStats AudioWorklet AuthenticatorAssertionResponse AuthenticatorAttestationResponse AuthenticatorResponse BatteryManager Cache CacheStorage CaptureController Clipboard ClipboardChangeEvent ClipboardItem CookieChangeEvent CookieStore CookieStoreManager CreateMonitor Credential CredentialsContainer CryptoKey DeviceMotionEvent DeviceMotionEventAcceleration DeviceMotionEventRotationRate DeviceOrientationEvent DevicePosture DigitalCredential DocumentPictureInPicture EyeDropper FederatedCredential Fence FencedFrameConfig FetchLaterResult FileSystemDirectoryHandle FileSystemFileHandle FileSystemHandle FileSystemObserver FileSystemWritableFileStream FontData GPU GPUAdapter GPUAdapterInfo GPUBindGroup GPUBindGroupLayout GPUBuffer GPUBufferUsage GPUCanvasContext GPUColorWrite GPUCommandBuffer GPUCommandEncoder GPUCompilationInfo GPUCompilationMessage GPUComputePassEncoder GPUComputePipeline GPUDevice GPUDeviceLostInfo GPUError GPUExternalTexture GPUInternalError GPUMapMode GPUOutOfMemoryError GPUPipelineError GPUPipelineLayout GPUQuerySet GPUQueue GPURenderBundle GPURenderBundleEncoder GPURenderPassEncoder GPURenderPipeline GPUSampler GPUShaderModule GPUShaderStage GPUSupportedFeatures GPUSupportedLimits GPUTexture GPUTextureUsage GPUTextureView GPUUncapturedErrorEvent GPUValidationError GravitySensor Gyroscope HID HIDConnectionEvent HIDDevice HIDInputReportEvent HTMLFencedFrameElement IdentityCredential IdentityCredentialError IdentityProvider IdleDetector ImageCapture ImageDecoder ImageTrack ImageTrackList Keyboard KeyboardLayoutMap LanguageDetector LanguageModel LinearAccelerationSensor Lock LockManager MIDIAccess MIDIConnectionEvent MIDIInput MIDIInputMap MIDIMessageEvent MIDIOutput MIDIOutputMap MIDIPort MediaDeviceInfo MediaDevices MediaKeyMessageEvent MediaKeySession MediaKeyStatusMap MediaKeySystemAccess MediaKeys NavigationPreloadManager NavigatorLogin NavigatorManagedData OTPCredential OrientationSensor PasswordCredential PaymentAddress PaymentManager PaymentMethodChangeEvent PaymentRequest PaymentRequestUpdateEvent PaymentResponse Presentation PresentationAvailability PresentationConnection PresentationConnectionAvailableEvent PresentationConnectionCloseEvent PresentationConnectionList PresentationReceiver PresentationRequest PressureObserver PressureRecord PublicKeyCredential RelativeOrientationSensor ScreenDetailed ScreenDetails Sensor SensorErrorEvent Serial SerialPort ServiceWorker ServiceWorkerContainer ServiceWorkerRegistration SpeechRecognitionPhrase StorageBucket StorageBucketManager StorageManager SubtleCrypto Summarizer Translator USB USBAlternateInterface USBConfiguration USBConnectionEvent USBDevice USBEndpoint USBInTransferResult USBInterface USBIsochronousInTransferPacket USBIsochronousInTransferResult USBIsochronousOutTransferPacket USBIsochronousOutTransferResult USBOutTransferResult VideoDecoder VideoEncoder VirtualKeyboard WGSLLanguageFeatures WakeLock WakeLockSentinel WebTransport WebTransportBidirectionalStream WebTransportDatagramDuplexStream WebTransportDatagramsWritable WebTransportError WebTransportReceiveStream WebTransportSendGroup WebTransportSendStream Worklet XRAnchor XRAnchorSet XRBoundedReferenceSpace XRCPUDepthInformation XRCamera XRCompositionLayer XRCubeLayer XRCylinderLayer XRDOMOverlayState XRDepthInformation XREquirectLayer XRFrame XRHand XRHitTestResult XRHitTestSource XRInputSource XRInputSourceArray XRInputSourceEvent XRInputSourcesChangeEvent XRJointPose XRJointSpace XRLayer XRLayerEvent XRLightEstimate XRLightProbe XRPlane XRPlaneSet XRPose XRProjectionLayer XRQuadLayer XRRay XRReferenceSpace XRReferenceSpaceEvent XRRenderState XRRigidTransform XRSession XRSessionEvent XRSpace XRSubImage XRSystem XRTransientInputHitTestResult XRTransientInputHitTestSource XRView XRViewerPose XRViewport XRVisibilityMaskChangeEvent XRWebGLBinding XRWebGLDepthInformation XRWebGLLayer XRWebGLSubImage caches cookieStore documentPictureInPicture fence fetchLater getScreenDetails ondevicemotion ondeviceorientation ondeviceorientationabsolute onpointerrawupdate queryLocalFonts showDirectoryPicker showOpenFilePicker showSaveFilePicker',
	Navigator:
		'clearAppBadge clipboard cpuPerformance credentials deviceMemory devicePosture getBattery getInstalledRelatedApps getUserMedia gpu hid install keyboard locks login managed mediaDevices presentation registerProtocolHandler requestMIDIAccess requestMediaKeySystemAccess serial serviceWorker setAppBadge storage storageBuckets unregisterProtocolHandler usb userAgentData virtualKeyboard wakeLock webkitGetUserMedia xr',
	Document: 'hasPrivateToken hasRedemptionRecord onpointerrawupdate',
	HTMLElement: 'onpointerrawupdate',
	Crypto: 'randomUUID subtle'
};
function without_secure_names() {
	for (const kind in only_when_secure) {
		const from = kind === 'Window' ? page.window : interfaces[kind].prototype,
			names = words(only_when_secure[kind]);
		for (let i = 0; i < names.length; i++) $delete(from, names[i]);
	}
}

/** Makes the globals into a window that shows a page. */
function install_page(url, type = 'text/html') {
	const w = $global();
	page.window = w;
	$setProto(w, Window.prototype);
	w.$listeners = NOBODY;
	const d = new_document(type === 'text/html' ? Document : XMLDocument, type, type === 'text/html');
	$setProto(d, type === 'text/html' ? HTMLDocument.prototype : XMLDocument.prototype);
	d.$url = url;
	d.$origin = origin_text(parse_url(url));
	page.document = d;
	page.location = new_location();
	page.name = '';
	$push(page.history.entries, { __proto__: null, url, state: null });
	page.history_object = $make(History.prototype, 'Plain');
	page.selection = $make(Selection.prototype, 'Plain');
	page.selection.$range = null;
	page.selection.$own = false;
	page.selection.$backwards = false;
	page.storage = { __proto__: null, local: new_storage(), session: new_storage() };
	page.registry = new_customs($make(CustomElementRegistry.prototype, 'Plain'), false);
	// Without isolation from other sites a page has no memory that it shares.
	delete w.SharedArrayBuffer;
	delete w.ShadowRealm;
	for (const name in interfaces) $define(w, name, interfaces[name], 5);
	for (const name in others) $define(w, name, others[name], 5);
	for (const name in window_functions) $define(w, name, window_functions[name], 7);
	// These come from the language's library or a worker has them too, but in a page they count what they are given.
	for (const name of ['setTimeout', 'setInterval', 'structuredClone', 'btoa', 'atob']) $needs($global()[name]);
	const fixed = (name, get, set) => {
		add_accessor(
			w,
			name,
			function () {
				a_window_object(this);
				return get();
			},
			set
		);
		$setFlags(w, name, 2);
	};
	fixed('window', () => w);
	$keep(w, KEEPS_PROTO | KEEPS_OPEN | NO_LIST);
	fixed('document', () => page.document);
	fixed(
		'location',
		() => page.location,
		(x) => {
			page.location.href = x;
		}
	);
	fixed('top', () => w);
	const own = (name, get, set) =>
		add_accessor(
			w,
			name,
			function () {
				a_window_object(this);
				return get();
			},
			set === undefined
				? undefined
				: function (x) {
						a_window_object(this);
						set(x);
					}
		);
	// Setting one of these makes it an ordinary property.
	const loose = (name, get) =>
		own(name, get, (x) => {
			$define(w, name, x, 7);
		});
	loose('self', () => w);
	loose('frames', () => w);
	loose('parent', () => w);
	loose('length', () => (page.frame_numbers > 0 ? $refuse('frame') : 0));
	loose('opener', () => null);
	loose('event', () => page.event);
	loose('origin', () => origin_text(page_url()));
	loose('screen', () => page.screen);
	loose('visualViewport', () => page.viewport);
	loose('clientInformation', () => page.navigator);
	loose('innerWidth', () => media_value('width'));
	loose('innerHeight', () => media_value('height'));
	loose('outerWidth', () => media_value('width'));
	loose('outerHeight', () => media_value('height'));
	loose('devicePixelRatio', () => media_value('resolution'));
	const external = $make(External.prototype, 'Plain');
	external.$external = true;
	loose('external', () => external);
	for (const name of ['scrollX', 'pageXOffset']) loose(name, () => (depends_on('how far something is scrolled'), scroll_of('x')));
	for (const name of ['scrollY', 'pageYOffset']) loose(name, () => (depends_on('how far something is scrolled'), scroll_of('y')));
	for (const name of ['screenX', 'screenY', 'screenLeft', 'screenTop']) loose(name, () => 0);
	for (const name of ['locationbar', 'menubar', 'personalbar', 'scrollbars', 'statusbar', 'toolbar']) {
		const b = $make(BarProp.prototype, 'Plain');
		b.$bar = true;
		loose(name, () => b);
	}
	own('closed', () => false);
	own('frameElement', () => null);
	own('navigator', () => page.navigator);
	own('history', () => page.history_object);
	own('customElements', () => page.registry);
	own('trustedTypes', () => page.trusted);
	own('localStorage', () => {
		if (page.document.$origin === 'null')
			dom_error('SecurityError', "Failed to read the 'localStorage' property from 'Window': Access is denied for this document.");
		return page.storage.local;
	});
	own('sessionStorage', () => {
		if (page.document.$origin === 'null')
			dom_error(
				'SecurityError',
				"Failed to read the 'sessionStorage' property from 'Window': Access is denied for this document."
			);
		return page.storage.session;
	});
	own('isSecureContext', () => !is_open_to_others(parse_url(page.document.$url)));
	own('crossOriginIsolated', () => false);
	own('originAgentCluster', () => true);
	own(
		'name',
		() => page.name,
		(x) => {
			page.name = text(x);
		}
	);
	own(
		'status',
		() => page.status ?? '',
		(x) => {
			page.status = text(x);
		}
	);
	add_handlers(w, `${window_handlers} ${window_only_handlers(all_handlers)}`, a_window_object);
	$define(w, 'NodeFilter', NodeFilter, 5);
	refuse_absent(w);
	if (is_open_to_others(parse_url(url))) without_secure_names();
	return w;
}
const HTMLDocument = new_interface('HTMLDocument', Document, null, {});
const others = { __proto__: null, Image, Audio, Option, CSS: CSSNamespace, webkitURL: URL };
