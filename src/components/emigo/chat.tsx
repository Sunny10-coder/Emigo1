import { useEffect, useRef, useState } from "react";
import { blobToJpeg } from "@/lib/emigo/images";
import { listThreads, openThread, sendChat, setTyping } from "@/lib/emigo/server";
import type { Thread, ThreadData } from "@/lib/emigo/types";
import { relTime } from "@/lib/emigo/time";
import { Avatar, errText } from "./bits";
import type { Bag } from "./nav";

export function ChatScreen({ bag }: { bag: Bag }) {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void listThreads()
      .then(setThreads)
      .catch((caught) => setError(errText(caught)));
  }, [bag.home.notifications.length]);
  if (error) return <p className="text-danger">{error}</p>;
  if (!threads) return <p className="text-muted">Loading chats…</p>;
  if (bag.me.friendCount === 0) {
    return (
      <div className="pt-6 text-center">
        <img src="/emigo/friends.jpg" alt="" className="mx-auto h-56 w-full rounded-card object-cover" />
        <h2 className="mt-8 text-3xl font-extrabold">No friends yet</h2>
        <button
          type="button"
          onClick={() => bag.go({ name: "friends" })}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cream text-base font-semibold text-cream-fg"
        >
          Find friends
        </button>
      </div>
    );
  }
  const shown = threads.filter((thread) => {
    const q = query.toLowerCase();
    return !q || thread.displayName.toLowerCase().includes(q) || thread.lastBody.toLowerCase().includes(q);
  });
  return (
    <div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search chats"
        className="mb-4 h-12 w-full rounded-full border border-line bg-nav px-4 outline-none"
      />
      <ul className="space-y-2">
        {shown.map((thread) => (
          <li key={thread.friendId}>
            <button type="button" onClick={() => bag.go({ name: "thread", friendId: thread.friendId })} className="flex w-full items-center gap-3 py-2 text-left">
              <Avatar src={thread.avatarData} name={thread.displayName} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{thread.displayName}</span>
                  <span className="text-xs text-muted">{relTime(thread.lastAt)}</span>
                </span>
                <span className="block truncate text-sm text-muted">{thread.lastBody || "Say hello"}</span>
              </span>
              {thread.unread > 0 ? <i className="size-2 rounded-full bg-sun" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ThreadScreen({ bag, friendId }: { bag: Bag; friendId: string }) {
  const [data, setData] = useState<ThreadData | null>(null);
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<number | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  async function load() {
    const next = await openThread({ data: friendId });
    setData(next);
  }
  useEffect(() => {
    void load().catch((caught) => setError(errText(caught)));
    const timer = window.setInterval(() => {
      void load().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [friendId]);
  useEffect(() => {
    scroller.current?.scrollTo(0, scroller.current.scrollHeight);
  }, [data?.messages.length]);

  async function send(imageData: string | null) {
    const text = body.trim();
    if (!text && !imageData) return;
    setBody("");
    setReply(null);
    try {
      await sendChat({ data: { friendId, body: text, imageData, replyTo: reply } });
      await load();
    } catch (caught) {
      setError(errText(caught));
    }
  }

  if (error && !data) return <p className="text-danger">{error}</p>;
  if (!data) return <p className="text-muted">Opening chat…</p>;
  const lastMine = [...data.messages].reverse().find((message) => message.mine);
  return (
    <div>
      <button type="button" className="mb-3 flex items-center gap-2" onClick={() => bag.go({ name: "friend", userId: friendId })}>
        <Avatar src={data.friend.avatarData} name={data.friend.displayName} size="sm" />
        <span className="font-semibold">{data.friend.displayName}</span>
      </button>
      <div ref={scroller} className="max-h-[55dvh] space-y-2 overflow-y-auto">
        {data.messages.map((message) => (
          <button
            key={message.id}
            type="button"
            onClick={() => setReply(message.id)}
            className={`block max-w-[85%] rounded-3xl px-4 py-2 text-left ${message.mine ? "ml-auto bg-cream text-cream-fg" : "bg-card text-fg"}`}
          >
            {message.replyBody ? <span className="mb-1 block text-xs opacity-70">{message.replyBody}</span> : null}
            {message.imageData ? <img src={message.imageData} alt="Shared in chat" className="mb-1 max-h-56 rounded-2xl" /> : null}
            {message.body ? <span>{message.body}</span> : null}
            <span className="mt-1 block text-xs opacity-60">{relTime(message.createdAt)}</span>
          </button>
        ))}
      </div>
      {data.typing ? <p className="mt-2 text-xs text-muted">Typing…</p> : null}
      {lastMine ? (
        <p className="mt-1 text-right text-xs text-muted">{lastMine.readAt ? "Read" : "Delivered"}</p>
      ) : null}
      {reply ? (
        <p className="mt-2 text-xs text-muted">
          Replying · <button type="button" onClick={() => setReply(null)}>cancel</button>
        </p>
      ) : null}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(null);
        }}
      >
        <button type="button" className="text-sm text-muted" onClick={() => fileRef.current?.click()} aria-label="Send a photo">
          Photo
        </button>
        <input
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            void setTyping({ data: friendId }).catch(() => undefined);
          }}
          className="h-12 flex-1 rounded-full border border-line bg-nav px-4 outline-none"
          placeholder="Message"
        />
        <button type="submit" className="rounded-full bg-cream px-4 font-semibold text-cream-fg">
          Send
        </button>
      </form>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void blobToJpeg(file, 1000, 0.82)
            .then((image) => send(image))
            .catch((caught) => setError(errText(caught)));
        }}
      />
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
