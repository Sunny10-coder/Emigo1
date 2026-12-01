import { useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { authEnabled, signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import {
  deleteAccount,
  exportMine,
  listBlocked,
  readNotes,
  saveProfile,
  saveSettings,
  sendFeedback,
  unblockPerson,
} from "@/lib/emigo/server";
import type { Note, PersonRequest } from "@/lib/emigo/types";
import { relTime } from "@/lib/emigo/time";
import { clearWidgetCache } from "@/lib/emigo/widget-cache";
import { blobToJpeg } from "@/lib/emigo/images";
import { Avatar, CreamButton, Field, Row, Section, Switch, errText } from "./bits";
import type { Bag, View } from "./nav";

const subscribe = () => () => {};

export function SettingsScreen({ bag, view }: { bag: Bag; view: View }) {
  if (view.name === "edit") return <Edit bag={bag} />;
  if (view.name === "blocked") return <Blocked bag={bag} />;
  if (view.name === "policy") return <Policy />;
  if (view.name === "help") return <Help />;
  if (view.name === "feedback") return <Feedback bag={bag} />;
  if (view.name === "gold") return <Gold />;
  if (view.name === "notes") return <Notes bag={bag} />;
  return <Root bag={bag} />;
}

function Root({ bag }: { bag: Bag }) {
  const gate = useSyncExternalStore(subscribe, hasGateSessionMarker, () => false);
  const [phrase, setPhrase] = useState("");
  const [confirm, setConfirm] = useState(false);
  return (
    <div>
      <Section label="Account">
        <button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => bag.go({ name: "edit" })}>
          <Avatar src={bag.me.avatarData} name={bag.me.displayName} />
          <span>
            <span className="block font-semibold">{bag.me.displayName}</span>
            <span className="block text-sm text-muted">@{bag.me.username}</span>
          </span>
        </button>
        <Row title="Edit profile" onClick={() => bag.go({ name: "edit" })} />
      </Section>
      <Section label="Connection">
        <Row
          title={bag.home.pair.link?.partner.displayName ?? "Your person"}
          detail={
            bag.home.pair.link?.direction === "active"
              ? `${bag.home.pair.link.daysTogether} days together`
              : bag.home.pair.link
                ? "Request waiting"
                : "Pair with one person, mutually"
          }
          onClick={() => bag.go({ name: "pair" })}
        />
      </Section>
      <Section label="Membership">
        <Row title="Emigo Gold" detail="Free" onClick={() => bag.go({ name: "gold" })} />
      </Section>
      <Section label="Preferences">
        <div className="flex items-center justify-between py-3">
          <span>Notifications</span>
          <Switch
            label="Notifications"
            on={bag.me.notifications}
            onToggle={() => {
              const next = !bag.me.notifications;
              if (next && typeof Notification !== "undefined") void Notification.requestPermission();
              void saveSettings({ data: { notifications: next } })
                .then(() => bag.reloadMe())
                .catch((error) => bag.say(errText(error)));
            }}
          />
        </div>
        <div className="flex gap-2 py-3">
          {(["ember", "light"] as const).map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => {
                void saveSettings({ data: { theme } }).then(() => bag.reloadMe());
              }}
              className={`h-11 flex-1 rounded-full ${bag.me.theme === theme ? "bg-cream text-cream-fg" : "bg-card"}`}
            >
              {theme === "ember" ? "Ember" : "Light"}
            </button>
          ))}
        </div>
        <Row title="Widgets" detail="Friends, fit, and what the photo shows" onClick={() => bag.go({ name: "widgets" })} />
      </Section>
      <Section label="Privacy">
        <Row title="Blocked accounts" onClick={() => bag.go({ name: "blocked" })} />
        <div className="flex items-center justify-between py-3">
          <span>Discoverable</span>
          <Switch
            label="Discoverable"
            on={bag.me.discoverable}
            onToggle={() => {
              void saveSettings({ data: { discoverable: !bag.me.discoverable } }).then(() => bag.reloadMe());
            }}
          />
        </div>
        <div className="flex items-center justify-between py-3">
          <span className="text-sm">Who can request</span>
          <button
            type="button"
            className="text-sm font-semibold"
            onClick={() => {
              const requestsMode = bag.me.requestsMode === "everyone" ? "code_only" : "everyone";
              void saveSettings({ data: { requestsMode } }).then(() => bag.reloadMe());
            }}
          >
            {bag.me.requestsMode === "everyone" ? "Everyone" : "Invite code"}
          </button>
        </div>
        <Row title="Privacy policy" onClick={() => bag.go({ name: "policy" })} />
        <Row
          title="Export my data"
          onClick={() => {
            void exportMine()
              .then((pack) => {
                const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "emigo-export.json";
                link.click();
                URL.revokeObjectURL(url);
              })
              .catch((error) => bag.say(errText(error)));
          }}
        />
        {confirm ? (
          <form
            className="py-3"
            onSubmit={(event) => {
              event.preventDefault();
              void deleteAccount({ data: phrase })
                .then(async () => {
                  clearWidgetCache();
                  try {
                    await signOut("/");
                  } catch {
                    window.location.href = "/";
                  }
                })
                .catch((error) => bag.say(errText(error)));
            }}
          >
            <Field label="Type DELETE" value={phrase} onChange={setPhrase} />
            <div className="mt-3">
              <CreamButton type="submit">Delete account</CreamButton>
            </div>
          </form>
        ) : (
          <button type="button" className="py-3 text-danger" onClick={() => setConfirm(true)}>
            Delete account
          </button>
        )}
      </Section>
      <Section label="Support">
        <Row title="Help & support" onClick={() => bag.go({ name: "help" })} />
        <Row title="Send feedback" onClick={() => bag.go({ name: "feedback" })} />
      </Section>
      {authEnabled && !gate ? (
        <button
          type="button"
          className="mt-8 h-12 w-full rounded-full border border-line"
          onClick={() => {
            clearWidgetCache();
            void signOut("/").catch(() => bag.say("Couldn’t sign out. Try again."));
          }}
        >
          Sign out
        </button>
      ) : null}
    </div>
  );
}

function Edit({ bag }: { bag: Bag }) {
  const [name, setName] = useState(bag.me.displayName);
  const [username, setUsername] = useState(bag.me.username);
  const [bio, setBio] = useState(bag.me.bio);
  const [avatar, setAvatar] = useState(bag.me.avatarData);
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void saveProfile({
          data: { displayName: name, username, bio, avatarData: avatar, finishSetup: true },
        })
          .then(async () => {
            await bag.reloadMe();
            bag.say("Profile saved.");
            bag.back();
          })
          .catch((error) => bag.say(errText(error)));
      }}
    >
      <div className="flex items-center gap-3">
        <Avatar src={avatar} name={name} size="lg" />
        <label className="text-sm font-semibold">
          Change photo
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void blobToJpeg(file, 256, 0.82)
                .then(setAvatar)
                .catch((error) => bag.say(errText(error)));
            }}
          />
        </label>
      </div>
      <Field label="Name" value={name} onChange={setName} />
      <Field label="Username" value={username} onChange={setUsername} />
      <Field label="Bio" value={bio} onChange={setBio} />
      <CreamButton type="submit">Save</CreamButton>
    </form>
  );
}

function Blocked({ bag }: { bag: Bag }) {
  const [people, setPeople] = useState<PersonRequest[]>([]);
  useEffect(() => {
    void listBlocked().then(setPeople).catch((error) => bag.say(errText(error)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (people.length === 0) return <p className="text-muted">No blocked accounts.</p>;
  return (
    <ul className="space-y-3">
      {people.map((person) => (
        <li key={person.userId} className="flex items-center gap-3">
          <Avatar src={person.avatarData} name={person.displayName} size="sm" />
          <span className="flex-1">{person.displayName}</span>
          <button
            type="button"
            className="text-sm"
            onClick={() => {
              void unblockPerson({ data: person.userId }).then(() =>
                setPeople((current) => current.filter((item) => item.userId !== person.userId)),
              );
            }}
          >
            Unblock
          </button>
        </li>
      ))}
    </ul>
  );
}

function Policy() {
  return (
    <div className="space-y-3 text-sm leading-6 text-muted">
      <p>Photos are private. Only the friends you pick can see a moment, and only while you stay friends.</p>
      <p>Unfriend, block, delete, or sign out and those photos stop being available. Widgets drop them too.</p>
      <p>Memories you save stay on your account and are not published.</p>
      <p>Emigo does not ask for your location, contacts, or microphone.</p>
    </div>
  );
}

function Help() {
  return (
    <div className="space-y-4 text-sm leading-6">
      <p>Add a friend with their username or invite code, then use the yellow camera to send a photo.</p>
      <p>The Moments grid keeps each friend’s newest photo. Home is the scroll of everything they sent you.</p>
      <p>
        A real iPhone or Android home-screen widget has to live in a native app. The Widgets screen here follows
        the same rules and updates while Emigo is open.
      </p>
    </div>
  );
}

function Feedback({ bag }: { bag: Bag }) {
  const [message, setMessage] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void sendFeedback({ data: message })
          .then(() => {
            bag.say("Thanks, we got it.");
            bag.back();
          })
          .catch((error) => bag.say(errText(error)));
      }}
    >
      <textarea value={message} onChange={(event) => setMessage(event.target.value)} className="h-40 w-full rounded-2xl border border-line bg-nav p-3 outline-none" />
      <CreamButton type="submit">Send</CreamButton>
    </form>
  );
}

function Gold() {
  return (
    <div>
      <h2 className="text-3xl font-extrabold">Emigo Gold</h2>
      <p className="mt-2 text-muted">Current tier: Free</p>
      <p className="mt-4 text-sm leading-6 text-muted">
        Sharing, chat, memories, and widgets stay free. Gold is a future option and there is nothing to buy here.
      </p>
    </div>
  );
}

function Notes({ bag }: { bag: Bag }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  useEffect(() => {
    void readNotes()
      .then(async (next) => {
        setNotes(next);
        await bag.reloadMe();
      })
      .catch((error) => bag.say(errText(error)));
    // Mark-as-read once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!notes) return <p className="text-muted">Loading…</p>;
  if (notes.length === 0) return <p className="text-muted">You’re all caught up.</p>;
  return (
    <ul className="space-y-3">
      {notes.map((note) => (
        <li key={note.id}>
          <button type="button" className="w-full rounded-2xl bg-card px-4 py-3 text-left" onClick={() => bag.openHref(note.href)}>
            <span className="block font-semibold">{note.title}</span>
            <span className="block text-sm text-muted">{note.body}</span>
            <span className="mt-1 block text-xs text-muted">{relTime(note.createdAt)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
