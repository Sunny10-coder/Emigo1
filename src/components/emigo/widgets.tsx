import { useEffect, useState } from "react";
import { deleteWidget, listFriends, listWidgets, saveWidget } from "@/lib/emigo/server";
import type { Friend, WidgetSlot } from "@/lib/emigo/types";
import { relTime } from "@/lib/emigo/time";
import { clearWidgetCache, readWidgetCache, writeWidgetCache } from "@/lib/emigo/widget-cache";
import { errText } from "./bits";
import type { Bag } from "./nav";

const emptyForm = {
  id: 0,
  label: "Latest",
  mode: "any" as WidgetSlot["mode"],
  friendId: "",
  fit: "fill" as WidgetSlot["fit"],
  showName: true,
  showTime: true,
  size: "medium" as WidgetSlot["size"],
};

export function WidgetScreen({ bag }: { bag: Bag }) {
  const [slots, setSlots] = useState<WidgetSlot[] | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [cached, setCached] = useState(false);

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
      } else {
        bag.say(errText(error));
      }
    }
  }

  useEffect(() => {
    void listFriends().then(setFriends);
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [bag.me.userId]);

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted">
        Android and iOS can pin a live photo on the home screen only from their own apps, and the
        system chooses when that widget refreshes. This browser can’t install that. The cards below
        use the same rules: a friend’s newest photo replaces the last one, it stays if you go
        offline, and it clears if you sign out, unfriend, or block them.
      </p>
      {cached ? <p className="text-sm text-muted">Offline — last saved widget photo.</p> : null}
      <button type="button" className="text-sm font-semibold" onClick={() => void load()}>
        Refresh now
      </button>
      <div className="space-y-4">
        {(slots ?? []).map((slot) => (
          <WidgetCard
            key={slot.id}
            slot={slot}
            onEdit={() => {
              setForm({
                id: slot.id,
                label: slot.label,
                mode: slot.mode,
                friendId: slot.friendId ?? "",
                fit: slot.fit,
                showName: slot.showName,
                showTime: slot.showTime,
                size: slot.size,
              });
              setEditing(true);
            }}
            onDelete={() => {
              void deleteWidget({ data: slot.id }).then(() => {
                clearWidgetCache();
                void load();
              });
            }}
          />
        ))}
        {slots && slots.length === 0 ? (
          <div className="grid h-48 place-items-center rounded-card bg-card text-sm text-muted">No widget yet</div>
        ) : null}
      </div>
      {editing ? (
        <form
          className="space-y-3 rounded-card bg-nav p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveWidget({
              data: {
                id: form.id,
                label: form.label,
                mode: form.mode,
                friendId: form.friendId || null,
                fit: form.fit,
                showName: form.showName,
                showTime: form.showTime,
                size: form.size,
              },
            })
              .then(() => {
                setEditing(false);
                setForm(emptyForm);
                return load();
              })
              .catch((error) => bag.say(errText(error)));
          }}
        >
          <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="h-11 w-full rounded-full bg-bg px-3 outline-none" />
          <div className="flex gap-2">
            {(["any", "friend", "favorites"] as const).map((mode) => (
              <button key={mode} type="button" onClick={() => setForm({ ...form, mode })} className={`h-10 flex-1 rounded-full text-sm ${form.mode === mode ? "bg-cream text-cream-fg" : "bg-card"}`}>
                {mode === "any" ? "Anyone" : mode === "friend" ? "One friend" : "Favorites"}
              </button>
            ))}
          </div>
          {form.mode === "friend" ? (
            <select value={form.friendId} onChange={(e) => setForm({ ...form, friendId: e.target.value })} className="h-11 w-full rounded-full bg-bg px-3">
              <option value="">Choose</option>
              {friends.map((friend) => (
                <option key={friend.userId} value={friend.userId}>
                  {friend.displayName}
                </option>
              ))}
            </select>
          ) : null}
          <div className="flex gap-2">
            {(["small", "medium", "large"] as const).map((size) => (
              <button key={size} type="button" onClick={() => setForm({ ...form, size })} className={`h-10 flex-1 rounded-full text-sm capitalize ${form.size === size ? "bg-sun text-ink" : "bg-card"}`}>
                {size}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setForm({ ...form, fit: form.fit === "fill" ? "fit" : "fill" })} className="h-10 flex-1 rounded-full bg-card text-sm">
              {form.fit === "fill" ? "Fill" : "Fit"}
            </button>
            <button type="button" onClick={() => setForm({ ...form, showName: !form.showName })} className="h-10 flex-1 rounded-full bg-card text-sm">
              Name {form.showName ? "on" : "off"}
            </button>
            <button type="button" onClick={() => setForm({ ...form, showTime: !form.showTime })} className="h-10 flex-1 rounded-full bg-card text-sm">
              Time {form.showTime ? "on" : "off"}
            </button>
          </div>
          <button type="submit" className="h-12 w-full rounded-full bg-cream font-semibold text-cream-fg">
            Save widget
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="h-12 w-full rounded-full bg-cream font-semibold text-cream-fg"
          onClick={() => {
            setForm(emptyForm);
            setEditing(true);
          }}
        >
          Add widget
        </button>
      )}
    </div>
  );
}

function WidgetCard({ slot, onEdit, onDelete }: { slot: WidgetSlot; onEdit: () => void; onDelete: () => void }) {
  const height = slot.size === "small" ? "h-36" : slot.size === "large" ? "h-80" : "h-56";
  return (
    <article className={`relative overflow-hidden rounded-card bg-card ${height}`}>
      {slot.moment ? (
        <img
          src={slot.moment.imageData}
          alt={slot.moment.caption || `Photo from ${slot.moment.authorName}`}
          className={`size-full ${slot.fit === "fit" ? "object-contain" : "object-cover"}`}
        />
      ) : (
        <div className="grid size-full place-items-center px-6 text-center text-sm text-muted">
          No photo for {slot.label} yet
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-linear-to-t from-ink/70 to-transparent p-3 text-on-photo">
        <div>
          <p className="text-xs opacity-80">{slot.label}</p>
          {slot.showName && slot.moment ? <p className="font-semibold">{slot.moment.authorName}</p> : null}
          {slot.showTime && slot.moment ? <p className="text-xs opacity-80">{relTime(slot.moment.createdAt)}</p> : null}
          {slot.ping ? <p className="text-xs">Ping: {slot.ping}</p> : null}
        </div>
        <div className="flex gap-2 text-xs">
          <button type="button" onClick={onEdit}>
            Edit
          </button>
          <button type="button" onClick={onDelete}>
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}
