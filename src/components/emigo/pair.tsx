import { useEffect, useState } from "react";
import {
  answerPair,
  cancelPairRequest,
  disconnectPair,
  makePairInvite,
  readPair,
  savePair,
  sendPairRequest,
} from "@/lib/emigo/server";
import type { PairState } from "@/lib/emigo/types";
import { Avatar, CreamButton, Field, Section, errText } from "./bits";
import type { Bag } from "./nav";

function nicknameOf(state: PairState): string {
  const link = state.link;
  if (!link) return "";
  return link.partner.nickname || link.partner.displayName;
}

/**
 * "Your person": one account, one partner, mutually accepted.
 * Every action is server-authorised; nothing here invents a partner.
 */
export function PairScreen({ bag }: { bag: Bag }) {
  const [state, setState] = useState<PairState>(bag.home.pair);
  const [entered, setEntered] = useState("");
  const [nickname, setNickname] = useState(state.link?.partner.nickname ?? "");
  const [relationship, setRelationship] = useState(state.link?.relationshipName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);

  const refresh = async () => {
    const next = await readPair();
    setState(next);
    setNickname(next.link?.partner.nickname ?? "");
    setRelationship(next.link?.relationshipName ?? "");
    await bag.reloadHome();
  };

  useEffect(() => {
    void refresh().catch((problem) => setError(errText(problem)));
    // Only on mount: the screen owns its own state from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      if (success) bag.say(success);
    } catch (problem) {
      setError(errText(problem));
    } finally {
      setBusy(false);
    }
  };

  const link = state.link;

  if (link && link.direction === "active") {
    return (
      <div className="pb-8">
        <div className="mt-4 overflow-hidden rounded-card bg-card p-5">
          <div className="flex items-center gap-4">
            <Avatar src={link.partner.avatarData} name={link.partner.displayName} size="lg" />
            <div className="min-w-0">
              <p className="text-sm text-muted">
                {link.relationshipName || "Your person"}
              </p>
              <h2 className="truncate text-2xl font-extrabold">{nicknameOf(state)}</h2>
              {link.partner.nicknameForMe ? (
                <p className="text-sm text-muted">They call you {link.partner.nicknameForMe}</p>
              ) : null}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-bg p-3">
              <p className="text-xs text-muted">Days together</p>
              <p className="text-2xl font-extrabold">{link.daysTogether}</p>
            </div>
            <div className="rounded-2xl bg-bg p-3">
              <p className="text-xs text-muted">Right now</p>
              <p className="mt-1 text-base font-semibold">
                {link.partner.mood ? link.partner.mood.replace(/_/g, " ") : "No mood shared"}
              </p>
              {link.partner.moodNote ? (
                <p className="truncate text-xs text-muted">{link.partner.moodNote}</p>
              ) : null}
            </div>
          </div>
          {link.since ? (
            <p className="mt-3 text-sm text-muted">Together since {link.since}</p>
          ) : null}
        </div>

        <Section label="Just for the two of you">
          <div className="space-y-3 pt-2">
            <Field
              label="Your name for them"
              value={nickname}
              onChange={setNickname}
              placeholder={link.partner.displayName}
            />
            <Field
              label="What you call this"
              value={relationship}
              onChange={setRelationship}
              placeholder="Our little world"
            />
            <CreamButton
              disabled={busy}
              onClick={() =>
                void run(
                  () => savePair({ data: { nickname, relationshipName: relationship } }),
                  "Saved.",
                )
              }
            >
              Save
            </CreamButton>
          </div>
        </Section>

        <Section label="Disconnect">
          <p className="pt-2 text-sm leading-6 text-muted">{state.policy}</p>
          {confirmEnd ? (
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                className="h-12 flex-1 rounded-full bg-card font-semibold"
                onClick={() => setConfirmEnd(false)}
              >
                Keep it
              </button>
              <button
                type="button"
                disabled={busy}
                className="h-12 flex-1 rounded-full bg-cream font-semibold text-cream-fg disabled:opacity-50"
                onClick={() => {
                  setConfirmEnd(false);
                  void run(() => disconnectPair(), "You are disconnected.");
                }}
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="mt-3 h-12 w-full rounded-full bg-card text-sm font-semibold text-muted"
              onClick={() => setConfirmEnd(true)}
            >
              Disconnect from {link.partner.displayName}
            </button>
          )}
        </Section>
        {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
      </div>
    );
  }

  if (link && link.direction === "incoming") {
    return (
      <div className="pt-4">
        <div className="rounded-card bg-card p-6 text-center">
          <div className="mx-auto w-fit">
            <Avatar src={link.partner.avatarData} name={link.partner.displayName} size="lg" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold">{link.partner.displayName}</h2>
          <p className="mt-2 text-sm text-muted">
            wants to be your person. Accepting gives you a private space that only the two of
            you can see.
          </p>
          <div className="mt-6 space-y-3">
            <CreamButton
              disabled={busy}
              onClick={() =>
                void run(() => answerPair({ data: { id: link.id, accept: true } }), "You're connected.")
              }
            >
              Accept
            </CreamButton>
            <button
              type="button"
              disabled={busy}
              className="h-12 w-full rounded-full bg-bg text-sm font-semibold text-muted disabled:opacity-50"
              onClick={() =>
                void run(() => answerPair({ data: { id: link.id, accept: false } }), "Declined.")
              }
            >
              Not now
            </button>
          </div>
        </div>
        {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
      </div>
    );
  }

  if (link && link.direction === "outgoing") {
    return (
      <div className="pt-4">
        <div className="rounded-card bg-card p-6 text-center">
          <Avatar src={link.partner.avatarData} name={link.partner.displayName} size="lg" />
          <h2 className="mt-4 text-xl font-extrabold">Waiting for {link.partner.displayName}</h2>
          <p className="mt-2 text-sm text-muted">
            They have your request. Nothing is shared until they accept it.
          </p>
          <button
            type="button"
            disabled={busy}
            className="mt-6 h-12 w-full rounded-full bg-bg text-sm font-semibold text-muted disabled:opacity-50"
            onClick={() =>
              void run(() => cancelPairRequest({ data: link.id }), "Request cancelled.")
            }
          >
            Cancel request
          </button>
        </div>
        {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="pb-8">
      <div className="mt-4 rounded-card bg-card p-6">
        <h2 className="text-2xl font-extrabold leading-tight">
          One person, one private world
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Emigo is built for two. Pair with your partner using a code — either of you can
          create it, and both of you have to agree.
        </p>
      </div>

      {state.invite ? (
        <Section label="Your code">
          <div className="mt-2 rounded-card bg-card p-5 text-center">
            <p className="font-mono text-3xl font-bold tracking-[0.3em]">{state.invite.code}</p>
            <p className="mt-2 text-sm text-muted">
              Valid until {new Date(state.invite.expiresAt).toLocaleDateString()} · single use
            </p>
            <button
              type="button"
              className="mt-3 text-sm underline"
              onClick={() => {
                const clipboard = navigator.clipboard;
                if (!clipboard) {
                  bag.say("Copy it by hand.");
                  return;
                }
                void clipboard
                  .writeText(state.invite?.code ?? "")
                  .then(() => bag.say("Code copied."))
                  .catch(() => bag.say("Copy it by hand."));
              }}
            >
              Copy code
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            className="mt-3 h-11 w-full rounded-full bg-bg text-sm text-muted disabled:opacity-50"
            onClick={() => void run(() => makePairInvite(), "New code ready.")}
          >
            Make a new code
          </button>
        </Section>
      ) : (
        <div className="mt-4">
          <CreamButton
            disabled={busy}
            onClick={() => void run(() => makePairInvite(), "Code ready — share it with them.")}
          >
            Create a pairing code
          </CreamButton>
        </div>
      )}

      <Section label="Have their code?">
        <div className="space-y-3 pt-2">
          <Field
            label="Pairing code"
            value={entered}
            onChange={(value) => setEntered(value.toUpperCase())}
            placeholder="ABCD2345"
          />
          <CreamButton
            disabled={busy || entered.trim().length < 4}
            onClick={() =>
              void run(() => sendPairRequest({ data: { code: entered } }), "Request sent.")
            }
          >
            Send request
          </CreamButton>
          <p className="text-xs leading-5 text-muted">
            Sending a request does not connect you. The other person sees it and accepts or
            declines it themselves.
          </p>
        </div>
      </Section>
      {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
    </div>
  );
}
