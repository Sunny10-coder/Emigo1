import { o as __toESM } from "../_runtime.mjs";
import { J as require_react, x as require_jsx_runtime, y as Navigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as getServerFnById, i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { i as signOut } from "./client-1vAx-gM_.mjs";
import { a as hasGateSessionMarker } from "./server-CUaoxYEo.mjs";
import { a as FriendPick, c as Section, d as errText, f as useCurrentUserState, i as Field, l as Switch, n as Boot, o as Header, r as CreamButton, s as Row, t as Avatar, u as Wordmark } from "./bits-IfGMUhsL.mjs";
import { _ as CalendarDays, a as Sparkles, c as Pencil, d as Laugh, f as ImagePlus, g as Camera, h as CircleUser, l as MessageCircle, m as Columns2, n as ZapOff, o as RefreshCw, p as Heart, r as Users, s as Plus, t as Zap, u as Layers, v as Bell } from "../_libs/lucide-react.mjs";
import { i as validUsername, r as slugUsername, t as authMiddleware } from "./names-TQ0kKZXi.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-Dt4RL92v.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/**
* Auth state components — plain wrappers around `useCurrentUserState()`.
*
* With auth on, visitors are signed out until they authenticate — in the sandbox
* live preview too, which does real sign-in. The shared dev user appears only
* when auth is disabled (`VITE_AUTH_ENABLED=false`, the shipped default).
* While the session is still resolving, gates that care about signed-out state
* render nothing so there's no signed-out flash on hard reload.
*/
/** Where `RedirectToSignIn` sends signed-out visitors. Create this route. */
var SIGN_IN_PATH = "/login";
/**
* Client-side redirect to the sign-in route (TanStack `<Navigate>` — NOT a full
* `window.location` reload). A hard navigation re-bootstraps the SPA and re-runs
* session loading, which feels like a second "Loading…" on /login.
*
* Guard routes by waiting out `isPending` first (see `use-current-user`), then
* render this.
*/
function RedirectToSignIn({ to = SIGN_IN_PATH }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, { to });
}
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
function num(value) {
	const n = typeof value === "number" ? value : Number(value);
	return Number.isFinite(n) ? n : 0;
}
function text(value, max) {
	if (typeof value !== "string") return "";
	return value.replace(/\s+/g, " ").trim().slice(0, max);
}
function assertJpeg(data, max = 18e5) {
	if (!data.startsWith("data:image/jpeg;base64,")) throw new Error("Use a JPEG photo.");
	if (data.length > max) throw new Error("That photo is too large.");
}
var getMe = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("6e26d14376ceecfd0563f10c82fdbf988471cb2cac755acc898ac0353a4c5d22"));
var saveProfile = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const displayName = text(input?.displayName, 40);
	const username = slugUsername(text(input?.username, 20));
	const bio = text(input?.bio, 160);
	if (displayName.length < 1) throw new Error("Add a name.");
	if (!validUsername(username)) throw new Error("Usernames are 3–20 letters, numbers, or underscores.");
	const avatarData = input?.avatarData ?? null;
	if (avatarData) assertJpeg(avatarData, 4e5);
	return {
		displayName,
		username,
		bio,
		avatarData,
		finishSetup: Boolean(input?.finishSetup)
	};
}).handler(createSsrRpc("a274909d8836c3eaf70d3382782390028b8ec61f1ec1381dc1928c4502ffe77e"));
var skipSetup = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(createSsrRpc("15a10635afe5f1fc58b00043861348484d7a7a8ff8e2a250f16eb18d01440236"));
var saveSettings = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	notifications: typeof input?.notifications === "boolean" ? input.notifications : void 0,
	theme: input?.theme === "light" || input?.theme === "ember" ? input.theme : void 0,
	discoverable: typeof input?.discoverable === "boolean" ? input.discoverable : void 0,
	requestsMode: input?.requestsMode === "code_only" || input?.requestsMode === "everyone" ? input.requestsMode : void 0
})).handler(createSsrRpc("e11a340d7aca58ed1fe97f5b08a4e5d194558b52dde72667b763b2e4968c4f3d"));
var searchPeople = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((query) => text(query, 40).replace(/^@/, "")).handler(createSsrRpc("2fee007933aa79e4b9e4e7748d5dd2184d14e4020ce7bf05e96c685590139a48"));
var sendRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	code: text(input?.code, 12).toUpperCase()
})).handler(createSsrRpc("5accaa8d2d16c2b1f470cc7626a6fd58d7696e4e0de22785c093269ca6c3c774"));
var respondRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	id: num(input?.id),
	accept: Boolean(input?.accept)
})).handler(createSsrRpc("3af723334bb284f5afe657ea1cd4c7b477aa05b07450c23657cdf0d8ba1126f8"));
var cancelRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("afabb96d5e0c72b961a8cc8252f3334a1229ca745b30343baad6d0878dfc48ec"));
var unfriend = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(createSsrRpc("76d2be68843fba37f3215aad13e18a776abd52e5d9a3f09d32e33f41da0aa98d"));
var blockPerson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(createSsrRpc("8237636e49fe4d17157c737f22ff613abd9db4aaa17ff0dd162f64dd9a246131"));
var unblockPerson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(createSsrRpc("ee9010c6a65d4cb036745a7fabe9f3c6d2fb4659e94ac3e43591ad7a8198c82d"));
var listBlocked = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("2f8fb1583fb936db41ff70c164d5a45127e1f2f5210a657839fa59e2640666e6"));
var listFriends = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("cd9730dc074f1eaf2de6c09ab5adc90a996005987827c973d3dcd6c1e2c80161"));
var setFavorite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	favorite: Boolean(input?.favorite)
})).handler(createSsrRpc("15fc3c72d067e3b1d34a3ab8fb0d4e70b1ba3a0b81ae496ad254b5cc9d033142"));
var loadHome = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("2f8b9d48531da21b74674805379d1b9af7d4f83855bc9bff29cda5204239af21"));
var listSent = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("89faf4b9b707fe70f1767082dbba726d24bdeed320f64570aef5c32063ce5e5f"));
var friendCards = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("d9db192ef4efbec1a4cbdd38a26e045c12882890ebc47883406173e5279fd331"));
var friendAlbum = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(createSsrRpc("8c58b9ad09bf74fc97049b51284db231540352ec5ed98b1564bf2aca4216031d"));
var openMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("a5da4fe377192cd020da9e0ca2dd51e7e9fd1a84e3124b66dab7f713b2de9bc6"));
var reactToMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const reaction = text(input?.reaction, 16);
	if (reaction && ![
		"heart",
		"laugh",
		"spark"
	].includes(reaction)) throw new Error("Unknown reaction.");
	return {
		id: num(input?.id),
		reaction
	};
}).handler(createSsrRpc("d337a70ab832c260dbfee2fcd684c45e907e6087d1330429cbbb8361e289dc4f"));
var removeMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("a26bb1ec8bbd742ce14e192d002bd92d49e72a59db30ad23b39bfb95b383ebe1"));
var sharePhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const imageData = typeof input?.imageData === "string" ? input.imageData : "";
	const thumbData = typeof input?.thumbData === "string" ? input.thumbData : "";
	assertJpeg(imageData);
	assertJpeg(thumbData, 7e5);
	const recipientIds = Array.isArray(input?.recipientIds) ? [...new Set(input.recipientIds.map((id) => text(id, 80)).filter(Boolean))].slice(0, 30) : [];
	if (recipientIds.length === 0) throw new Error("Choose who will receive this.");
	const kind = input?.kind === "doodle" ? "doodle" : "photo";
	return {
		imageData,
		thumbData,
		caption: text(input?.caption, 140),
		recipientIds,
		saveMemory: Boolean(input?.saveMemory),
		askId: input?.askId ? num(input.askId) : 0,
		kind
	};
}).handler(createSsrRpc("157017e42ff4590a31e40f0870d58c7059e1034339f704d99e287dae364494e4"));
var listMemories = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("7118c8abdf2873119a08ea7cc4da38809b7f4abfc7aaba9624fe6b644fda7833"));
var openMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("7255a9d637aadb2c2b55990eb84baa3c4f2b76c62ac8b8277d4ea1baf3959b77"));
var saveMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	assertJpeg(input?.imageData);
	assertJpeg(input?.thumbData, 7e5);
	return {
		imageData: input.imageData,
		thumbData: input.thumbData,
		caption: text(input?.caption, 140)
	};
}).handler(createSsrRpc("ae8ac2085868acebeeb885189304d21745d96f68e1594d36c2d1cd8b6a64d72b"));
var deleteMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("5b77f3fb1ee5ea5584ce0be4d94b5e58c09d0516fdb9e8da46550925e1fd3251"));
var listThreads = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("320ad05faf70c8fc4a52eb1a61fd9480024b4e7fbeccc1b0661e041dd90b9871"));
var openThread = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((friendId) => text(friendId, 80)).handler(createSsrRpc("1d092dcbf6335bc5634be2d723f959d2f286646c8f2944aa4d7e4a1150c3ece2"));
var sendChat = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const body = text(input?.body, 1e3);
	const imageData = input?.imageData || null;
	if (imageData) assertJpeg(imageData, 12e5);
	if (!body && !imageData) throw new Error("Write a message.");
	return {
		friendId: text(input?.friendId, 80),
		body,
		imageData,
		replyTo: input?.replyTo ? num(input.replyTo) : 0
	};
}).handler(createSsrRpc("863e2adeef9bc3c4afc37570243bf5a8f44f4c0ced6c499ff91ebf4dd9b1ce87"));
var setTyping = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((friendId) => text(friendId, 80)).handler(createSsrRpc("0849342efbc2e4297d0ee496394b4c23c49f392dc1db31bd8f27c104388c1932"));
var readNotes = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(createSsrRpc("2ebdf10b3fc6b06578cb23771017365ab7c24d67640e3f4840b6ac085fc589e7"));
var listWidgets = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("38bda74cd6a5f052b128d597520a8e7c4e27cd1b3e90bdfc48341af5ccb38ee3"));
var saveWidget = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const mode = input?.mode === "friend" || input?.mode === "favorites" ? input.mode : "any";
	const size = input?.size === "small" || input?.size === "large" ? input.size : "medium";
	return {
		id: num(input?.id),
		label: text(input?.label, 24) || "Latest",
		mode,
		friendId: mode === "friend" ? text(input?.friendId, 80) : null,
		fit: input?.fit === "fit" ? "fit" : "fill",
		showName: input?.showName !== false,
		showTime: input?.showTime !== false,
		size
	};
}).handler(createSsrRpc("c4d0bdd63433aa231fbfadbb1c1b753ebccd110c767934433d5d3be9abef57ba"));
var deleteWidget = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("f1955384a8d54f725196ea171d2fdeb80ec1bd592b428a032a98cfd15db76abb"));
var touchDevice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => text(id, 80)).handler(createSsrRpc("aa5387909df8b2d0ef33b203b2283a4bf7ed7483771d0abac89767a22d36b7c2"));
var listInteractions = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("e9550accd59cfea63ec3e0f34870c12c81003bb9cacce26fd6bc320193df38f4"));
var sendAsk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	prompt: text(input?.prompt, 140)
})).handler(createSsrRpc("5362d7c9a79452a0bd2025578a6bd17a498666464f64efb79d665a291997b1ec"));
var sendPing = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	message: text(input?.message, 80)
})).handler(createSsrRpc("3f51c2701c40ec92a36795e852da3fc5af193df1ca82f9383a67d9bc061cf16c"));
var seePing = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("9741e7908e6704d3afdbf8c20aef4b048cddab71c6e797435e07d2ba2b827caf"));
var sendPoll = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const imageA = input?.imageA || null;
	const imageB = input?.imageB || null;
	if (imageA) assertJpeg(imageA, 9e5);
	if (imageB) assertJpeg(imageB, 9e5);
	return {
		friendId: text(input?.friendId, 80),
		prompt: text(input?.prompt, 140),
		optionA: text(input?.optionA, 40),
		optionB: text(input?.optionB, 40),
		imageA,
		imageB
	};
}).handler(createSsrRpc("0c1ff78a189f56c4c55f926a38d7eec0578f1bf372c5bb41ecdc904e66cc34b6"));
var answerPoll = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const choice = input?.choice === "b" ? "b" : input?.choice === "a" ? "a" : "";
	if (!choice) throw new Error("Pick one.");
	return {
		id: num(input?.id),
		choice
	};
}).handler(createSsrRpc("6d996fd29ff44e59feec4d51f6e180c6c0829c89b7894742908495e8333a864a"));
var startTogether = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	prompt: text(input?.prompt, 140)
})).handler(createSsrRpc("09f846fda3ce3f1609cbf4fe00e54144774d786d252d77295c1bce718b9187e6"));
var addTogetherPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	assertJpeg(input?.imageData);
	assertJpeg(input?.thumbData, 7e5);
	return {
		id: num(input?.id),
		imageData: input.imageData,
		thumbData: input.thumbData
	};
}).handler(createSsrRpc("8bd8dbb976440b96f551410ce613e78c79f14069d911d9cfe912af8df55bea3a"));
var cancelTogether = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(createSsrRpc("8dca4b7a017473f7071e3b1595e75f8571780f3b90cb5a69c146fd7313765ec4"));
var sendFeedback = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((message) => text(message, 1e3)).handler(createSsrRpc("0b106f816289d13540ad48d258e220e48f5675e1a6f4038c7755bfaf44368a05"));
var sendReport = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	reason: text(input?.reason, 500)
})).handler(createSsrRpc("37332731d092b5d2c1a4adba4ef785184d4bcd19934e980b44cd7a228f7021f4"));
var exportMine = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("75418bc0b6a957f83b73bf16e49948a40406da5a3fc4e375590384477b81bfbe"));
var deleteAccount = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((phrase) => text(phrase, 20)).handler(createSsrRpc("82daedda4c24a82541c6ae407f10ec79d495b582e568fa7bd1982ed6f2a6602e"));
var KEY = "emigo.widget.v1";
function readWidgetCache(userId) {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (!parsed || parsed.userId !== userId || !Array.isArray(parsed.slots)) return null;
		return parsed.slots;
	} catch {
		return null;
	}
}
function writeWidgetCache(userId, slots) {
	try {
		const payload = {
			userId,
			slots
		};
		localStorage.setItem(KEY, JSON.stringify(payload));
	} catch {}
}
function clearWidgetCache() {
	try {
		localStorage.removeItem(KEY);
	} catch {}
}
function deviceId() {
	const key = "emigo.device";
	try {
		const existing = localStorage.getItem(key);
		if (existing) return existing;
		const id = crypto.randomUUID();
		localStorage.setItem(key, id);
		return id;
	} catch {
		return "this-browser";
	}
}
function relTime(iso) {
	if (!iso) return "";
	const t = Date.parse(iso);
	if (!Number.isFinite(t)) return "";
	const s = Math.max(0, Date.now() - t) / 1e3;
	if (s < 45) return "Just now";
	if (s < 3600) return `${Math.floor(s / 60)}m`;
	if (s < 86400) return `${Math.floor(s / 3600)}h`;
	if (s < 172800) return "Yesterday";
	return new Date(t).toLocaleDateString(void 0, {
		month: "short",
		day: "numeric"
	});
}
function dayKey(iso) {
	const t = Date.parse(iso);
	if (!Number.isFinite(t)) return "";
	const d = new Date(t);
	const m = `${d.getMonth() + 1}`.padStart(2, "0");
	const day = `${d.getDate()}`.padStart(2, "0");
	return `${d.getFullYear()}-${m}-${day}`;
}
function HomeScreen({ bag }) {
	const empty = bag.home.friendCount === 0 && bag.home.feed.length === 0;
	const banners = [
		...bag.home.incoming.map((item) => ({
			key: `in-${item.id}`,
			title: item.displayName,
			body: "Sent you a friend request",
			href: "friends"
		})),
		...bag.home.asks,
		...bag.home.togethers,
		...bag.home.polls,
		...bag.home.pings
	];
	if (empty) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "pt-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative overflow-hidden rounded-card",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/emigo/cafe.jpg",
							alt: "",
							className: "h-40 w-full object-cover blur-sm"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/emigo/window.jpg",
							alt: "",
							className: "h-40 w-full object-cover blur-sm"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/emigo/dusk.jpg",
							alt: "",
							className: "h-40 w-full object-cover blur-sm"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/emigo/friends.jpg",
							alt: "",
							className: "h-40 w-full object-cover blur-sm"
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-bg/35" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-3xl font-extrabold tracking-tight",
				children: "Add friends to start sharing moments"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => bag.go({ name: "friends" }),
				className: "mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cream text-base font-semibold text-cream-fg",
				children: "Find friends"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-sm leading-6 text-muted",
				children: "When a friend shares a photo, it lands here. Your widget uses the same private list and only shows photos they sent you."
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pt-4",
		children: [banners.map((banner) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => bag.openHref(banner.href),
			className: "block w-full rounded-3xl bg-card px-4 py-3 text-left",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block font-semibold",
				children: banner.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block text-sm text-muted",
				children: banner.body
			})]
		}, `${banner.href}-${banner.title}-${banner.body}`)), bag.home.feed.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "pt-10 text-center text-muted",
			children: "No photos yet. Your friends’ newest shares will stack here."
		}) : bag.home.feed.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			onClick: () => bag.go({
				name: "moment",
				id: item.id
			}),
			className: "block w-full overflow-hidden rounded-card text-left",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "relative block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: item.thumbData,
					alt: item.caption || `Photo from ${item.displayName}`,
					className: "frame-tall w-full object-cover"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "absolute inset-x-0 bottom-0 flex items-center gap-3 bg-linear-to-t from-ink/80 to-transparent px-4 pt-16 pb-4 text-on-photo",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
						src: item.avatarData,
						name: item.displayName,
						size: "sm"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block font-semibold",
						children: item.displayName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block text-sm opacity-80",
						children: relTime(item.createdAt)
					})] })]
				})]
			})
		}, item.id))]
	});
}
function MomentsScreen({ bag }) {
	const [cards, setCards] = (0, import_react.useState)(null);
	const [sent, setSent] = (0, import_react.useState)([]);
	const [error, setError] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		let stop = false;
		const load = () => {
			friendCards().then((next) => {
				if (!stop) setCards(next);
			}).catch((caught) => {
				if (!stop) setError(errText(caught));
			});
			listSent().then((next) => {
				if (!stop) setSent(next);
			}).catch(() => void 0);
		};
		load();
		const timer = window.setInterval(load, 12e3);
		return () => {
			stop = true;
			window.clearInterval(timer);
		};
	}, []);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "pt-8 text-danger",
		children: error
	});
	if (!cards) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "pt-8 text-muted",
		children: "Loading moments…"
	});
	if (cards.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "pt-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-2 gap-3",
				children: [
					"one",
					"two",
					"three",
					"four"
				].map((key) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "frame-card rounded-tile bg-card" }, key))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-3xl font-extrabold tracking-tight",
				children: "A card for every friend"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm leading-6 text-muted",
				children: "Once your friends start sharing, their newest photo shows up here."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => bag.go({ name: "friends" }),
				className: "mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cream text-base font-semibold text-cream-fg",
				children: "Find friends"
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "grid grid-cols-2 gap-3 pt-4",
		children: cards.map((card) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => bag.go({
				name: "friend",
				userId: card.userId
			}),
			className: "relative frame-card overflow-hidden rounded-tile text-left",
			children: [card.thumbData ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: card.thumbData,
				alt: "",
				className: "size-full object-cover"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "grid size-full place-items-center bg-card px-3 text-center text-sm text-muted",
				children: "No photo yet"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/80 to-transparent px-3 pt-10 pb-3 text-on-photo",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-2 font-semibold",
					children: [card.displayName, !card.seen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "size-2 rounded-full bg-sun" }) : null]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block text-xs opacity-80",
					children: card.createdAt ? relTime(card.createdAt) : "Waiting"
				})]
			})]
		}, card.userId))
	}), sent.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-6",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "text-sm font-semibold text-muted",
			children: "Photos you sent"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mt-2 grid grid-cols-3 gap-2",
			children: sent.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => bag.go({
					name: "moment",
					id: item.id
				}),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: item.thumbData,
					alt: item.caption || "Photo you sent",
					className: "aspect-square w-full rounded-2xl object-cover"
				})
			}, item.id))
		})]
	}) : null] });
}
function MomentScreen({ bag, id }) {
	const [moment, setMoment] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		openMoment({ data: id }).then(setMoment).catch((caught) => setError(errText(caught)));
	}, [id]);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-danger",
		children: error
	});
	if (!moment) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Opening photo…"
	});
	const mine = (name) => moment.reactions.find((item) => item.reaction === name)?.mine;
	async function react(name) {
		try {
			await reactToMoment({ data: {
				id,
				reaction: name
			} });
			setMoment(await openMoment({ data: id }));
		} catch (caught) {
			bag.say(errText(caught));
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: moment.imageData,
			alt: moment.caption || `Photo from ${moment.displayName}`,
			className: "w-full rounded-card object-cover"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "mt-4 flex items-center gap-3",
			onClick: () => bag.go({
				name: "friend",
				userId: moment.authorId
			}),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
				src: moment.avatarData,
				name: moment.displayName,
				size: "sm"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block font-semibold",
				children: moment.displayName
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block text-sm text-muted",
				children: relTime(moment.createdAt)
			})] })]
		}),
		moment.caption ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-3 text-base",
			children: moment.caption
		}) : null,
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-4 flex gap-2",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReactButton, {
					label: "Heart",
					on: Boolean(mine("heart")),
					onClick: () => void react("heart"),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heart, { className: "size-5" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReactButton, {
					label: "Laugh",
					on: Boolean(mine("laugh")),
					onClick: () => void react("laugh"),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laugh, { className: "size-5" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReactButton, {
					label: "Spark",
					on: Boolean(mine("spark")),
					onClick: () => void react("spark"),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "size-5" })
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-4 space-y-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "h-12 w-full rounded-full bg-cream font-semibold text-cream-fg",
				onClick: () => {
					saveMemory({ data: {
						imageData: moment.imageData,
						thumbData: moment.thumbData,
						caption: moment.caption
					} }).then(() => bag.say("Saved to your private memories.")).catch((caught) => bag.say(errText(caught)));
				},
				children: "Save privately"
			}), moment.mine ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "h-12 w-full rounded-full border border-line font-semibold text-danger",
				onClick: () => {
					removeMoment({ data: id }).then(async () => {
						await bag.reloadHome();
						bag.say("Photo removed for everyone it was shared with.");
						bag.back();
					}).catch((caught) => bag.say(errText(caught)));
				},
				children: "Delete photo"
			}) : null]
		})
	] });
}
function ReactButton({ children, label, on, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-label": label,
		"aria-pressed": on,
		onClick,
		className: `grid size-12 place-items-center rounded-full ${on ? "bg-sun text-ink" : "bg-card text-fg"}`,
		children
	});
}
function AlbumScreen({ bag, userId }) {
	const [album, setAlbum] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		friendAlbum({ data: userId }).then(setAlbum).catch((caught) => setError(errText(caught)));
	}, [userId]);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-danger",
		children: error
	});
	if (!album) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Loading…"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
			src: album.friend.avatarData,
			name: album.friend.displayName
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "text-xl font-bold",
			children: album.friend.displayName
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "text-sm text-muted",
			children: ["@", album.friend.username]
		})] })]
	}), album.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "mt-8 text-muted",
		children: [
			"No shared photos from ",
			album.friend.displayName,
			" yet."
		]
	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mt-4 grid grid-cols-2 gap-2",
		children: album.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			onClick: () => bag.go({
				name: "moment",
				id: item.id
			}),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: item.thumbData,
				alt: item.caption || "Shared photo",
				className: "aspect-square w-full rounded-2xl object-cover"
			})
		}, item.id))
	})] });
}
function drawCover(source, sw, sh, maxEdge) {
	const scale = Math.min(1, maxEdge / Math.max(sw, sh));
	const w = Math.max(1, Math.round(sw * scale));
	const h = Math.max(1, Math.round(sh * scale));
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Could not prepare that photo.");
	ctx.drawImage(source, 0, 0, w, h);
	return canvas;
}
function canvasToJpeg(canvas, quality = .82) {
	let q = quality;
	let url = canvas.toDataURL("image/jpeg", q);
	while (url.length > 145e4 && q > .45) {
		q -= .08;
		url = canvas.toDataURL("image/jpeg", q);
	}
	if (url.length > 17e5) throw new Error("That photo is still too large. Try another.");
	return url;
}
async function blobToJpeg(file, maxEdge, quality = .82) {
	const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	try {
		return canvasToJpeg(drawCover(bitmap, bitmap.width, bitmap.height, maxEdge), quality);
	} finally {
		bitmap.close();
	}
}
/** Center-crop a bitmap into a square, then scale. Zoom > 1 tightens the crop. */
function cropSquareJpeg(bitmap, zoom, maxEdge, quality = .84) {
	const z = Math.min(2.4, Math.max(1, zoom));
	const side = Math.min(bitmap.width, bitmap.height) / z;
	const sx = (bitmap.width - side) / 2;
	const sy = (bitmap.height - side) / 2;
	const edge = Math.max(1, Math.min(maxEdge, Math.round(side)));
	const canvas = document.createElement("canvas");
	canvas.width = edge;
	canvas.height = edge;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Could not crop that photo.");
	ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, edge, edge);
	return canvasToJpeg(canvas, quality);
}
function CameraScreen({ bag, view }) {
	const videoRef = (0, import_react.useRef)(null);
	const streamRef = (0, import_react.useRef)(null);
	const [facing, setFacing] = (0, import_react.useState)("environment");
	const [flash, setFlash] = (0, import_react.useState)(false);
	const [bitmap, setBitmap] = (0, import_react.useState)(null);
	const [zoom, setZoom] = (0, import_react.useState)(1);
	const [preview, setPreview] = (0, import_react.useState)("");
	const [caption, setCaption] = (0, import_react.useState)("");
	const [friends, setFriends] = (0, import_react.useState)([]);
	const [picked, setPicked] = (0, import_react.useState)([]);
	const [step, setStep] = (0, import_react.useState)("live");
	const [error, setError] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [keep, setKeep] = (0, import_react.useState)(false);
	const [burst, setBurst] = (0, import_react.useState)(false);
	const fileRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		listFriends().then(setFriends).catch(() => void 0);
	}, []);
	(0, import_react.useEffect)(() => {
		if (step !== "live") return;
		let stop = false;
		async function start() {
			streamRef.current?.getTracks().forEach((track) => track.stop());
			try {
				const stream = await navigator.mediaDevices.getUserMedia({
					audio: false,
					video: { facingMode: facing }
				});
				if (stop) {
					stream.getTracks().forEach((track) => track.stop());
					return;
				}
				streamRef.current = stream;
				if (videoRef.current) {
					videoRef.current.srcObject = stream;
					await videoRef.current.play();
				}
				setError("");
			} catch {
				if (!stop) setError("Camera is blocked. You can still choose a photo from your library.");
			}
		}
		start();
		return () => {
			stop = true;
			streamRef.current?.getTracks().forEach((track) => track.stop());
		};
	}, [facing, step]);
	async function useBlob(blob) {
		const next = await createImageBitmap(blob, { imageOrientation: "from-image" });
		bitmap?.close();
		setBitmap(next);
		setZoom(1);
		setPreview(cropSquareJpeg(next, 1, 900, .8));
		setStep("crop");
	}
	async function capture() {
		const video = videoRef.current;
		if (!video) return;
		if (flash) {
			const track = streamRef.current?.getVideoTracks()[0];
			const caps = track?.getCapabilities?.();
			if (track && caps?.torch) await track.applyConstraints({ advanced: [{ torch: true }] });
			else {
				setBurst(true);
				window.setTimeout(() => setBurst(false), 120);
			}
		}
		const canvas = document.createElement("canvas");
		canvas.width = video.videoWidth || 1080;
		canvas.height = video.videoHeight || 1440;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.drawImage(video, 0, 0);
		const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", .92));
		if (!blob) return;
		await useBlob(blob);
		const track = streamRef.current?.getVideoTracks()[0];
		const caps = track?.getCapabilities?.();
		if (track && caps?.torch) await track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => void 0);
	}
	async function publish() {
		if (!bitmap) return;
		setBusy(true);
		setError("");
		try {
			const imageData = cropSquareJpeg(bitmap, zoom, 1280, .84);
			const thumbData = cropSquareJpeg(bitmap, zoom, 480, .8);
			if (view.mode === "memory") {
				await saveMemory({ data: {
					imageData,
					thumbData,
					caption
				} });
				bag.say("Saved to memories. This was not shared.");
			} else if (view.mode === "together" && view.togetherId) {
				await addTogetherPhoto({ data: {
					id: view.togetherId,
					imageData,
					thumbData
				} });
				bag.say("Your half is in. Theirs stays hidden until they send theirs.");
			} else {
				if (picked.length === 0) throw new Error("Choose at least one friend.");
				await sharePhoto({ data: {
					imageData,
					thumbData,
					caption,
					recipientIds: picked,
					saveMemory: keep,
					askId: view.askId,
					kind: "photo"
				} });
				bag.say("Shared. Their feed and widget can pick it up on the next sync.");
			}
			await bag.reloadHome();
			bag.back();
		} catch (caught) {
			setError(errText(caught));
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-full flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mb-3 flex items-center justify-between",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: bag.back,
						className: "text-sm text-muted",
						children: "Close"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm font-semibold",
						children: view.mode === "memory" ? "Private memory" : view.mode === "together" ? "Together photo" : "New photo"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-10" })
				]
			}),
			error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mb-3 text-sm text-danger",
				children: error
			}) : null,
			step === "live" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative overflow-hidden rounded-card bg-card",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
						ref: videoRef,
						playsInline: true,
						muted: true,
						autoPlay: true,
						className: "frame-tall w-full object-cover"
					}),
					burst ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-on-photo" }) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "absolute inset-x-0 bottom-4 flex items-center justify-center gap-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": "Library",
								className: "grid size-12 place-items-center rounded-full bg-ink/70 text-on-photo",
								onClick: () => fileRef.current?.click(),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "size-5" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": "Shutter",
								className: "grid size-20 place-items-center rounded-full border-4 border-on-photo",
								onClick: () => void capture(),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "size-14 rounded-full bg-on-photo" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": "Flip camera",
								className: "grid size-12 place-items-center rounded-full bg-ink/70 text-on-photo",
								onClick: () => setFacing(facing === "environment" ? "user" : "environment"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "size-5" })
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": flash ? "Flash on" : "Flash off",
						className: "absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-ink/70 text-on-photo",
						onClick: () => setFlash((value) => !value),
						children: flash ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "size-5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZapOff, { className: "size-5" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: fileRef,
						type: "file",
						accept: "image/*",
						className: "hidden",
						onChange: (event) => {
							const file = event.target.files?.[0];
							if (file) useBlob(file).catch((caught) => setError(errText(caught)));
						}
					})
				]
			}) : null,
			step === "crop" && preview ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: preview,
					alt: "Crop preview",
					className: "w-full rounded-card object-cover"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "mt-4 block text-sm text-muted",
					children: ["Crop", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "range",
						min: 1,
						max: 2.2,
						step: .05,
						value: zoom,
						onChange: (event) => {
							const next = Number(event.target.value);
							setZoom(next);
							if (bitmap) setPreview(cropSquareJpeg(bitmap, next, 900, .75));
						},
						className: "mt-2 w-full accent-sun"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 grid grid-cols-2 gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-12 rounded-full border border-line",
						onClick: () => setStep("live"),
						children: "Retake"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-12 rounded-full bg-cream font-semibold text-cream-fg",
						onClick: () => setStep(view.mode === "memory" || view.mode === "together" ? "send" : "send"),
						children: "Use photo"
					})]
				})
			] }) : null,
			step === "send" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: preview,
						alt: "",
						className: "w-full rounded-card"
					}),
					view.mode === "share" || view.mode === "ask" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FieldLike, {
							label: "Caption",
							value: caption,
							onChange: setCaption
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "These friends will receive it. Saving a copy does not change who can see it."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex items-center gap-2 text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: keep,
								onChange: (event) => setKeep(event.target.checked)
							}), "Also keep a private memory"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
							friends,
							selected: picked,
							onToggle: (id) => setPicked((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
						})
					] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FieldLike, {
						label: "Caption",
						value: caption,
						onChange: setCaption
					}),
					busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: "Uploading…"
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
						disabled: busy,
						onClick: () => void publish(),
						children: view.mode === "memory" ? "Save memory" : "Share"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "w-full text-sm text-muted",
						onClick: () => setStep("crop"),
						children: "Back to crop"
					})
				]
			}) : null
		]
	});
}
function FieldLike({ label, value, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
		className: "block text-sm text-muted",
		children: [label, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			value,
			onChange: (event) => onChange(event.target.value),
			className: "mt-2 h-12 w-full rounded-2xl border border-line bg-nav px-3 text-base text-fg outline-none"
		})]
	});
}
function ChatScreen({ bag }) {
	const [threads, setThreads] = (0, import_react.useState)(null);
	const [query, setQuery] = (0, import_react.useState)("");
	const [error, setError] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		listThreads().then(setThreads).catch((caught) => setError(errText(caught)));
	}, [bag.home.notifications.length]);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-danger",
		children: error
	});
	if (!threads) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Loading chats…"
	});
	if (bag.me.friendCount === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "pt-6 text-center",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: "/emigo/friends.jpg",
				alt: "",
				className: "mx-auto h-56 w-full rounded-card object-cover"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-3xl font-extrabold",
				children: "No friends yet"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => bag.go({ name: "friends" }),
				className: "mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cream text-base font-semibold text-cream-fg",
				children: "Find friends"
			})
		]
	});
	const shown = threads.filter((thread) => {
		const q = query.toLowerCase();
		return !q || thread.displayName.toLowerCase().includes(q) || thread.lastBody.toLowerCase().includes(q);
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		value: query,
		onChange: (event) => setQuery(event.target.value),
		placeholder: "Search chats",
		className: "mb-4 h-12 w-full rounded-full border border-line bg-nav px-4 outline-none"
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: "space-y-2",
		children: shown.map((thread) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => bag.go({
				name: "thread",
				friendId: thread.friendId
			}),
			className: "flex w-full items-center gap-3 py-2 text-left",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					src: thread.avatarData,
					name: thread.displayName
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "min-w-0 flex-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate font-semibold",
							children: thread.displayName
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs text-muted",
							children: relTime(thread.lastAt)
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block truncate text-sm text-muted",
						children: thread.lastBody || "Say hello"
					})]
				}),
				thread.unread > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "size-2 rounded-full bg-sun" }) : null
			]
		}) }, thread.friendId))
	})] });
}
function ThreadScreen({ bag, friendId }) {
	const [data, setData] = (0, import_react.useState)(null);
	const [body, setBody] = (0, import_react.useState)("");
	const [reply, setReply] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	const fileRef = (0, import_react.useRef)(null);
	const scroller = (0, import_react.useRef)(null);
	async function load() {
		const next = await openThread({ data: friendId });
		setData(next);
	}
	(0, import_react.useEffect)(() => {
		load().catch((caught) => setError(errText(caught)));
		const timer = window.setInterval(() => {
			load().catch(() => void 0);
		}, 4e3);
		return () => window.clearInterval(timer);
	}, [friendId]);
	(0, import_react.useEffect)(() => {
		scroller.current?.scrollTo(0, scroller.current.scrollHeight);
	}, [data?.messages.length]);
	async function send(imageData) {
		const text = body.trim();
		if (!text && !imageData) return;
		setBody("");
		setReply(null);
		try {
			await sendChat({ data: {
				friendId,
				body: text,
				imageData,
				replyTo: reply
			} });
			await load();
		} catch (caught) {
			setError(errText(caught));
		}
	}
	if (error && !data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-danger",
		children: error
	});
	if (!data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Opening chat…"
	});
	const lastMine = [...data.messages].reverse().find((message) => message.mine);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "mb-3 flex items-center gap-2",
			onClick: () => bag.go({
				name: "friend",
				userId: friendId
			}),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
				src: data.friend.avatarData,
				name: data.friend.displayName,
				size: "sm"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "font-semibold",
				children: data.friend.displayName
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			ref: scroller,
			className: "max-h-[55dvh] space-y-2 overflow-y-auto",
			children: data.messages.map((message) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => setReply(message.id),
				className: `block max-w-[85%] rounded-3xl px-4 py-2 text-left ${message.mine ? "ml-auto bg-cream text-cream-fg" : "bg-card text-fg"}`,
				children: [
					message.replyBody ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "mb-1 block text-xs opacity-70",
						children: message.replyBody
					}) : null,
					message.imageData ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: message.imageData,
						alt: "Shared in chat",
						className: "mb-1 max-h-56 rounded-2xl"
					}) : null,
					message.body ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: message.body }) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "mt-1 block text-xs opacity-60",
						children: relTime(message.createdAt)
					})
				]
			}, message.id))
		}),
		data.typing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-xs text-muted",
			children: "Typing…"
		}) : null,
		lastMine ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-1 text-right text-xs text-muted",
			children: lastMine.readAt ? "Read" : "Delivered"
		}) : null,
		reply ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "mt-2 text-xs text-muted",
			children: ["Replying · ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => setReply(null),
				children: "cancel"
			})]
		}) : null,
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			className: "mt-3 flex gap-2",
			onSubmit: (event) => {
				event.preventDefault();
				send(null);
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "text-sm text-muted",
					onClick: () => fileRef.current?.click(),
					"aria-label": "Send a photo",
					children: "Photo"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					value: body,
					onChange: (event) => {
						setBody(event.target.value);
						setTyping({ data: friendId }).catch(() => void 0);
					},
					className: "h-12 flex-1 rounded-full border border-line bg-nav px-4 outline-none",
					placeholder: "Message"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "submit",
					className: "rounded-full bg-cream px-4 font-semibold text-cream-fg",
					children: "Send"
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			ref: fileRef,
			type: "file",
			accept: "image/*",
			className: "hidden",
			onChange: (event) => {
				const file = event.target.files?.[0];
				if (!file) return;
				blobToJpeg(file, 1e3, .82).then((image) => send(image)).catch((caught) => setError(errText(caught)));
			}
		}),
		error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-sm text-danger",
			children: error
		}) : null
	] });
}
function MemoriesScreen({ bag }) {
	const [items, setItems] = (0, import_react.useState)(null);
	const [day, setDay] = (0, import_react.useState)("");
	const [open, setOpen] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	function load() {
		listMemories().then(setItems).catch((caught) => setError(errText(caught)));
	}
	(0, import_react.useEffect)(load, []);
	const month = (0, import_react.useMemo)(() => buildMonth(/* @__PURE__ */ new Date(), items ?? []), [items]);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-danger",
		children: error
	});
	if (!items) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Loading memories…"
	});
	if (items.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-[70dvh] flex-col justify-center",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-4xl font-extrabold tracking-tight",
				children: "No memories yet"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-muted",
				children: "Save a photo from the camera to see it here."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => bag.go({
					name: "camera",
					mode: "memory"
				}),
				className: "mt-8 flex h-14 w-full items-center justify-center rounded-full bg-cream font-semibold text-cream-fg",
				children: "Open camera"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-sm text-muted",
				children: "Saving a photo here does not share it."
			})
		]
	});
	const shown = items.filter((item) => !day || dayKey(item.createdAt) === day);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid grid-cols-7 gap-1 text-center text-xs text-muted",
			children: [[
				"S",
				"M",
				"T",
				"W",
				"T",
				"F",
				"S"
			].map((label, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }, `${label}${index}`)), month.cells.map((cell, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				disabled: !cell.day,
				onClick: () => cell.iso && setDay(cell.iso === day ? "" : cell.iso),
				className: `h-10 rounded-full ${cell.iso === day ? "bg-sun text-ink" : ""} ${cell.count ? "font-bold text-fg" : ""}`,
				children: cell.day || ""
			}, index))]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mt-4 grid grid-cols-3 gap-1",
			children: shown.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => {
					openMemory({ data: item.id }).then(setOpen).catch((caught) => bag.say(errText(caught)));
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: item.thumbData,
					alt: item.caption || "Private memory",
					className: "aspect-square w-full rounded-xl object-cover"
				})
			}, item.id))
		}),
		open?.imageData ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: open.imageData,
					alt: open.caption || "Private memory",
					className: "w-full rounded-card"
				}),
				open.caption ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2",
					children: open.caption
				}) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "mt-3 text-sm text-danger",
					onClick: () => {
						deleteMemory({ data: open.id }).then(() => {
							setOpen(null);
							load();
						});
					},
					children: "Delete memory"
				})
			]
		}) : null
	] });
}
function buildMonth(anchor, items) {
	const year = anchor.getFullYear();
	const month = anchor.getMonth();
	const first = new Date(year, month, 1).getDay();
	const count = new Date(year, month + 1, 0).getDate();
	const cells = [];
	for (let i = 0; i < first; i += 1) cells.push({
		day: 0,
		iso: "",
		count: 0
	});
	for (let day = 1; day <= count; day += 1) {
		const iso = `${year}-${`${month + 1}`.padStart(2, "0")}-${`${day}`.padStart(2, "0")}`;
		cells.push({
			day,
			iso,
			count: items.filter((item) => dayKey(item.createdAt) === iso).length
		});
	}
	return { cells };
}
function SetupScreen({ me, onDone }) {
	const [name, setName] = (0, import_react.useState)(me.displayName);
	const [username, setUsername] = (0, import_react.useState)(me.username);
	const [error, setError] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg px-6 py-10 text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-10 text-4xl font-extrabold tracking-tight",
				children: "What should friends call you?"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-muted",
				children: "This is how you show up when someone searches."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "mt-8 space-y-4",
				onSubmit: (event) => {
					event.preventDefault();
					setBusy(true);
					saveProfile({ data: {
						displayName: name,
						username,
						bio: me.bio,
						avatarData: me.avatarData,
						finishSetup: true
					} }).then(onDone).catch((caught) => {
						setError(errText(caught));
						setBusy(false);
					});
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Name",
						value: name,
						onChange: setName
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Username",
						value: username,
						onChange: setUsername
					}),
					error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-danger",
						children: error
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
						type: "submit",
						disabled: busy,
						children: "Continue"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "mt-4 text-sm text-muted",
				onClick: () => {
					skipSetup().then(onDone).catch((caught) => setError(errText(caught)));
				},
				children: [
					"Keep ",
					me.username,
					" for now"
				]
			})
		]
	});
}
function FriendsScreen({ bag }) {
	const [query, setQuery] = (0, import_react.useState)("");
	const [hits, setHits] = (0, import_react.useState)([]);
	const [friends, setFriends] = (0, import_react.useState)([]);
	const [error, setError] = (0, import_react.useState)("");
	function refresh() {
		listFriends().then(setFriends).catch((caught) => setError(errText(caught)));
	}
	(0, import_react.useEffect)(() => {
		refresh();
		const code = new URLSearchParams(window.location.search).get("code");
		if (code) {
			setQuery(code);
			searchPeople({ data: code }).then(setHits).catch(() => void 0);
		}
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-card bg-card px-4 py-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: "Your invite code"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-2xl font-extrabold tracking-wide",
						children: bag.me.inviteCode
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "mt-3 text-sm font-semibold text-sun",
						onClick: () => {
							const link = `${window.location.origin}/?code=${bag.me.inviteCode}`;
							navigator.clipboard?.writeText(link).then(() => bag.say("Invite link copied."), () => bag.say(bag.me.inviteCode));
						},
						children: "Copy invite link"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "flex gap-2",
				onSubmit: (event) => {
					event.preventDefault();
					setError("");
					searchPeople({ data: query }).then(setHits).catch((caught) => setError(errText(caught)));
				},
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					value: query,
					onChange: (event) => setQuery(event.target.value),
					placeholder: "Username or invite code",
					className: "h-12 flex-1 rounded-full border border-line bg-nav px-4 outline-none"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "submit",
					className: "h-12 rounded-full bg-cream px-4 font-semibold text-cream-fg",
					children: "Search"
				})]
			}),
			error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-danger",
				children: error
			}) : null,
			bag.me.incoming.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-semibold text-muted",
				children: "Requests"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "mt-2 space-y-3",
				children: bag.me.incoming.map((person) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
					className: "flex items-center gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
							src: person.avatarData,
							name: person.displayName,
							size: "sm"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block truncate font-semibold",
								children: person.displayName
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "block text-sm text-muted",
								children: ["@", person.username]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg",
							onClick: () => {
								respondRequest({ data: {
									id: person.id,
									accept: true
								} }).then((next) => {
									bag.reloadMe();
									bag.say(`You and ${person.displayName} are friends.`);
									return next;
								}).then(() => refresh()).catch((caught) => bag.say(errText(caught)));
							},
							children: "Accept"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "text-sm text-muted",
							onClick: () => {
								respondRequest({ data: {
									id: person.id,
									accept: false
								} }).then(() => bag.reloadMe());
							},
							children: "Decline"
						})
					]
				}, person.id))
			})] }) : null,
			hits.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "space-y-3",
				children: hits.map((hit) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
					className: "flex items-center gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
							src: hit.avatarData,
							name: hit.displayName,
							size: "sm"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block font-semibold",
								children: hit.displayName
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "block text-sm text-muted",
								children: ["@", hit.username]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HitAction, {
							hit,
							onDone: () => {
								bag.reloadMe();
								refresh();
								searchPeople({ data: query }).then(setHits);
							},
							say: bag.say
						})
					]
				}, hit.userId))
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-semibold text-muted",
				children: "Your friends"
			}), friends.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm text-muted",
				children: "No friends yet. Search a username or share your code."
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "mt-2 space-y-3",
				children: friends.map((friend) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendRow, {
					friend,
					onOpen: () => bag.go({
						name: "friend",
						userId: friend.userId
					}),
					onChange: refresh,
					say: bag.say,
					reload: bag.reloadMe
				}, friend.userId))
			})] })
		]
	});
}
function HitAction({ hit, onDone, say }) {
	if (hit.relation === "friends") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-sm text-muted",
		children: "Friends"
	});
	if (hit.relation === "blocked") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-sm text-muted",
		children: "Blocked"
	});
	if (hit.relation === "out" && hit.requestId) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: "text-sm text-muted",
		onClick: () => {
			cancelRequest({ data: hit.requestId }).then(onDone).catch((e) => say(errText(e)));
		},
		children: "Cancel"
	});
	if (hit.relation === "in" && hit.requestId) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: "rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg",
		onClick: () => {
			respondRequest({ data: {
				id: hit.requestId,
				accept: true
			} }).then(onDone).catch((e) => say(errText(e)));
		},
		children: "Accept"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: "rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg",
		onClick: () => {
			sendRequest({ data: {
				userId: hit.userId,
				code: ""
			} }).then(() => {
				say("Request sent.");
				onDone();
			}).catch((e) => say(errText(e)));
		},
		children: "Add"
	});
}
function FriendRow({ friend, onOpen, onChange, say, reload }) {
	const [reason, setReason] = (0, import_react.useState)("");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "rounded-2xl bg-nav px-3 py-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "flex w-full items-center gap-3 text-left",
				onClick: onOpen,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					src: friend.avatarData,
					name: friend.displayName,
					size: "sm"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block font-semibold",
					children: friend.displayName
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "block text-sm text-muted",
					children: ["@", friend.username]
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-3 flex flex-wrap gap-3 text-sm",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							setFavorite({ data: {
								userId: friend.userId,
								favorite: !friend.favorite
							} }).then(onChange);
						},
						children: friend.favorite ? "Unfavorite" : "Favorite"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							unfriend({ data: friend.userId }).then(async () => {
								await reload();
								onChange();
								say("Removed. Their photos leave your widget.");
							}).catch((e) => say(errText(e)));
						},
						children: "Unfriend"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							blockPerson({ data: friend.userId }).then(async () => {
								await reload();
								onChange();
								say("Blocked. Shared photos are hidden.");
							}).catch((e) => say(errText(e)));
						},
						children: "Block"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "mt-3 flex gap-2",
				onSubmit: (event) => {
					event.preventDefault();
					sendReport({ data: {
						userId: friend.userId,
						reason
					} }).then(() => {
						setReason("");
						say("Report sent.");
					}).catch((e) => say(errText(e)));
				},
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					value: reason,
					onChange: (event) => setReason(event.target.value),
					placeholder: "Report reason",
					className: "h-10 flex-1 rounded-full border border-line bg-bg px-3 text-sm outline-none"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "submit",
					className: "text-sm text-muted",
					children: "Report"
				})]
			})
		]
	});
}
function ShareScreen({ bag }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted",
				children: "A small thing, just for one friend."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => bag.go({ name: "ask" }),
				className: "w-full rounded-card bg-peach p-5 text-left text-ink",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "size-6" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "mt-3 text-2xl font-extrabold",
						children: "Ask for a Moment"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm",
						children: "Ask them to send a photo of lunch, a view, or right now."
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => bag.go({ name: "doodle" }),
						className: "min-h-40 rounded-card bg-lilac p-4 text-left text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "size-6" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-3 text-xl font-extrabold",
							children: "Doodle"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => bag.go({ name: "ping" }),
						className: "min-h-40 rounded-card bg-mint p-4 text-left text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "size-6" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-3 text-xl font-extrabold",
							children: "Ping"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => bag.go({ name: "poll" }),
						className: "min-h-40 rounded-card bg-sky p-4 text-left text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Columns2, { className: "size-6" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-3 text-xl font-extrabold",
							children: "This or That"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => bag.go({ name: "together" }),
						className: "min-h-40 rounded-card bg-blush p-4 text-left text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "size-6" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-3 text-xl font-extrabold",
							children: "Together"
						})]
					})
				]
			})
		]
	});
}
function useFriends() {
	const [friends, setFriends] = (0, import_react.useState)([]);
	(0, import_react.useEffect)(() => {
		listFriends().then(setFriends).catch(() => void 0);
	}, []);
	return friends;
}
function AskScreen({ bag, id }) {
	const friends = useFriends();
	const [friendId, setFriendId] = (0, import_react.useState)("");
	const [prompt, setPrompt] = (0, import_react.useState)("What are you looking at right now?");
	const [items, setItems] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		listInteractions().then(setItems).catch(() => void 0);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap gap-2",
				children: [
					"What are you looking at right now?",
					"Show me lunch.",
					"Send the view from your window."
				].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setPrompt(item),
					className: "rounded-full bg-card px-3 py-2 text-sm",
					children: item
				}, item))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
				value: prompt,
				onChange: (event) => setPrompt(event.target.value),
				className: "h-24 w-full rounded-2xl border border-line bg-nav p-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
				friends,
				selected: friendId ? [friendId] : [],
				onToggle: setFriendId
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				onClick: () => {
					sendAsk({ data: {
						friendId,
						prompt
					} }).then(async () => {
						await bag.reloadHome();
						bag.say("Asked. They’ll get a notification.");
						bag.back();
					}).catch((error) => bag.say(errText(error)));
				},
				children: "Send ask"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "pt-4 font-bold",
				children: "Waiting"
			}),
			(items?.asks ?? []).map((ask) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `rounded-2xl bg-card p-3 ${id === ask.id ? "ring-2 ring-sun" : ""}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-semibold",
						children: ask.personName
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: ask.prompt
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-1 text-xs text-muted",
						children: [
							ask.direction === "in" ? "For you" : "You asked",
							" · ",
							ask.status
						]
					}),
					ask.direction === "in" && ask.status === "pending" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "mt-3 h-11 rounded-full bg-cream px-4 text-sm font-semibold text-cream-fg",
						onClick: () => bag.go({
							name: "camera",
							mode: "ask",
							askId: ask.id
						}),
						children: "Reply with camera"
					}) : null
				]
			}, ask.id))
		]
	});
}
function PingScreen({ bag, id }) {
	const friends = useFriends();
	const [friendId, setFriendId] = (0, import_react.useState)("");
	const [message, setMessage] = (0, import_react.useState)("Thinking of you");
	const [items, setItems] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		listInteractions().then((next) => {
			setItems(next);
			if (id) {
				const ping = next.pings.find((item) => item.id === id);
				if (ping && !ping.seen) seePing({ data: id }).then(() => bag.reloadHome());
			}
		});
	}, [id, bag]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			[
				"Thinking of you",
				"Hey",
				"Look up"
			].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => setMessage(item),
				className: "mr-2 rounded-full bg-mint px-3 py-2 text-sm text-ink",
				children: item
			}, item)),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: message,
				onChange: (event) => setMessage(event.target.value),
				className: "h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
				friends,
				selected: friendId ? [friendId] : [],
				onToggle: setFriendId
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				onClick: () => {
					sendPing({ data: {
						friendId,
						message
					} }).then(async () => {
						await bag.reloadHome();
						bag.say("Ping sent.");
						bag.back();
					}).catch((error) => bag.say(errText(error)));
				},
				children: "Send ping"
			}),
			(items?.pings ?? []).map((ping) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "block w-full rounded-2xl bg-card p-3 text-left",
				onClick: () => {
					seePing({ data: ping.id }).then(() => bag.reloadHome());
				},
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-semibold",
					children: ping.fromName
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "mt-1 block text-sm text-muted",
					children: ping.message
				})]
			}, ping.id))
		]
	});
}
function PollScreen({ bag, id }) {
	const friends = useFriends();
	const [friendId, setFriendId] = (0, import_react.useState)("");
	const [prompt, setPrompt] = (0, import_react.useState)("");
	const [optionA, setOptionA] = (0, import_react.useState)("");
	const [optionB, setOptionB] = (0, import_react.useState)("");
	const [items, setItems] = (0, import_react.useState)(null);
	function load() {
		listInteractions().then(setItems).catch((error) => bag.say(errText(error)));
	}
	(0, import_react.useEffect)(load, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: prompt,
				onChange: (e) => setPrompt(e.target.value),
				placeholder: "Question",
				className: "h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: optionA,
				onChange: (e) => setOptionA(e.target.value),
				placeholder: "Choice A",
				className: "h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: optionB,
				onChange: (e) => setOptionB(e.target.value),
				placeholder: "Choice B",
				className: "h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
				friends,
				selected: friendId ? [friendId] : [],
				onToggle: setFriendId
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				onClick: () => {
					sendPoll({ data: {
						friendId,
						prompt,
						optionA,
						optionB,
						imageA: null,
						imageB: null
					} }).then(async () => {
						await bag.reloadHome();
						bag.say("Question sent.");
						load();
					}).catch((error) => bag.say(errText(error)));
				},
				children: "Send"
			}),
			(items?.polls ?? []).map((poll) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: `rounded-card bg-sky p-4 text-ink ${id === poll.id ? "ring-2 ring-sun" : ""}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-lg font-extrabold",
						children: poll.prompt
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm",
						children: poll.mineIsAuthor ? `To ${poll.recipientName}` : `From ${poll.authorName}`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-3 grid grid-cols-2 gap-2",
						children: ["a", "b"].map((choice) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: poll.status !== "open",
							onClick: () => {
								answerPoll({ data: {
									id: poll.id,
									choice
								} }).then(() => {
									bag.say("Answer saved.");
									load();
								}).catch((error) => bag.say(errText(error)));
							},
							className: `rounded-2xl bg-bg/10 px-3 py-4 text-left font-semibold ${poll.myChoice === choice ? "bg-bg text-fg" : ""}`,
							children: [choice === "a" ? poll.optionA : poll.optionB, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "mt-1 block text-xs font-normal",
								children: [poll.myChoice === choice ? "You" : "", poll.theirChoice === choice ? " Them" : ""]
							})]
						}, choice))
					})
				]
			}, poll.id))
		]
	});
}
function TogetherScreen({ bag, id }) {
	const friends = useFriends();
	const [friendId, setFriendId] = (0, import_react.useState)("");
	const [prompt, setPrompt] = (0, import_react.useState)("Right now");
	const [items, setItems] = (0, import_react.useState)(null);
	function load() {
		listInteractions().then(setItems).catch(() => void 0);
	}
	(0, import_react.useEffect)(load, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: prompt,
				onChange: (e) => setPrompt(e.target.value),
				className: "h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
				friends,
				selected: friendId ? [friendId] : [],
				onToggle: setFriendId
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				onClick: () => {
					startTogether({ data: {
						friendId,
						prompt
					} }).then(async () => {
						await bag.reloadHome();
						bag.say("Invite sent. Photos stay hidden until you both send one.");
						load();
					}).catch((error) => bag.say(errText(error)));
				},
				children: "Start together moment"
			}),
			(items?.togethers ?? []).map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: `rounded-card bg-blush p-4 text-ink ${id === item.id ? "ring-2 ring-ink" : ""}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-extrabold",
						children: item.partnerName
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-sm",
						children: [
							item.prompt || "Together",
							" · ",
							item.status
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 grid grid-cols-2 gap-2",
						children: [item.mineImage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: item.mineImage,
							alt: "Your photo",
							className: "aspect-square rounded-2xl object-cover"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid aspect-square place-items-center rounded-2xl bg-bg/10 text-sm",
							children: "Your photo"
						}), item.theirImage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: item.theirImage,
							alt: "Their photo",
							className: "aspect-square rounded-2xl object-cover"
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid aspect-square place-items-center rounded-2xl bg-bg/10 text-center text-sm",
							children: item.theirIn ? "Hidden until you both finish" : "Waiting for them"
						})]
					}),
					item.status === "pending" && !item.mineIn ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "mt-3 h-11 w-full rounded-full bg-ink font-semibold text-on-photo",
						onClick: () => bag.go({
							name: "camera",
							mode: "together",
							togetherId: item.id
						}),
						children: "Add your photo"
					}) : null,
					item.status === "pending" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "mt-2 text-sm",
						onClick: () => {
							cancelTogether({ data: item.id }).then(() => {
								bag.say("Cancelled.");
								load();
							});
						},
						children: "Cancel"
					}) : null
				]
			}, item.id))
		]
	});
}
function DoodleScreen({ bag }) {
	const canvasRef = (0, import_react.useRef)(null);
	const drawing = (0, import_react.useRef)(false);
	const [color, setColor] = (0, import_react.useState)("#ffdf00");
	const [eraser, setEraser] = (0, import_react.useState)(false);
	const [friends, setFriends] = (0, import_react.useState)([]);
	const [friendId, setFriendId] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		listFriends().then(setFriends);
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.fillStyle = "#000000";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	}, []);
	function pos(event) {
		const rect = event.currentTarget.getBoundingClientRect();
		return {
			x: (event.clientX - rect.left) / rect.width * event.currentTarget.width,
			y: (event.clientY - rect.top) / rect.height * event.currentTarget.height
		};
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
				ref: canvasRef,
				width: 640,
				height: 640,
				className: "w-full touch-none rounded-card bg-ink",
				onPointerDown: (event) => {
					drawing.current = true;
					const ctx = canvasRef.current?.getContext("2d");
					if (!ctx) return;
					const point = pos(event);
					ctx.beginPath();
					ctx.moveTo(point.x, point.y);
				},
				onPointerMove: (event) => {
					if (!drawing.current) return;
					const ctx = canvasRef.current?.getContext("2d");
					if (!ctx) return;
					const point = pos(event);
					ctx.strokeStyle = eraser ? "#000000" : color;
					ctx.lineWidth = eraser ? 28 : 8;
					ctx.lineCap = "round";
					ctx.lineTo(point.x, point.y);
					ctx.stroke();
				},
				onPointerUp: () => {
					drawing.current = false;
				},
				onPointerLeave: () => {
					drawing.current = false;
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap gap-2",
				children: [
					[
						["bg-sun", "Sun"],
						["bg-blush", "Blush"],
						["bg-sky", "Sky"],
						["bg-mint", "Mint"],
						["bg-cream", "Cream"]
					].map(([swatch, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": label,
						onClick: (event) => {
							setColor(getComputedStyle(event.currentTarget).backgroundColor);
							setEraser(false);
						},
						className: `size-10 rounded-full border border-line ${swatch}`
					}, label)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "rounded-full bg-card px-3 text-sm",
						onClick: () => setEraser(true),
						children: "Eraser"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "rounded-full bg-card px-3 text-sm",
						onClick: () => {
							const canvas = canvasRef.current;
							const ctx = canvas?.getContext("2d");
							if (!canvas || !ctx) return;
							ctx.fillStyle = "#000000";
							ctx.fillRect(0, 0, canvas.width, canvas.height);
						},
						children: "Clear"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendPick, {
				friends,
				selected: friendId ? [friendId] : [],
				onToggle: setFriendId
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				onClick: () => {
					const canvas = canvasRef.current;
					if (!canvas || !friendId) {
						bag.say("Pick a friend.");
						return;
					}
					try {
						const image = canvasToJpeg(canvas, .85);
						const thumb = document.createElement("canvas");
						thumb.width = 480;
						thumb.height = 480;
						thumb.getContext("2d")?.drawImage(canvas, 0, 0, 480, 480);
						sharePhoto({ data: {
							imageData: image,
							thumbData: canvasToJpeg(thumb, .8),
							caption: "Doodle",
							recipientIds: [friendId],
							saveMemory: false,
							kind: "doodle"
						} }).then(async () => {
							await bag.reloadHome();
							bag.say("Doodle sent.");
							bag.back();
						}).catch((error) => bag.say(errText(error)));
					} catch (error) {
						bag.say(errText(error));
					}
				},
				children: "Send doodle"
			})
		]
	});
}
var subscribe = () => () => {};
function SettingsScreen({ bag, view }) {
	if (view.name === "edit") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Edit, { bag });
	if (view.name === "blocked") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blocked, { bag });
	if (view.name === "policy") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Policy, {});
	if (view.name === "help") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Help, {});
	if (view.name === "feedback") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Feedback, { bag });
	if (view.name === "gold") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gold, {});
	if (view.name === "notes") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notes, { bag });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Root, { bag });
}
function Root({ bag }) {
	const gate = (0, import_react.useSyncExternalStore)(subscribe, hasGateSessionMarker, () => false);
	const [phrase, setPhrase] = (0, import_react.useState)("");
	const [confirm, setConfirm] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Section, {
			label: "Account",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "flex w-full items-center gap-3 py-3 text-left",
				onClick: () => bag.go({ name: "edit" }),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					src: bag.me.avatarData,
					name: bag.me.displayName
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block font-semibold",
					children: bag.me.displayName
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "block text-sm text-muted",
					children: ["@", bag.me.username]
				})] })]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				title: "Edit profile",
				onClick: () => bag.go({ name: "edit" })
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Section, {
			label: "Membership",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				title: "Emigo Gold",
				detail: "Free",
				onClick: () => bag.go({ name: "gold" })
			})
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Section, {
			label: "Preferences",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Notifications" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Switch, {
						label: "Notifications",
						on: bag.me.notifications,
						onToggle: () => {
							const next = !bag.me.notifications;
							if (next && typeof Notification !== "undefined") Notification.requestPermission();
							saveSettings({ data: { notifications: next } }).then(() => bag.reloadMe()).catch((error) => bag.say(errText(error)));
						}
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex gap-2 py-3",
					children: ["ember", "light"].map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							saveSettings({ data: { theme } }).then(() => bag.reloadMe());
						},
						className: `h-11 flex-1 rounded-full ${bag.me.theme === theme ? "bg-cream text-cream-fg" : "bg-card"}`,
						children: theme === "ember" ? "Ember" : "Light"
					}, theme))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					title: "Widgets",
					detail: "Friends, fit, and what the photo shows",
					onClick: () => bag.go({ name: "widgets" })
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Section, {
			label: "Privacy",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					title: "Blocked accounts",
					onClick: () => bag.go({ name: "blocked" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Discoverable" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Switch, {
						label: "Discoverable",
						on: bag.me.discoverable,
						onToggle: () => {
							saveSettings({ data: { discoverable: !bag.me.discoverable } }).then(() => bag.reloadMe());
						}
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-sm",
						children: "Who can request"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "text-sm font-semibold",
						onClick: () => {
							saveSettings({ data: { requestsMode: bag.me.requestsMode === "everyone" ? "code_only" : "everyone" } }).then(() => bag.reloadMe());
						},
						children: bag.me.requestsMode === "everyone" ? "Everyone" : "Invite code"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					title: "Privacy policy",
					onClick: () => bag.go({ name: "policy" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					title: "Export my data",
					onClick: () => {
						exportMine().then((pack) => {
							const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
							const url = URL.createObjectURL(blob);
							const link = document.createElement("a");
							link.href = url;
							link.download = "emigo-export.json";
							link.click();
							URL.revokeObjectURL(url);
						}).catch((error) => bag.say(errText(error)));
					}
				}),
				confirm ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					className: "py-3",
					onSubmit: (event) => {
						event.preventDefault();
						deleteAccount({ data: phrase }).then(async () => {
							clearWidgetCache();
							try {
								await signOut("/");
							} catch {
								window.location.href = "/";
							}
						}).catch((error) => bag.say(errText(error)));
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Type DELETE",
						value: phrase,
						onChange: setPhrase
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-3",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
							type: "submit",
							children: "Delete account"
						})
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "py-3 text-danger",
					onClick: () => setConfirm(true),
					children: "Delete account"
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Section, {
			label: "Support",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				title: "Help & support",
				onClick: () => bag.go({ name: "help" })
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				title: "Send feedback",
				onClick: () => bag.go({ name: "feedback" })
			})]
		}),
		!gate ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "mt-8 h-12 w-full rounded-full border border-line",
			onClick: () => {
				clearWidgetCache();
				signOut("/").catch(() => bag.say("Couldn’t sign out. Try again."));
			},
			children: "Sign out"
		}) : null
	] });
}
function Edit({ bag }) {
	const [name, setName] = (0, import_react.useState)(bag.me.displayName);
	const [username, setUsername] = (0, import_react.useState)(bag.me.username);
	const [bio, setBio] = (0, import_react.useState)(bag.me.bio);
	const [avatar, setAvatar] = (0, import_react.useState)(bag.me.avatarData);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		className: "space-y-4",
		onSubmit: (event) => {
			event.preventDefault();
			saveProfile({ data: {
				displayName: name,
				username,
				bio,
				avatarData: avatar,
				finishSetup: true
			} }).then(async () => {
				await bag.reloadMe();
				bag.say("Profile saved.");
				bag.back();
			}).catch((error) => bag.say(errText(error)));
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					src: avatar,
					name,
					size: "lg"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "text-sm font-semibold",
					children: ["Change photo", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "file",
						accept: "image/*",
						className: "hidden",
						onChange: (event) => {
							const file = event.target.files?.[0];
							if (!file) return;
							blobToJpeg(file, 256, .82).then(setAvatar).catch((error) => bag.say(errText(error)));
						}
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
				label: "Name",
				value: name,
				onChange: setName
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
				label: "Username",
				value: username,
				onChange: setUsername
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
				label: "Bio",
				value: bio,
				onChange: setBio
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
				type: "submit",
				children: "Save"
			})
		]
	});
}
function Blocked({ bag }) {
	const [people, setPeople] = (0, import_react.useState)([]);
	(0, import_react.useEffect)(() => {
		listBlocked().then(setPeople).catch((error) => bag.say(errText(error)));
	}, []);
	if (people.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "No blocked accounts."
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: "space-y-3",
		children: people.map((person) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: "flex items-center gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					src: person.avatarData,
					name: person.displayName,
					size: "sm"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "flex-1",
					children: person.displayName
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "text-sm",
					onClick: () => {
						unblockPerson({ data: person.userId }).then(() => setPeople((current) => current.filter((item) => item.userId !== person.userId)));
					},
					children: "Unblock"
				})
			]
		}, person.userId))
	});
}
function Policy() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-3 text-sm leading-6 text-muted",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Photos are private. Only the friends you pick can see a moment, and only while you stay friends." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Unfriend, block, delete, or sign out and those photos stop being available. Widgets drop them too." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Memories you save stay on your account and are not published." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Emigo does not ask for your location, contacts, or microphone." })
		]
	});
}
function Help() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 text-sm leading-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Add a friend with their username or invite code, then use the yellow camera to send a photo." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "The Moments grid keeps each friend’s newest photo. Home is the scroll of everything they sent you." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "A real iPhone or Android home-screen widget has to live in a native app. The Widgets screen here follows the same rules and updates while Emigo is open." })
		]
	});
}
function Feedback({ bag }) {
	const [message, setMessage] = (0, import_react.useState)("");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		className: "space-y-4",
		onSubmit: (event) => {
			event.preventDefault();
			sendFeedback({ data: message }).then(() => {
				bag.say("Thanks, we got it.");
				bag.back();
			}).catch((error) => bag.say(errText(error)));
		},
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
			value: message,
			onChange: (event) => setMessage(event.target.value),
			className: "h-40 w-full rounded-2xl border border-line bg-nav p-3 outline-none"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
			type: "submit",
			children: "Send"
		})]
	});
}
function Gold() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "text-3xl font-extrabold",
			children: "Emigo Gold"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-muted",
			children: "Current tier: Free"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-4 text-sm leading-6 text-muted",
			children: "Sharing, chat, memories, and widgets stay free. Gold is a future option and there is nothing to buy here."
		})
	] });
}
function Notes({ bag }) {
	const [notes, setNotes] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		readNotes().then(async (next) => {
			setNotes(next);
			await bag.reloadMe();
		}).catch((error) => bag.say(errText(error)));
	}, []);
	if (!notes) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "Loading…"
	});
	if (notes.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-muted",
		children: "You’re all caught up."
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: "space-y-3",
		children: notes.map((note) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "w-full rounded-2xl bg-card px-4 py-3 text-left",
			onClick: () => bag.openHref(note.href),
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block font-semibold",
					children: note.title
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block text-sm text-muted",
					children: note.body
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "mt-1 block text-xs text-muted",
					children: relTime(note.createdAt)
				})
			]
		}) }, note.id))
	});
}
var emptyForm = {
	id: 0,
	label: "Latest",
	mode: "any",
	friendId: "",
	fit: "fill",
	showName: true,
	showTime: true,
	size: "medium"
};
function WidgetScreen({ bag }) {
	const [slots, setSlots] = (0, import_react.useState)(null);
	const [friends, setFriends] = (0, import_react.useState)([]);
	const [form, setForm] = (0, import_react.useState)(emptyForm);
	const [editing, setEditing] = (0, import_react.useState)(false);
	const [cached, setCached] = (0, import_react.useState)(false);
	async function load() {
		try {
			const next = await listWidgets();
			setSlots(next);
			setCached(false);
			writeWidgetCache(bag.me.userId, next);
		} catch (error) {
			const stored = readWidgetCache(bag.me.userId);
			if (stored) {
				setSlots(stored);
				setCached(true);
			} else bag.say(errText(error));
		}
	}
	(0, import_react.useEffect)(() => {
		listFriends().then(setFriends);
		load();
		const timer = window.setInterval(() => {
			if (document.visibilityState === "visible") load();
		}, 12e3);
		return () => window.clearInterval(timer);
	}, [bag.me.userId]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm leading-6 text-muted",
				children: "Android and iOS can pin a live photo on the home screen only from their own apps, and the system chooses when that widget refreshes. This browser can’t install that. The cards below use the same rules: a friend’s newest photo replaces the last one, it stays if you go offline, and it clears if you sign out, unfriend, or block them."
			}),
			cached ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted",
				children: "Offline — last saved widget photo."
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "text-sm font-semibold",
				onClick: () => void load(),
				children: "Refresh now"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4",
				children: [(slots ?? []).map((slot) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WidgetCard, {
					slot,
					onEdit: () => {
						setForm({
							id: slot.id,
							label: slot.label,
							mode: slot.mode,
							friendId: slot.friendId ?? "",
							fit: slot.fit,
							showName: slot.showName,
							showTime: slot.showTime,
							size: slot.size
						});
						setEditing(true);
					},
					onDelete: () => {
						deleteWidget({ data: slot.id }).then(() => {
							clearWidgetCache();
							load();
						});
					}
				}, slot.id)), slots && slots.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid h-48 place-items-center rounded-card bg-card text-sm text-muted",
					children: "No widget yet"
				}) : null]
			}),
			editing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "space-y-3 rounded-card bg-nav p-4",
				onSubmit: (event) => {
					event.preventDefault();
					saveWidget({ data: {
						id: form.id,
						label: form.label,
						mode: form.mode,
						friendId: form.friendId || null,
						fit: form.fit,
						showName: form.showName,
						showTime: form.showTime,
						size: form.size
					} }).then(() => {
						setEditing(false);
						setForm(emptyForm);
						return load();
					}).catch((error) => bag.say(errText(error)));
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						value: form.label,
						onChange: (e) => setForm({
							...form,
							label: e.target.value
						}),
						className: "h-11 w-full rounded-full bg-bg px-3 outline-none"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex gap-2",
						children: [
							"any",
							"friend",
							"favorites"
						].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setForm({
								...form,
								mode
							}),
							className: `h-10 flex-1 rounded-full text-sm ${form.mode === mode ? "bg-cream text-cream-fg" : "bg-card"}`,
							children: mode === "any" ? "Anyone" : mode === "friend" ? "One friend" : "Favorites"
						}, mode))
					}),
					form.mode === "friend" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
						value: form.friendId,
						onChange: (e) => setForm({
							...form,
							friendId: e.target.value
						}),
						className: "h-11 w-full rounded-full bg-bg px-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: "",
							children: "Choose"
						}), friends.map((friend) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: friend.userId,
							children: friend.displayName
						}, friend.userId))]
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex gap-2",
						children: [
							"small",
							"medium",
							"large"
						].map((size) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setForm({
								...form,
								size
							}),
							className: `h-10 flex-1 rounded-full text-sm capitalize ${form.size === size ? "bg-sun text-ink" : "bg-card"}`,
							children: size
						}, size))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setForm({
									...form,
									fit: form.fit === "fill" ? "fit" : "fill"
								}),
								className: "h-10 flex-1 rounded-full bg-card text-sm",
								children: form.fit === "fill" ? "Fill" : "Fit"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setForm({
									...form,
									showName: !form.showName
								}),
								className: "h-10 flex-1 rounded-full bg-card text-sm",
								children: ["Name ", form.showName ? "on" : "off"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setForm({
									...form,
									showTime: !form.showTime
								}),
								className: "h-10 flex-1 rounded-full bg-card text-sm",
								children: ["Time ", form.showTime ? "on" : "off"]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						className: "h-12 w-full rounded-full bg-cream font-semibold text-cream-fg",
						children: "Save widget"
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "h-12 w-full rounded-full bg-cream font-semibold text-cream-fg",
				onClick: () => {
					setForm(emptyForm);
					setEditing(true);
				},
				children: "Add widget"
			})
		]
	});
}
function WidgetCard({ slot, onEdit, onDelete }) {
	const height = slot.size === "small" ? "h-36" : slot.size === "large" ? "h-80" : "h-56";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: `relative overflow-hidden rounded-card bg-card ${height}`,
		children: [slot.moment ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: slot.moment.imageData,
			alt: slot.moment.caption || `Photo from ${slot.moment.authorName}`,
			className: `size-full ${slot.fit === "fit" ? "object-contain" : "object-cover"}`
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid size-full place-items-center px-6 text-center text-sm text-muted",
			children: [
				"No photo for ",
				slot.label,
				" yet"
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-linear-to-t from-ink/70 to-transparent p-3 text-on-photo",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs opacity-80",
					children: slot.label
				}),
				slot.showName && slot.moment ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-semibold",
					children: slot.moment.authorName
				}) : null,
				slot.showTime && slot.moment ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs opacity-80",
					children: relTime(slot.moment.createdAt)
				}) : null,
				slot.ping ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs",
					children: ["Ping: ", slot.ping]
				}) : null
			] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex gap-2 text-xs",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onEdit,
					children: "Edit"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onDelete,
					children: "Remove"
				})]
			})]
		})]
	});
}
function viewFromHref(href) {
	if (href.startsWith("moment:")) return {
		name: "moment",
		id: Number(href.slice(7)) || 0
	};
	if (href.startsWith("thread:")) return {
		name: "thread",
		friendId: href.slice(7)
	};
	if (href.startsWith("together:")) return {
		name: "together",
		id: Number(href.slice(9)) || 0
	};
	if (href.startsWith("poll:")) return {
		name: "poll",
		id: Number(href.slice(5)) || 0
	};
	if (href.startsWith("ask:")) return {
		name: "ask",
		id: Number(href.slice(4)) || 0
	};
	if (href.startsWith("ping:")) return {
		name: "ping",
		id: Number(href.slice(5)) || 0
	};
	if (href === "friends") return { name: "friends" };
	if (href === "share") return { name: "share" };
	return { name: "notes" };
}
var TITLES = {
	memories: "Memories",
	chat: "Chat",
	settings: "Settings",
	share: "Share a moment",
	friends: "Friends",
	widgets: "Widgets",
	notes: "Notifications",
	blocked: "Blocked",
	edit: "Edit profile",
	policy: "Privacy",
	help: "Help",
	feedback: "Feedback",
	gold: "Emigo Gold",
	moment: "Photo",
	friend: "Friend",
	thread: "Chat",
	doodle: "Doodle",
	ask: "Ask for a moment",
	ping: "Ping",
	poll: "This or That",
	together: "Together"
};
function titleFor(view) {
	return TITLES[view.name] ?? "Emigo";
}
function showsNav(view) {
	return view.name === "home" || view.name === "moments" || view.name === "memories" || view.name === "chat" || view.name === "settings";
}
function showsHomeHeader(view) {
	return view.name === "home" || view.name === "moments";
}
function EmigoApp() {
	const [me, setMe] = (0, import_react.useState)(null);
	const [home, setHome] = (0, import_react.useState)(null);
	const [stack, setStack] = (0, import_react.useState)([{ name: "home" }]);
	const [toast, setToast] = (0, import_react.useState)("");
	const [offline, setOffline] = (0, import_react.useState)(false);
	const [failed, setFailed] = (0, import_react.useState)("");
	const seenNote = (0, import_react.useRef)(null);
	const view = stack[stack.length - 1] ?? { name: "home" };
	const say = (0, import_react.useCallback)((message) => {
		setToast(message);
		window.setTimeout(() => setToast(""), 2600);
	}, []);
	const reloadMe = (0, import_react.useCallback)(async () => {
		const next = await getMe();
		setMe(next);
		return next;
	}, []);
	const reloadHome = (0, import_react.useCallback)(async () => {
		const next = await loadHome();
		setHome(next);
		setOffline(false);
		const fresh = next.notifications.filter((note) => !note.read);
		const maxId = fresh.reduce((max, note) => Math.max(max, note.id), 0);
		if (seenNote.current == null) seenNote.current = maxId;
		else if (maxId > seenNote.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
			const note = fresh.find((item) => item.id === maxId);
			if (note) {
				const popup = new Notification(note.title, { body: note.body });
				popup.onclick = () => {
					window.focus();
					setStack((current) => [...current, viewFromHref(note.href)]);
				};
			}
			seenNote.current = maxId;
		}
	}, []);
	(0, import_react.useEffect)(() => {
		let stop = false;
		(async () => {
			try {
				await reloadMe();
				await reloadHome();
				await touchDevice({ data: deviceId() });
			} catch (error) {
				if (!stop) setFailed(errText(error));
			}
		})();
		const timer = window.setInterval(() => {
			if (document.visibilityState !== "visible") return;
			reloadHome().catch(() => setOffline(true));
			reloadMe().catch(() => void 0);
		}, 12e3);
		const onOff = () => setOffline(!navigator.onLine);
		window.addEventListener("offline", onOff);
		window.addEventListener("online", onOff);
		return () => {
			stop = true;
			window.clearInterval(timer);
			window.removeEventListener("offline", onOff);
			window.removeEventListener("online", onOff);
		};
	}, [reloadHome, reloadMe]);
	(0, import_react.useEffect)(() => {
		if (!me) return;
		document.documentElement.classList.toggle("theme-light", me.theme === "light");
	}, [me]);
	const go = (next) => setStack((current) => [...current, next]);
	const replace = (next) => setStack([next]);
	const back = () => setStack((current) => current.length > 1 ? current.slice(0, -1) : current);
	if (failed && !me) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "mx-auto grid min-h-dvh w-full max-w-md place-items-center bg-bg px-6 text-center text-fg",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-6 text-muted",
				children: failed
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "mt-4 underline",
				onClick: () => window.location.reload(),
				children: "Try again"
			})
		] })
	});
	if (!me || !home) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "grid min-h-dvh place-items-center bg-bg text-fg",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {})
	});
	if (me.needsSetup) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SetupScreen, {
		me,
		onDone: (next) => {
			setMe(next);
		}
	});
	const bag = {
		me,
		home,
		offline,
		go,
		replace,
		back,
		say,
		reloadHome,
		reloadMe: async () => {
			await reloadMe();
		},
		openHref: (href) => go(viewFromHref(href))
	};
	const full = view.name === "camera";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg text-fg ${me.theme === "light" ? "theme-light" : ""}`,
		children: [
			toast ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "fixed top-4 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-full bg-cream px-4 py-3 text-center text-sm font-medium text-cream-fg",
				role: "status",
				children: toast
			}) : null,
			showsHomeHeader(view) ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "px-5 pt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "relative grid size-11 place-items-center",
							"aria-label": "Notifications",
							onClick: () => go({ name: "notes" }),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "size-6" }), me.unreadNotes > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "absolute top-2 right-2 size-2 rounded-full bg-sun" }) : null]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "grid size-11 place-items-center",
							"aria-label": "Share a moment",
							onClick: () => go({ name: "share" }),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "size-6" })
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex gap-6",
					role: "tablist",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tab, {
						on: view.name === "home",
						onClick: () => replace({ name: "home" }),
						children: "Home"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tab, {
						on: view.name === "moments",
						onClick: () => replace({ name: "moments" }),
						children: "Moments"
					})]
				})]
			}) : null,
			!full && !showsHomeHeader(view) ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Header, {
				title: titleFor(view),
				onBack: back
			}) : null,
			offline ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "px-5 pb-2 text-sm text-muted",
				children: "Offline. Showing the last photos that already loaded."
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-h-0 flex-1 overflow-y-auto px-5 pb-4",
				children: [
					view.name === "home" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HomeScreen, { bag }) : null,
					view.name === "moments" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MomentsScreen, { bag }) : null,
					view.name === "moment" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MomentScreen, {
						bag,
						id: view.id
					}) : null,
					view.name === "friend" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AlbumScreen, {
						bag,
						userId: view.userId
					}) : null,
					view.name === "camera" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CameraScreen, {
						bag,
						view
					}) : null,
					view.name === "memories" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MemoriesScreen, { bag }) : null,
					view.name === "chat" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatScreen, { bag }) : null,
					view.name === "thread" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ThreadScreen, {
						bag,
						friendId: view.friendId
					}) : null,
					view.name === "settings" || view.name === "edit" || view.name === "blocked" || view.name === "policy" || view.name === "help" || view.name === "feedback" || view.name === "gold" || view.name === "notes" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsScreen, {
						bag,
						view
					}) : null,
					view.name === "friends" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FriendsScreen, { bag }) : null,
					view.name === "share" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShareScreen, { bag }) : null,
					view.name === "ask" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AskScreen, {
						bag,
						id: view.id
					}) : null,
					view.name === "ping" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PingScreen, {
						bag,
						id: view.id
					}) : null,
					view.name === "poll" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PollScreen, {
						bag,
						id: view.id
					}) : null,
					view.name === "together" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TogetherScreen, {
						bag,
						id: view.id
					}) : null,
					view.name === "doodle" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DoodleScreen, { bag }) : null,
					view.name === "widgets" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WidgetScreen, { bag }) : null
				]
			}),
			showsNav(view) ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "relative border-t border-line bg-nav px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]",
				"aria-label": "Primary",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-5 items-end",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
							label: "Memories",
							on: view.name === "memories",
							onClick: () => replace({ name: "memories" }),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CalendarDays, { className: "size-6" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
							label: "Moments",
							on: view.name === "moments",
							onClick: () => replace({ name: "moments" }),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "size-6" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "-mt-7 grid place-items-center",
							"aria-label": "Camera",
							onClick: () => go({
								name: "camera",
								mode: "share"
							}),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "grid size-16 place-items-center rounded-full bg-sun text-ink shadow-lg",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, { className: "size-7" })
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
							label: "Chat",
							on: view.name === "chat",
							onClick: () => replace({ name: "chat" }),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "size-6" }), me.unreadMessages > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: "absolute -top-1 -right-1 size-2 rounded-full bg-sun" }) : null]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
							label: "Profile",
							on: view.name === "settings",
							onClick: () => replace({ name: "settings" }),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleUser, { className: "size-6" })
						})
					]
				})
			}) : null
		]
	});
}
function Tab({ children, on, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		role: "tab",
		"aria-selected": on,
		onClick,
		className: `border-b-2 pb-2 text-lg font-bold ${on ? "border-sun text-fg" : "border-transparent text-muted"}`,
		children
	});
}
function NavButton({ children, label, on, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		onClick,
		"aria-label": label,
		className: `grid h-12 place-items-center ${on ? "text-fg" : "text-muted"}`,
		children
	});
}
function Home() {
	const { user, isPending } = useCurrentUserState();
	if (isPending) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Boot, {});
	if (!user) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RedirectToSignIn, {});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmigoApp, {});
}
//#endregion
export { Home as component };
