import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarHeart,
  Camera,
  Check,
  CheckCircle2,
  CloudRain,
  Copy,
  Heart,
  Layers,
  MessageCircle,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Send,
  Smile,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  addTogetherTask,
  loadTogether,
  pairWithFriend,
  saveCheckIn,
  saveTogetherDates,
  setTogetherTaskDone,
} from "@/lib/emigo/together.server";
import { sendPing } from "@/lib/emigo/server";
import type { Bag } from "./nav";
import type { MoodId, TogetherData } from "@/lib/emigo/types";
import { Avatar, errText } from "./bits";

const MOODS: { id: MoodId; label: string; Icon: typeof Sun }[] = [
  { id: "radiant", label: "Radiant", Icon: Sparkles },
  { id: "good", label: "Good", Icon: Smile },
  { id: "steady", label: "Steady", Icon: Minus },
  { id: "tired", label: "Tired", Icon: Moon },
  { id: "low", label: "Low", Icon: CloudRain },
];

const MOOD_LABEL: Record<MoodId, string> = {
  radiant: "radiant",
  good: "good",
  steady: "steady",
  tired: "tired",
  low: "low",
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDay(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

function countdownLabel(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function DashboardScreen({ bag }: { bag: Bag }) {
  const [data, setData] = useState<TogetherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const checkInRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const next = await loadTogether();
      setData(next);
      setLoadError("");
    } catch (error) {
      setLoadError(errText(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 45000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (loading) return <DashboardSkeleton />;

  if (loadError || !data) {
    return (
      <div className="sheet mt-4 p-8 text-center">
        <p className="font-display text-2xl text-heading">We couldn't load your shared space.</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{loadError || "Something went quiet on the way here."}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-cream-fg"
        >
          <RefreshCw className="size-4" aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  const pairingOpen = data.pairing.status !== "none" || data.partner;
  const partner = data.partner;

  return (
    <div className="rise space-y-5 pb-8 lg:space-y-6">
      <header className="px-1 pt-3 lg:pt-6">
        <p className="eyebrow">Your shared life, in view</p>
        <h1 className="mt-1 font-display text-[clamp(2rem,4vw,2.75rem)] leading-[1.05] tracking-[-0.02em] text-heading">
          Close, even when apart.
        </h1>
        <p className="mt-2 max-w-prose text-sm text-muted lg:text-base">
          {greeting()}, {bag.me.displayName}.{" "}
          {partner ? `${partner.displayName} is ${partner.mood ? `feeling ${MOOD_LABEL[partner.mood]}` : "quiet today"}.` : "Your private world starts with one connection."}
        </p>
      </header>

      {!pairingOpen ? <PairingCard data={data} onDone={load} /> : null}

      {data.pairing.status === "pending_out" ? (
        <div className="sheet p-6">
          <p className="eyebrow">Waiting at the door</p>
          <p className="mt-2 font-display text-2xl text-heading">Invitation sent to {data.pairing.name}.</p>
          <p className="mt-2 text-sm text-muted">
            As soon as they accept, this page becomes your shared dashboard. Their invite code is not needed—this works inside Emigo.
          </p>
        </div>
      ) : null}

      {data.pairing.status === "pending_in" ? (
        <div className="sheet p-6">
          <p className="eyebrow">An invitation</p>
          <p className="mt-2 font-display text-2xl text-heading">{data.pairing.name} wants to open a private world with you.</p>
          <button
            type="button"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-cream-fg"
            onClick={async () => {
              await pairWithFriend({ data: { friendId: data.pairing.status === "pending_in" ? data.pairing.userId : "", accept: true } });
              bag.say("Your private world is open.");
              await load();
            }}
          >
            <Heart className="size-4" aria-hidden="true" /> Open our world
          </button>
        </div>
      ) : null}

      {partner ? (
        <>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
            <div className="space-y-5 lg:space-y-6">
              <section
                className="sheet relative overflow-hidden p-5 lg:p-7"
                aria-labelledby="pulse-heading"
                style={{ background: "linear-gradient(160deg, var(--color-accent-wash), var(--color-card) 62%)" }}
              >
                <div className="flex items-start gap-4">
                  <div className="pulse-ring shrink-0" data-still={partner.lastCheckIn === "today" ? "false" : "true"}>
                    <Avatar src={partner.avatarData} name={partner.displayName} size="lg" />
                  </div>
                  <div className="min-w-0">
                    <p className="eyebrow">Connection pulse</p>
                    <h2 id="pulse-heading" className="mt-1 truncate font-display text-2xl leading-tight text-heading lg:text-3xl">
                      {partner.displayName}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {partner.mood
                        ? partner.lastCheckIn === "today"
                          ? `Checked in today · feeling ${MOOD_LABEL[partner.mood]}`
                          : `Last check-in ${partner.lastCheckIn === "yesterday" ? "yesterday" : "a few days ago"} · feeling ${MOOD_LABEL[partner.mood]}`
                        : "No check-in yet today."}
                    </p>
                  </div>
                </div>

                {partnerTodayLine(data) ? (
                  <p className="mt-4 rounded-xl bg-card/80 px-4 py-3 text-[15px] leading-relaxed text-fg">
                    <span className="text-muted">“</span>
                    {partnerTodayLine(data)}
                    <span className="text-muted">”</span>
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => checkInRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-cream-fg transition-colors hover:bg-heading"
                  >
                    <Send className="size-4" aria-hidden="true" /> Check in with your person
                  </button>
                  <HugButton partnerId={partner.userId} say={bag.say} />
                  <button
                    type="button"
                    onClick={() => bag.go({ name: "thread", friendId: partner.userId })}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-fg transition-colors hover:bg-accent-soft"
                  >
                    <MessageCircle className="size-4" aria-hidden="true" />
                    Messages
                    {partner.unreadMessages > 0 ? (
                      <span className="numeral rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-cream-fg">
                        {partner.unreadMessages}
                      </span>
                    ) : null}
                  </button>
                </div>
              </section>

              <div ref={checkInRef} className="scroll-mt-6">
                <CheckInCard data={data} onSaved={load} />
              </div>

              <MemoriesStrip bag={bag} data={data} />
            </div>

            <div className="space-y-5 lg:space-y-6">
              <CountdownCard data={data} onSaved={load} />
              <OccasionCard data={data} />
              <TasksCard data={data} onChange={load} />
              <PromptCard data={data} partnerName={partner.displayName} onAnswer={() => checkInRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })} />
              <QuickActions bag={bag} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function partnerTodayLine(data: TogetherData): string {
  if (!data.partnerToday) return "";
  return data.partnerToday.note;
}

function HugButton({ partnerId, say }: { partnerId: string; say: (message: string) => void }) {
  const [state, setState] = useState<"idle" | "pending" | "sent" | "failed">("idle");
  return (
    <button
      type="button"
      disabled={state === "pending"}
      onClick={async () => {
        setState("pending");
        try {
          await sendPing({ data: { friendId: partnerId, message: "A hug, right now." } });
          setState("sent");
          say("Hug sent.");
          window.setTimeout(() => setState("idle"), 3000);
        } catch {
          setState("failed");
        }
      }}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-fg transition-colors hover:bg-accent-soft disabled:opacity-60"
    >
      <Heart className="size-4" aria-hidden="true" />
      {state === "pending" ? "Sending…" : state === "sent" ? "Sent" : state === "failed" ? "Try again" : "Send a hug"}
    </button>
  );
}

const CheckInCard = (() => {
  function Card({ data, onSaved }: { data: TogetherData; onSaved: () => Promise<void> }) {
    const [mood, setMood] = useState<MoodId | null>(data.me.mood);
    const [note, setNote] = useState(data.me.moodNote);
    const [state, setState] = useState<"idle" | "pending" | "sent" | "failed">("idle");
    const [error, setError] = useState("");

    useEffect(() => {
      setMood(data.me.mood);
      setNote(data.me.moodNote);
    }, [data.me.mood, data.me.moodNote]);

    return (
      <div className="sheet p-5 lg:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <p className="eyebrow">Today's check-in</p>
            <h2 className="mt-1 font-display text-2xl text-heading">How is today, really?</h2>
          </div>
          {data.me.checkedInToday ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink">
              <CheckCircle2 className="size-3.5" aria-hidden="true" /> Sent today
            </span>
          ) : null}
        </div>

        <fieldset className="mt-4">
          <legend className="sr-only">How today feels</legend>
          <div className="flex flex-wrap gap-2">
            {MOODS.map(({ id, label, Icon }) => {
              const on = mood === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMood(id)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                    on ? "border-accent bg-accent text-cream-fg" : "border-line bg-card text-fg hover:bg-accent-soft"
                  }`}
                >
                  <Icon className="size-4" aria-hidden="true" /> {label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="mt-4 block text-sm font-medium text-fg" htmlFor="checkin-note">
          A line for {data.partner?.displayName ?? "your person"}
          <span className="ml-1 font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="checkin-note"
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, 140))}
          rows={2}
          placeholder={data.prompt}
          className="mt-2 w-full resize-none rounded-xl border border-line bg-card px-3 py-2.5 text-[15px] text-fg placeholder:text-muted/80 focus:border-accent focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!mood || state === "pending"}
            onClick={async () => {
              if (!mood) return;
              setState("pending");
              setError("");
              try {
                await saveCheckIn({ data: { mood, note } });
                setState("sent");
                await onSaved();
              } catch (caught) {
                setState("failed");
                setError(errText(caught));
              }
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-cream-fg transition-colors hover:bg-heading disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state === "pending" ? "Saving…" : state === "failed" ? "Try again" : "Share my check-in"}
          </button>
          <p className="text-xs text-muted" aria-live="polite">
            {state === "sent"
              ? `Sent to ${data.partner?.displayName ?? "your person"}.`
              : state === "failed"
                ? error || "That didn't send. Your words are still here."
                : `Only ${data.partner?.displayName ?? "your person"} sees this.`}
          </p>
        </div>
      </div>
    );
  }
  return Card;
})();

function CountdownCard({ data, onSaved }: { data: TogetherData; onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [startedOn, setStartedOn] = useState(data.startedOn ?? "");
  const [meeting, setMeeting] = useState(data.nextMeeting ? data.nextMeeting.at.slice(0, 10) : "");
  const [meetingTitle, setMeetingTitle] = useState(data.nextMeeting?.title ?? "Next reunion");
  const [occasion, setOccasion] = useState(data.occasion && data.occasion.at ? data.occasion.at.slice(0, 10) : "");
  const [occasionTitle, setOccasionTitle] = useState(data.occasion?.title ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  return (
    <section className="sheet overflow-hidden" aria-labelledby="reunion-heading">
      <div className="bg-accent px-5 py-5 text-cream-fg lg:px-6">
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase opacity-80">Reunion countdown</p>
        {data.nextMeeting ? (
          <>
            <p className="numeral mt-1 font-display text-5xl leading-none">{Math.max(0, data.nextMeeting.daysAway)}</p>
            <p className="mt-1 text-sm opacity-90">
              days until {data.nextMeeting.title.toLowerCase()} · {formatDay(data.nextMeeting.at)}
            </p>
          </>
        ) : (
          <p className="mt-2 font-display text-2xl leading-tight">No reunion on the calendar yet.</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 px-5 py-3 lg:px-6">
        <p className="text-sm text-muted">
          {data.daysTogether != null ? `${plural(data.daysTogether, "day", "days")} together` : "Add the day you became you two"}
        </p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="min-h-11 rounded-full px-3 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          aria-expanded={open}
        >
          {open ? "Close" : "Edit dates"}
        </button>
      </div>
      {open ? (
        <form
          className="space-y-3 border-t border-line px-5 py-4 lg:px-6"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            setError("");
            try {
              await saveTogetherDates({
                data: { startedOn, nextMeetingAt: meeting, nextMeetingTitle: meetingTitle, occasionAt: occasion, occasionTitle },
              });
              setOpen(false);
              await onSaved();
            } catch (caught) {
              setError(errText(caught));
            } finally {
              setSaving(false);
            }
          }}
        >
          <label className="block text-sm font-medium text-fg">
            The day you became you two
            <input
              type="date"
              value={startedOn}
              onChange={(event) => setStartedOn(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-fg">
              Next reunion
              <input
                type="date"
                value={meeting}
                onChange={(event) => setMeeting(event.target.value)}
                className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-fg">
              What to call it
              <input
                value={meetingTitle}
                onChange={(event) => setMeetingTitle(event.target.value)}
                maxLength={40}
                className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-fg">
              Something to celebrate
              <input
                type="date"
                value={occasion}
                onChange={(event) => setOccasion(event.target.value)}
                className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-fg">
              Occasion name
              <input
                value={occasionTitle}
                onChange={(event) => setOccasionTitle(event.target.value)}
                maxLength={40}
                placeholder="Her birthday, our anniversary…"
                className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-fg placeholder:text-muted/80 focus:border-accent focus:outline-none"
              />
            </label>
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-cream-fg disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save our dates"}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function OccasionCard({ data }: { data: TogetherData }) {
  if (!data.occasion) {
    return (
      <section className="sheet p-5">
        <p className="eyebrow">Next occasion</p>
        <p className="mt-2 text-sm text-muted">
          Add a birthday or anniversary under <span className="font-medium text-fg">Edit dates</span> and it will count down here.
        </p>
      </section>
    );
  }
  return (
    <section className="sheet flex items-start gap-4 p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        <CalendarHeart className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="eyebrow">Next occasion</p>
        <p className="mt-1 truncate font-display text-xl text-heading">{data.occasion.title}</p>
        <p className="numeral mt-0.5 text-sm text-muted">
          {countdownLabel(data.occasion.daysAway)} · {formatDay(data.occasion.at)}
        </p>
      </div>
    </section>
  );
}

function TasksCard({ data, onChange }: { data: TogetherData; onChange: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = data.tasks.filter((task) => !task.done);
  const done = data.tasks.filter((task) => task.done);

  return (
    <section className="sheet p-5" aria-labelledby="tasks-heading">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="eyebrow">Shared to-dos</p>
          <h2 id="tasks-heading" className="mt-1 font-display text-xl text-heading">
            {open.length > 0 ? `${open.length} waiting on you two` : "Nothing waiting"}
          </h2>
        </div>
        <span className="numeral text-xs text-muted">
          {done.length}/{data.tasks.length || 0}
        </span>
      </div>

      <ul className="mt-3 space-y-1">
        {open.length === 0 && done.length === 0 ? (
          <li className="rounded-xl bg-accent-wash px-4 py-3 text-sm text-muted">
            Nothing planned yet. Add the first small thing — a call at nine, the same recipe, next month's trip.
          </li>
        ) : null}
        {[...open, ...done].slice(0, 6).map((task) => (
          <li key={task.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 text-[15px] text-fg hover:bg-accent-wash">
              <input
                type="checkbox"
                checked={task.done}
                onChange={async (event) => {
                  setBusy(true);
                  try {
                    await setTogetherTaskDone({ data: { id: task.id, done: event.target.checked } });
                    await onChange();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="size-5 shrink-0 accent-[var(--color-accent)]"
              />
              <span className={task.done ? "text-muted line-through" : ""}>{task.title}</span>
            </label>
          </li>
        ))}
      </ul>

      <form
        className="mt-3 flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!title.trim()) return;
          setBusy(true);
          setError("");
          try {
            await addTogetherTask({ data: { title } });
            setTitle("");
            await onChange();
          } catch (caught) {
            setError(errText(caught));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="sr-only" htmlFor="new-task">
          Add a shared to-do
        </label>
        <input
          id="new-task"
          value={title}
          onChange={(event) => setTitle(event.target.value.slice(0, 80))}
          placeholder="Add something small…"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-card px-3 text-sm text-fg placeholder:text-muted/80 focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-cream-fg disabled:opacity-50"
          aria-label="Add shared to-do"
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </form>
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </section>
  );
}

function PromptCard({ data, partnerName, onAnswer }: { data: TogetherData; partnerName: string; onAnswer: () => void }) {
  return (
    <section className="rounded-card border border-dashed border-line bg-card/60 p-5">
      <p className="eyebrow">Today's question</p>
      <p className="mt-2 font-display text-xl leading-snug text-heading">{data.prompt}</p>
      <p className="mt-2 text-sm text-muted">
        {data.partnerToday?.note ? `${partnerName} answered today.` : data.partner?.lastCheckIn === "today" ? `${partnerName} checked in.` : "Neither of you has answered yet."}
      </p>
      <button
        type="button"
        onClick={onAnswer}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
      >
        Answer in your check-in <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </section>
  );
}

function MemoriesStrip({ bag, data }: { bag: Bag; data: TogetherData }) {
  const partnerId = data.partner?.userId;
  const recent = bag.home.feed.filter((item) => item.authorId === partnerId || item.authorId === bag.me.userId).slice(0, 4);
  return (
    <section className="sheet p-5 lg:p-7" aria-labelledby="memories-heading">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <p className="eyebrow">Recent memories</p>
          <h2 id="memories-heading" className="mt-1 font-display text-xl text-heading">
            {data.stats.moments > 0 ? `${plural(data.stats.moments, "moment", "moments")} between you` : "Your first moment is waiting"}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => bag.replace({ name: "moments" })}
          className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-accent hover:underline"
        >
          All
        </button>
      </div>
      {recent.length === 0 ? (
        <button
          type="button"
          onClick={() => bag.go({ name: "share" })}
          className="mt-3 flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-accent-wash text-sm text-muted hover:text-fg"
        >
          <Camera className="size-5" aria-hidden="true" /> Share the first photo of your day
        </button>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {recent.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => bag.go({ name: "moment", id: item.id })}
                className="group relative block w-full overflow-hidden rounded-xl bg-accent-wash"
              >
                <img src={item.thumbData} alt={item.caption || `Moment from ${item.displayName}`} className="frame-card w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-2 pt-6 pb-1.5 text-left text-[11px] font-medium text-white">
                  {item.displayName.split(" ")[0]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function QuickActions({ bag }: { bag: Bag }) {
  const actions = [
    { label: "Share a moment", Icon: Camera, onClick: () => bag.go({ name: "share" }) },
    { label: "Moments", Icon: Layers, onClick: () => bag.replace({ name: "moments" }) },
    { label: "Widgets", Icon: Sparkles, onClick: () => bag.go({ name: "widgets" }) },
  ];
  return (
    <section className="grid grid-cols-3 gap-2" aria-label="Quick actions">
      {actions.map(({ label, Icon, onClick }) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          className="sheet flex min-h-20 flex-col items-center justify-center gap-2 px-2 py-3 text-xs font-medium text-fg transition-colors hover:bg-accent-wash"
        >
          <Icon className="size-5 text-accent" aria-hidden="true" />
          {label}
        </button>
      ))}
    </section>
  );
}

function PairingCard({ data, onDone }: { data: TogetherData; onDone: () => Promise<void> }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inviteCode = data.pairing.status === "none" ? data.pairing.inviteCode : "";
  const candidates = data.pairing.status === "none" ? data.pairing.candidates : [];

  return (
    <section className="sheet p-5 lg:p-7" aria-labelledby="pair-heading">
      <p className="eyebrow">One connection, no feed</p>
      <h2 id="pair-heading" className="mt-1 font-display text-2xl text-heading lg:text-3xl">
        Your private world starts here.
      </h2>
      <p className="mt-2 max-w-prose text-sm text-muted">
        Emigo is built for exactly two people. Invite the one person you want to share days, moods and plans with.
      </p>

      {candidates.length > 0 ? (
        <div className="mt-5">
          <p className="text-sm font-medium text-fg">Connected on Emigo already</p>
          <ul className="mt-2 space-y-2">
            {candidates.map((person) => (
              <li key={person.userId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                <Avatar src={person.avatarData} name={person.displayName} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{person.displayName}</span>
                  <span className="block truncate text-xs text-muted">@{person.username}</span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await pairWithFriend({ data: { friendId: person.userId, accept: false } });
                      await onDone();
                    } catch (caught) {
                      setError(errText(caught));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-11 shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-cream-fg disabled:opacity-60"
                >
                  Invite
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 rounded-xl bg-accent-wash p-4">
        <p className="text-sm font-medium text-fg">Or share your invite code</p>
        <div className="mt-2 flex items-center gap-2">
          <code className="numeral flex-1 truncate rounded-lg border border-line bg-card px-3 py-2.5 text-sm tracking-[0.18em] text-heading">
            {inviteCode || "—"}
          </code>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(inviteCode);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              } catch {
                setCopied(false);
              }
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-sm font-medium text-fg"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5 pb-8 pt-3" aria-busy="true" aria-label="Loading your shared space">
      <div className="space-y-2 px-1">
        <div className="skeleton h-3 w-40" />
        <div className="skeleton h-9 w-72 max-w-full" />
        <div className="skeleton h-4 w-56" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="sheet p-5 lg:p-7">
            <div className="flex items-center gap-4">
              <div className="skeleton size-16 rounded-full" />
              <div className="space-y-2">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-7 w-40" />
                <div className="skeleton h-3 w-52" />
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <div className="skeleton h-11 w-48 rounded-full" />
              <div className="skeleton h-11 w-32 rounded-full" />
            </div>
          </div>
          <div className="sheet space-y-3 p-5 lg:p-7">
            <div className="skeleton h-3 w-28" />
            <div className="skeleton h-7 w-56" />
            <div className="flex gap-2">
              {[0, 1, 2, 3, 4].map((key) => (
                <div key={key} className="skeleton h-11 w-24 rounded-full" />
              ))}
            </div>
            <div className="skeleton h-20 w-full rounded-xl" />
          </div>
        </div>
        <div className="space-y-5">
          <div className="sheet overflow-hidden">
            <div className="skeleton h-28 rounded-none" />
            <div className="skeleton m-5 h-4 w-40" />
          </div>
          <div className="sheet p-5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-3 h-6 w-44" />
            <div className="skeleton mt-3 h-11 w-full rounded-xl" />
          </div>
          <div className="skeleton h-20 w-full rounded-card" />
        </div>
      </div>
    </div>
  );
}
