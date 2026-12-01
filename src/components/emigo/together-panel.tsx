import { useCallback, useEffect, useState } from "react";
import {
  CalendarHeart,
  Check,
  ChevronRight,
  Heart,
  Loader2,
  MessageCircleQuestion,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  getTogether,
  togetherAddTask,
  togetherAnswer,
  togetherCheckIn,
  togetherRemoveTask,
  togetherSaveDates,
  togetherSetTask,
} from "@/lib/emigo/together";
import { MOOD_LABELS, MOODS } from "@/lib/emigo/moods";
import type { MoodId, TogetherState } from "@/lib/emigo/types";
import { relTime } from "@/lib/emigo/time";
import { Avatar, errText } from "./bits";

/**
 * The shared dashboard, ported from Twofold and rebuilt on Emigo's shell.
 * Reads and writes go through the real server functions — nothing here is
 * local-only, and every response is already scoped to the verified pairing.
 */
export function TogetherPanel({
  onPair,
  onMemories,
}: {
  onPair: () => void;
  onMemories: () => void;
}) {
  const [state, setState] = useState<TogetherState | null>(null);
  const [error, setError] = useState("");
  const [needsPair, setNeedsPair] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const next = await getTogether();
      setState(next);
      setNeedsPair(false);
    } catch (caught) {
      const message = errText(caught);
      if (/connect with your person/i.test(message)) setNeedsPair(true);
      else setError(message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback(
    async (key: string, action: () => Promise<TogetherState>) => {
      setBusy(key);
      setError("");
      try {
        setState(await action());
      } catch (caught) {
        setError(errText(caught));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  if (needsPair) {
    return (
      <section className="rounded-card bg-card p-5" aria-labelledby="together-title">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-mint uppercase">
          Your shared life, in view
        </p>
        <h2 id="together-title" className="mt-1 text-2xl font-extrabold tracking-tight">
          Close, even when apart.
        </h2>
        <p className="mt-2 text-sm leading-6 text-fg/80">
          Check-ins, plans and memories open up once you and your person are connected.
        </p>
        <button
          type="button"
          onClick={onPair}
          className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-sun text-sm font-semibold text-ink"
        >
          Connect with your person
        </button>
      </section>
    );
  }

  if (!state) {
    return (
      <section className="rounded-card bg-card p-5" aria-busy="true" aria-label="Loading your shared space">
        <div className="flex items-center gap-3">
          <div className="size-12 animate-pulse rounded-full bg-line" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-24 animate-pulse rounded-full bg-line" />
            <div className="h-5 w-40 animate-pulse rounded-full bg-line" />
          </div>
        </div>
        {error ? (
          <div className="mt-4 rounded-2xl bg-bg/40 p-3">
            <p className="text-sm text-fg/80" role="alert">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-cream px-4 text-sm font-semibold text-cream-fg"
            >
              <RefreshCw className="size-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            <div className="h-20 animate-pulse rounded-2xl bg-line/60" />
            <div className="h-16 animate-pulse rounded-2xl bg-line/60" />
          </div>
        )}
      </section>
    );
  }

  const partnerName = state.partner.displayName.split(" ")[0] || state.partner.displayName;
  const mine = state.checkIn.mine;

  return (
    <section className="space-y-3" aria-labelledby="together-title">
      {/* Presence */}
      <div className="rounded-card bg-card p-5">
        <div className="flex items-center gap-3">
          <span className="relative grid size-14 place-items-center">
            <span
              className="absolute inset-0 rounded-full bg-mint/25 motion-safe:animate-ping"
              aria-hidden="true"
            />
            <Avatar src={state.partner.avatarData} name={state.partner.displayName} size="lg" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-mint uppercase">
              Your person
            </p>
            <h2 id="together-title" className="truncate text-2xl font-extrabold tracking-tight">
              {partnerName}
            </h2>
            <p className="truncate text-sm text-fg/75">
              {state.partner.lastCheckInAt
                ? `Checked in ${relTime(state.partner.lastCheckInAt)}`
                : "Hasn't checked in yet today"}
              {state.daysTogether != null ? ` · ${state.daysTogether} days together` : ""}
            </p>
          </div>
          {state.unreadMessages > 0 ? (
            <span className="rounded-full bg-sun px-2.5 py-1 text-xs font-bold text-ink">
              {state.unreadMessages} new
            </span>
          ) : null}
        </div>

        <div className="mt-4 rounded-2xl bg-bg/40 p-4">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-fg/60 uppercase">
            How {partnerName} feels
          </p>
          <p className="mt-1 flex items-center gap-2 text-base font-semibold">
            <Sparkles className="size-4 text-mint" aria-hidden="true" />
            {state.checkIn.theirs
              ? MOOD_LABELS[state.checkIn.theirs.mood]
              : "No check-in yet today"}
          </p>
          {state.checkIn.theirs?.note ? (
            <p className="mt-1 text-sm leading-6 text-fg/80">“{state.checkIn.theirs.note}”</p>
          ) : null}
          {state.checkIn.streak > 0 ? (
            <p className="mt-2 text-xs text-fg/60">
              {state.checkIn.streak} day{state.checkIn.streak === 1 ? "" : "s"} of checking in together
            </p>
          ) : null}
        </div>

        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const mood = String(form.get("mood") || mine?.mood || "");
            if (!mood) {
              setError("Pick how today feels.");
              return;
            }
            void run("checkin", () =>
              togetherCheckIn({
                data: { mood, note: String(form.get("note") || "") },
              }),
            );
          }}
        >
          <fieldset>
            <legend className="text-sm font-semibold">
              {state.checkIn.checkedInToday ? "Today's check-in" : "How are you today?"}
            </legend>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {MOODS.map((mood: MoodId) => (
                <label
                  key={mood}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-line px-1 text-center text-xs font-semibold has-[:checked]:border-sun has-[:checked]:bg-sun has-[:checked]:text-ink"
                >
                  <input
                    type="radio"
                    name="mood"
                    value={mood}
                    defaultChecked={mine?.mood === mood}
                    className="sr-only"
                  />
                  {MOOD_LABELS[mood]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-sm font-semibold" htmlFor="together-note">
            A line for {partnerName} <span className="font-normal text-fg/60">(optional)</span>
          </label>
          <input
            id="together-note"
            name="note"
            maxLength={140}
            defaultValue={mine?.note ?? ""}
            placeholder="Long day, thinking of you"
            className="mt-1 h-12 w-full rounded-2xl bg-bg/40 px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          <button
            type="submit"
            disabled={busy === "checkin"}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-semibold text-cream-fg disabled:opacity-60"
          >
            {busy === "checkin" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Heart className="size-4" aria-hidden="true" />
            )}
            {state.checkIn.checkedInToday ? "Update check-in" : "Send check-in"}
          </button>
        </form>
      </div>

      {/* Dates */}
      <div className="grid gap-3 sm:grid-cols-2">
        <DateCard
          title={state.nextMeeting ? "Next reunion" : "Plan a reunion"}
          date={state.nextMeeting}
          emptyLabel="Set the day you next see each other."
          busy={busy === "dates"}
          onSave={(at, title) =>
            run("dates", () =>
              togetherSaveDates({
                data: {
                  meetingAt: at || null,
                  meetingTitle: title,
                  occasionAt: state.occasion?.at ?? null,
                  occasionTitle: state.occasion?.title ?? "",
                },
              }),
            )
          }
        />
        <DateCard
          title={state.occasion ? state.occasion.title : "Special occasion"}
          date={state.occasion}
          emptyLabel="Birthdays, anniversaries, the day you met."
          busy={busy === "dates"}
          onSave={(at, title) =>
            run("dates", () =>
              togetherSaveDates({
                data: {
                  meetingAt: state.nextMeeting?.at ?? null,
                  meetingTitle: state.nextMeeting?.title ?? "",
                  occasionAt: at || null,
                  occasionTitle: title,
                },
              }),
            )
          }
        />
      </div>

      {/* To-dos */}
      <div className="rounded-card bg-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-extrabold tracking-tight">Shared to-dos</h3>
          <span className="text-xs text-fg/60">
            {state.tasks.filter((task) => !task.done).length} open
          </span>
        </div>
        <ul className="mt-3 space-y-2">
          {state.tasks.length === 0 ? (
            <li className="rounded-2xl bg-bg/40 p-4 text-sm text-fg/75">
              Nothing here yet. Add the first small thing you want to do together.
            </li>
          ) : null}
          {state.tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={task.done}
                aria-label={`Mark ${task.title} ${task.done ? "not done" : "done"}`}
                disabled={busy === `task-${task.id}`}
                onClick={() =>
                  run(`task-${task.id}`, () =>
                    togetherSetTask({ data: { id: task.id, done: !task.done } }),
                  )
                }
                className={`grid size-11 shrink-0 place-items-center rounded-full border ${
                  task.done ? "border-mint bg-mint text-ink" : "border-line text-transparent"
                }`}
              >
                <Check className="size-4" aria-hidden="true" />
              </button>
              <span
                className={`min-w-0 flex-1 truncate text-sm ${
                  task.done ? "text-fg/50 line-through" : "text-fg"
                }`}
              >
                {task.title}
              </span>
              <button
                type="button"
                aria-label={`Delete ${task.title}`}
                disabled={busy === `del-${task.id}`}
                onClick={() =>
                  run(`del-${task.id}`, () => togetherRemoveTask({ data: { id: task.id } }))
                }
                className="grid size-11 place-items-center rounded-full text-fg/50 hover:text-danger"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem("title") as HTMLInputElement | null;
            const title = input?.value.trim() ?? "";
            if (title.length < 2) {
              setError("Give the to-do a name.");
              return;
            }
            void run("add-task", () => togetherAddTask({ data: { title } })).then(() => {
              if (input) input.value = "";
            });
          }}
        >
          <input
            name="title"
            maxLength={80}
            placeholder="Cook the same dinner on Friday"
            aria-label="New shared to-do"
            className="h-12 min-w-0 flex-1 rounded-full bg-bg/40 px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          <button
            type="submit"
            disabled={busy === "add-task"}
            aria-label="Add to-do"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-sun text-ink disabled:opacity-60"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Daily question */}
      <div className="rounded-card bg-card p-5">
        <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-mint uppercase">
          <MessageCircleQuestion className="size-4" aria-hidden="true" /> Today's question
        </p>
        <h3 className="mt-2 text-lg font-extrabold tracking-tight">{state.question.prompt}</h3>
        {state.question.theirs ? (
          <p className="mt-3 rounded-2xl bg-bg/40 p-3 text-sm leading-6">
            <span className="block text-xs text-fg/60">{partnerName} wrote</span>“{state.question.theirs}”
          </p>
        ) : (
          <p className="mt-3 text-sm leading-6 text-fg/75">
            {state.question.mine
              ? `Waiting for ${partnerName} to answer.`
              : `Answer first — ${partnerName} sees yours once they answer theirs.`}
          </p>
        )}
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem(
              "answer",
            ) as HTMLTextAreaElement | null;
            const answer = input?.value.trim() ?? "";
            if (!answer) {
              setError("Write a line before saving.");
              return;
            }
            void run("answer", () => togetherAnswer({ data: { answer } }));
          }}
        >
          <label htmlFor="together-answer" className="sr-only">
            Your answer
          </label>
          <textarea
            id="together-answer"
            name="answer"
            rows={2}
            maxLength={280}
            defaultValue={state.question.mine ?? ""}
            placeholder="A sentence is enough"
            className="w-full resize-none rounded-2xl bg-bg/40 p-4 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          <button
            type="submit"
            disabled={busy === "answer"}
            className="mt-2 flex h-12 w-full items-center justify-center rounded-full bg-cream text-sm font-semibold text-cream-fg disabled:opacity-60"
          >
            {state.question.mine ? "Update my answer" : "Save my answer"}
          </button>
        </form>
      </div>

      {/* Memories */}
      <div className="rounded-card bg-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-extrabold tracking-tight">Recent memories</h3>
          <button
            type="button"
            onClick={onMemories}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-sun"
          >
            All <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
        {state.memories.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-bg/40 p-4 text-sm text-fg/75">
            Photos you send each other land here, private to the two of you.
          </p>
        ) : (
          <ul className="mt-3 -mx-1 flex snap-x gap-3 overflow-x-auto pb-1">
            {state.memories.map((memory) => (
              <li key={memory.id} className="w-28 shrink-0 snap-start">
                {memory.thumb ? (
                  <img
                    src={memory.thumb}
                    alt={memory.caption || "A shared moment"}
                    width={112}
                    height={140}
                    className="aspect-[4/5] w-full rounded-2xl object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/5] w-full place-items-center rounded-2xl bg-line/60">
                    <Heart className="size-5 text-fg/40" aria-hidden="true" />
                  </div>
                )}
                <p className="mt-1 truncate text-xs text-fg/60">{relTime(memory.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger/15 px-4 py-3 text-sm font-semibold text-blush"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}

function DateCard({
  title,
  date,
  emptyLabel,
  busy,
  onSave,
}: {
  title: string;
  date: { at: string; title: string; days: number } | null;
  emptyLabel: string;
  busy: boolean;
  onSave: (at: string, title: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const value = date ? date.at.slice(0, 10) : "";
  return (
    <div className="rounded-card bg-card p-5">
      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-mint uppercase">
        <CalendarHeart className="size-4" aria-hidden="true" /> {title}
      </p>
      {date ? (
        <>
          <p className="mt-2 text-4xl font-extrabold tabular-nums tracking-tight">
            {date.days >= 0 ? date.days : Math.abs(date.days)}
            <span className="ml-1 text-base font-semibold text-fg/60">
              {date.days === 1 ? "day" : "days"} {date.days >= 0 ? "to go" : "ago"}
            </span>
          </p>
          <p className="mt-1 text-sm text-fg/75">
            {new Date(`${date.at.slice(0, 10)}T00:00:00Z`).toLocaleDateString(undefined, {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm leading-6 text-fg/75">{emptyLabel}</p>
      )}

      {editing ? (
        <form
          className="mt-3 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void onSave(String(form.get("at") || ""), String(form.get("label") || "")).then(() =>
              setEditing(false),
            );
          }}
        >
          <label className="sr-only" htmlFor={`date-${title}`}>
            Date
          </label>
          <input
            id={`date-${title}`}
            name="at"
            type="date"
            required
            defaultValue={value}
            className="h-11 w-full rounded-2xl bg-bg/40 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          <label className="sr-only" htmlFor={`label-${title}`}>
            Label
          </label>
          <input
            id={`label-${title}`}
            name="label"
            maxLength={60}
            defaultValue={date?.title ?? ""}
            placeholder="Name it (optional)"
            className="h-11 w-full rounded-2xl bg-bg/40 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="h-11 flex-1 rounded-full bg-sun text-sm font-semibold text-ink disabled:opacity-60"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-11 flex-1 rounded-full bg-bg/40 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-sun"
        >
          {date ? "Change date" : "Add a date"} <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
