import { useEffect, useState } from "react";
import {
  blockPerson,
  cancelRequest,
  listFriends,
  respondRequest,
  searchPeople,
  sendReport,
  sendRequest,
  setFavorite,
  skipSetup,
  unfriend,
  saveProfile,
} from "@/lib/emigo/server";
import type { Friend, Me, SearchHit } from "@/lib/emigo/types";
import { Avatar, CreamButton, Field, Wordmark, errText } from "./bits";
import type { Bag } from "./nav";

export function SetupScreen({ me, onDone }: { me: Me; onDone: (me: Me) => void }) {
  const [name, setName] = useState(me.displayName);
  const [username, setUsername] = useState(me.username);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg px-6 py-10 text-fg">
      <Wordmark />
      <h1 className="mt-10 text-4xl font-extrabold tracking-tight">What should friends call you?</h1>
      <p className="mt-3 text-muted">This is how you show up when someone searches.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          void saveProfile({
            data: {
              displayName: name,
              username,
              bio: me.bio,
              avatarData: me.avatarData,
              finishSetup: true,
            },
          })
            .then(onDone)
            .catch((caught) => {
              setError(errText(caught));
              setBusy(false);
            });
        }}
      >
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Username" value={username} onChange={setUsername} />
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <CreamButton type="submit" disabled={busy}>
          Continue
        </CreamButton>
      </form>
      <button
        type="button"
        className="mt-4 text-sm text-muted"
        onClick={() => {
          void skipSetup()
            .then(onDone)
            .catch((caught) => setError(errText(caught)));
        }}
      >
        Keep {me.username} for now
      </button>
    </main>
  );
}

export function FriendsScreen({ bag }: { bag: Bag }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [error, setError] = useState("");

  function refresh() {
    void listFriends()
      .then(setFriends)
      .catch((caught) => setError(errText(caught)));
  }
  useEffect(() => {
    refresh();
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      setQuery(code);
      void searchPeople({ data: code }).then(setHits).catch(() => undefined);
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-card bg-card px-4 py-4">
        <p className="text-sm text-muted">Your invite code</p>
        <p className="mt-1 text-2xl font-extrabold tracking-wide">{bag.me.inviteCode}</p>
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-sun"
          onClick={() => {
            const link = `${window.location.origin}/?code=${bag.me.inviteCode}`;
            void navigator.clipboard?.writeText(link).then(
              () => bag.say("Invite link copied."),
              () => bag.say(bag.me.inviteCode),
            );
          }}
        >
          Copy invite link
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          void searchPeople({ data: query })
            .then(setHits)
            .catch((caught) => setError(errText(caught)));
        }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Username or invite code"
          className="h-12 flex-1 rounded-full border border-line bg-nav px-4 outline-none"
        />
        <button type="submit" className="h-12 rounded-full bg-cream px-4 font-semibold text-cream-fg">
          Search
        </button>
      </form>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {bag.me.incoming.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold text-muted">Requests</h2>
          <ul className="mt-2 space-y-3">
            {bag.me.incoming.map((person) => (
              <li key={person.id} className="flex items-center gap-3">
                <Avatar src={person.avatarData} name={person.displayName} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{person.displayName}</span>
                  <span className="block text-sm text-muted">@{person.username}</span>
                </span>
                <button
                  type="button"
                  className="rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg"
                  onClick={() => {
                    void respondRequest({ data: { id: person.id, accept: true } })
                      .then((next) => {
                        void bag.reloadMe();
                        bag.say(`You and ${person.displayName} are friends.`);
                        return next;
                      })
                      .then(() => refresh())
                      .catch((caught) => bag.say(errText(caught)));
                  }}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="text-sm text-muted"
                  onClick={() => {
                    void respondRequest({ data: { id: person.id, accept: false } }).then(() => bag.reloadMe());
                  }}
                >
                  Decline
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {hits.length > 0 ? (
        <ul className="space-y-3">
          {hits.map((hit) => (
            <li key={hit.userId} className="flex items-center gap-3">
              <Avatar src={hit.avatarData} name={hit.displayName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{hit.displayName}</span>
                <span className="block text-sm text-muted">@{hit.username}</span>
              </span>
              <HitAction
                hit={hit}
                onDone={() => {
                  void bag.reloadMe();
                  refresh();
                  void searchPeople({ data: query }).then(setHits);
                }}
                say={bag.say}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <section>
        <h2 className="text-sm font-semibold text-muted">Your friends</h2>
        {friends.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No friends yet. Search a username or share your code.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {friends.map((friend) => (
              <FriendRow
                key={friend.userId}
                friend={friend}
                onOpen={() => bag.go({ name: "friend", userId: friend.userId })}
                onChange={refresh}
                say={bag.say}
                reload={bag.reloadMe}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HitAction({ hit, onDone, say }: { hit: SearchHit; onDone: () => void; say: (m: string) => void }) {
  if (hit.relation === "friends") return <span className="text-sm text-muted">Friends</span>;
  if (hit.relation === "blocked") return <span className="text-sm text-muted">Blocked</span>;
  if (hit.relation === "out" && hit.requestId) {
    return (
      <button
        type="button"
        className="text-sm text-muted"
        onClick={() => {
          void cancelRequest({ data: hit.requestId as number }).then(onDone).catch((e) => say(errText(e)));
        }}
      >
        Cancel
      </button>
    );
  }
  if (hit.relation === "in" && hit.requestId) {
    return (
      <button
        type="button"
        className="rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg"
        onClick={() => {
          void respondRequest({ data: { id: hit.requestId as number, accept: true } })
            .then(onDone)
            .catch((e) => say(errText(e)));
        }}
      >
        Accept
      </button>
    );
  }
  return (
    <button
      type="button"
      className="rounded-full bg-cream px-3 py-2 text-sm font-semibold text-cream-fg"
      onClick={() => {
        void sendRequest({ data: { userId: hit.userId, code: "" } })
          .then(() => {
            say("Request sent.");
            onDone();
          })
          .catch((e) => say(errText(e)));
      }}
    >
      Add
    </button>
  );
}

function FriendRow({
  friend,
  onOpen,
  onChange,
  say,
  reload,
}: {
  friend: Friend;
  onOpen: () => void;
  onChange: () => void;
  say: (m: string) => void;
  reload: () => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  return (
    <li className="rounded-2xl bg-nav px-3 py-3">
      <button type="button" className="flex w-full items-center gap-3 text-left" onClick={onOpen}>
        <Avatar src={friend.avatarData} name={friend.displayName} size="sm" />
        <span>
          <span className="block font-semibold">{friend.displayName}</span>
          <span className="block text-sm text-muted">@{friend.username}</span>
        </span>
      </button>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <button
          type="button"
          onClick={() => {
            void setFavorite({ data: { userId: friend.userId, favorite: !friend.favorite } }).then(onChange);
          }}
        >
          {friend.favorite ? "Unfavorite" : "Favorite"}
        </button>
        <button
          type="button"
          onClick={() => {
            void unfriend({ data: friend.userId })
              .then(async () => {
                await reload();
                onChange();
                say("Removed. Their photos leave your widget.");
              })
              .catch((e) => say(errText(e)));
          }}
        >
          Unfriend
        </button>
        <button
          type="button"
          onClick={() => {
            void blockPerson({ data: friend.userId })
              .then(async () => {
                await reload();
                onChange();
                say("Blocked. Shared photos are hidden.");
              })
              .catch((e) => say(errText(e)));
          }}
        >
          Block
        </button>
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void sendReport({ data: { userId: friend.userId, reason } })
            .then(() => {
              setReason("");
              say("Report sent.");
            })
            .catch((e) => say(errText(e)));
        }}
      >
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Report reason"
          className="h-10 flex-1 rounded-full border border-line bg-bg px-3 text-sm outline-none"
        />
        <button type="submit" className="text-sm text-muted">
          Report
        </button>
      </form>
    </li>
  );
}
