import { useState, type FormEvent } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, authClient, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Boot, CreamButton, Field, Wordmark, errText } from "@/components/emigo/bits";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isPending) return <Boot />;
  if (user) return <Navigate to="/" />;

  async function submit(event: FormEvent) {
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
          callbackURL: "/",
        });
        if (result.error) throw new Error(result.error.message || "Could not create the account.");
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: "/",
        });
        if (result.error) throw new Error(result.error.message || "Could not sign in.");
      }
      window.location.assign("/");
    } catch (caught) {
      setError(errText(caught));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg px-6 py-10 text-fg">
      <Wordmark />
      <h1 className="mt-10 text-4xl font-extrabold tracking-tight">
        {mode === "up" ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-3 text-base text-muted">
        Private photos for the friends you choose. No public feed.
      </p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "up" ? (
          <Field label="Name" value={name} onChange={setName} autoComplete="name" />
        ) : null}
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete={mode === "up" ? "new-password" : "current-password"}
        />
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <CreamButton type="submit" disabled={busy}>
          {busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}
        </CreamButton>
      </form>
      <button
        type="button"
        className="mt-4 text-sm text-muted"
        onClick={() => {
          setMode(mode === "up" ? "in" : "up");
          setError("");
        }}
      >
        {mode === "up" ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
      <p className="mt-3 text-xs leading-5 text-muted">
        Password reset email isn’t available. If you lose a password, sign in with Google or X
        on a new account. Email addresses are stored but not confirmed by mail.
      </p>
      <div className="my-8 h-px bg-line" />
      <div className="space-y-3">
        {GROK_PROVIDERS.map((provider) => (
          <button
            key={provider.providerId}
            type="button"
            onClick={() => void signIn(provider.providerId, { callbackURL: "/" })}
            className="h-14 w-full rounded-full border border-line text-base font-semibold"
          >
            Continue with {provider.label}
          </button>
        ))}
      </div>
    </main>
  );
}
