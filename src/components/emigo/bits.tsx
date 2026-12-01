import type { ReactNode } from "react";
import type { Friend } from "@/lib/emigo/types";

export function errText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return "Something went wrong.";
}

export function Boot() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg text-fg">
      <Wordmark />
    </main>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid size-7 place-items-center rounded-full bg-sun" aria-hidden="true">
        <span className="size-3 rounded-full bg-ink ring-2 ring-bg" />
      </span>
      <span className="text-2xl font-extrabold tracking-tight">emigo</span>
    </span>
  );
}

export function Avatar({
  src,
  name,
  size = "md",
}: {
  src: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const box = size === "lg" ? "size-16 text-xl" : size === "sm" ? "size-9 text-sm" : "size-11 text-base";
  if (src) {
    return <img src={src} alt="" className={`${box} rounded-full object-cover`} />;
  }
  return (
    <span
      className={`${box} grid place-items-center rounded-full bg-card font-semibold text-fg`}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function CreamButton({
  children,
  onClick,
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 w-full items-center justify-center rounded-full bg-cream px-6 text-base font-semibold text-cream-fg disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-muted">{label}</span>
      <input
        value={value}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 w-full rounded-2xl border border-line bg-nav px-4 text-base text-fg outline-none placeholder:text-muted"
      />
    </label>
  );
}

export function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <header className="flex items-center gap-3 px-4 py-3">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="grid size-11 place-items-center rounded-full text-fg"
          aria-label="Back"
        >
          <Chevron />
        </button>
      ) : (
        <span className="size-11" />
      )}
      <h1 className="flex-1 text-center text-lg font-bold">{title}</h1>
      <span className="size-11" />
    </header>
  );
}

export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}

export function Switch({
  on,
  label,
  onToggle,
}: {
  on: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`relative h-7 w-12 rounded-full ${on ? "bg-sun" : "bg-card"}`}
    >
      <span
        className={`absolute top-0.5 size-6 rounded-full bg-cream ${on ? "left-5" : "left-0.5"}`}
      />
    </button>
  );
}

export function Row({
  title,
  detail,
  onClick,
}: {
  title: string;
  detail?: string;
  onClick?: () => void;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 border-b border-line py-4 text-left"
    >
      <span>
        <span className="block text-base font-medium">{title}</span>
        {detail ? <span className="mt-0.5 block text-sm text-muted">{detail}</span> : null}
      </span>
      {onClick ? <span className="text-muted">›</span> : null}
    </Comp>
  );
}

export function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">{label}</h2>
      <div className="mt-1">{children}</div>
    </section>
  );
}

export function FriendPick({
  friends,
  selected,
  onToggle,
}: {
  friends: Friend[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  if (friends.length === 0) {
    return <p className="text-sm text-muted">Add a friend before you can send this.</p>;
  }
  return (
    <ul className="space-y-2">
      {friends.map((friend) => {
        const on = selected.includes(friend.userId);
        return (
          <li key={friend.userId}>
            <button
              type="button"
              onClick={() => onToggle(friend.userId)}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ${on ? "bg-card" : ""}`}
              aria-pressed={on}
            >
              <Avatar src={friend.avatarData} name={friend.displayName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{friend.displayName}</span>
                <span className="block text-sm text-muted">@{friend.username}</span>
              </span>
              <span
                className={`grid size-6 place-items-center rounded-full border ${on ? "border-sun bg-sun text-ink" : "border-muted"}`}
                aria-hidden="true"
              >
                {on ? "✓" : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
