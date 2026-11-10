import { o as __toESM } from "../_runtime.mjs";
import { J as require_react, x as require_jsx_runtime, y as Navigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { r as signIn, t as authClient } from "./client-1vAx-gM_.mjs";
import { t as GROK_PROVIDERS } from "./server-CUaoxYEo.mjs";
import { d as errText, f as useCurrentUserState, i as Field, n as Boot, r as CreamButton, u as Wordmark } from "./bits-IfGMUhsL.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/login-DV_9M_Ue.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Login() {
	const { user, isPending } = useCurrentUserState();
	const [mode, setMode] = (0, import_react.useState)("up");
	const [name, setName] = (0, import_react.useState)("");
	const [email, setEmail] = (0, import_react.useState)("");
	const [password, setPassword] = (0, import_react.useState)("");
	const [error, setError] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	if (isPending) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Boot, {});
	if (user) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, { to: "/" });
	async function submit(event) {
		event.preventDefault();
		setError("");
		if (password.length < 8) {
			setError("Use at least 8 characters.");
			return;
		}
		setBusy(true);
		try {
			if (mode === "up") {
				const result = await authClient.signUp.email({
					email: email.trim(),
					password,
					name: name.trim() || "Friend",
					callbackURL: "/"
				});
				if (result.error) throw new Error(result.error.message || "Could not create the account.");
			} else {
				const result = await authClient.signIn.email({
					email: email.trim(),
					password,
					callbackURL: "/"
				});
				if (result.error) throw new Error(result.error.message || "Could not sign in.");
			}
			window.location.assign("/");
		} catch (caught) {
			setError(errText(caught));
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg px-6 py-10 text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-10 text-4xl font-extrabold tracking-tight",
				children: mode === "up" ? "Create your account" : "Welcome back"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-base text-muted",
				children: "Private photos for the friends you choose. No public feed."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: submit,
				className: "mt-8 space-y-4",
				children: [
					mode === "up" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Name",
						value: name,
						onChange: setName,
						autoComplete: "name"
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Email",
						type: "email",
						value: email,
						onChange: setEmail,
						autoComplete: "email"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Password",
						type: "password",
						value: password,
						onChange: setPassword,
						autoComplete: mode === "up" ? "new-password" : "current-password"
					}),
					error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-danger",
						role: "alert",
						children: error
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreamButton, {
						type: "submit",
						disabled: busy,
						children: busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "mt-4 text-sm text-muted",
				onClick: () => {
					setMode(mode === "up" ? "in" : "up");
					setError("");
				},
				children: mode === "up" ? "Already have an account? Sign in" : "New here? Create an account"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-xs leading-5 text-muted",
				children: "Password reset email isn’t available. If you lose a password, sign in with Google or X on a new account. Email addresses are stored but not confirmed by mail."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "my-8 h-px bg-line" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-3",
				children: GROK_PROVIDERS.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => void signIn(provider.providerId, { callbackURL: "/" }),
					className: "h-14 w-full rounded-full border border-line text-base font-semibold",
					children: ["Continue with ", provider.label]
				}, provider.providerId))
			})
		]
	});
}
//#endregion
export { Login as component };
