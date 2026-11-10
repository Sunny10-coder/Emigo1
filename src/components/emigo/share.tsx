import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Camera, Columns2, Pencil, Sparkles, Users } from "lucide-react";
import { canvasToJpeg } from "@/lib/emigo/images";
import {
  answerPoll,
  cancelTogether,
  listFriends,
  listInteractions,
  seePing,
  sendAsk,
  sendPing,
  sendPoll,
  sharePhoto,
  startTogether,
} from "@/lib/emigo/server";
import type { Friend, Interactions } from "@/lib/emigo/types";
import { CreamButton, FriendPick, errText } from "./bits";
import type { Bag } from "./nav";

export function ShareScreen({ bag }: { bag: Bag }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">A small thing, just for one friend.</p>
      <button type="button" onClick={() => bag.go({ name: "ask" })} className="w-full rounded-card bg-peach p-5 text-left text-ink">
        <Camera className="size-6" />
        <h2 className="mt-3 text-2xl font-extrabold">Ask for a Moment</h2>
        <p className="mt-1 text-sm">Ask them to send a photo of lunch, a view, or right now.</p>
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => bag.go({ name: "doodle" })} className="min-h-40 rounded-card bg-lilac p-4 text-left text-ink">
          <Pencil className="size-6" />
          <h2 className="mt-3 text-xl font-extrabold">Doodle</h2>
        </button>
        <button type="button" onClick={() => bag.go({ name: "ping" })} className="min-h-40 rounded-card bg-mint p-4 text-left text-ink">
          <Sparkles className="size-6" />
          <h2 className="mt-3 text-xl font-extrabold">Ping</h2>
        </button>
        <button type="button" onClick={() => bag.go({ name: "poll" })} className="min-h-40 rounded-card bg-sky p-4 text-left text-ink">
          <Columns2 className="size-6" />
          <h2 className="mt-3 text-xl font-extrabold">This or That</h2>
        </button>
        <button type="button" onClick={() => bag.go({ name: "together" })} className="min-h-40 rounded-card bg-blush p-4 text-left text-ink">
          <Users className="size-6" />
          <h2 className="mt-3 text-xl font-extrabold">Together</h2>
        </button>
      </div>
    </div>
  );
}

function useFriends() {
  const [friends, setFriends] = useState<Friend[]>([]);
  useEffect(() => {
    void listFriends().then(setFriends).catch(() => undefined);
  }, []);
  return friends;
}

export function AskScreen({ bag, id }: { bag: Bag; id?: number }) {
  const friends = useFriends();
  const [friendId, setFriendId] = useState("");
  const [prompt, setPrompt] = useState("What are you looking at right now?");
  const [items, setItems] = useState<Interactions | null>(null);
  useEffect(() => {
    void listInteractions().then(setItems).catch(() => undefined);
  }, []);
  const prompts = ["What are you looking at right now?", "Show me lunch.", "Send the view from your window."];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {prompts.map((item) => (
          <button key={item} type="button" onClick={() => setPrompt(item)} className="rounded-full bg-card px-3 py-2 text-sm">
            {item}
          </button>
        ))}
      </div>
      <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} className="h-24 w-full rounded-2xl border border-line bg-nav p-3 outline-none" />
      <FriendPick friends={friends} selected={friendId ? [friendId] : []} onToggle={setFriendId} />
      <CreamButton
        onClick={() => {
          void sendAsk({ data: { friendId, prompt } })
            .then(async () => {
              await bag.reloadHome();
              bag.say("Asked. They’ll get a notification.");
              bag.back();
            })
            .catch((error) => bag.say(errText(error)));
        }}
      >
        Send ask
      </CreamButton>
      <h2 className="pt-4 font-bold">Waiting</h2>
      {(items?.asks ?? []).map((ask) => (
        <div key={ask.id} className={`rounded-2xl bg-card p-3 ${id === ask.id ? "ring-2 ring-sun" : ""}`}>
          <p className="font-semibold">{ask.personName}</p>
          <p className="text-sm text-muted">{ask.prompt}</p>
          <p className="mt-1 text-xs text-muted">
            {ask.direction === "in" ? "For you" : "You asked"} · {ask.status}
          </p>
          {ask.direction === "in" && ask.status === "pending" ? (
            <button
              type="button"
              className="mt-3 h-11 rounded-full bg-cream px-4 text-sm font-semibold text-cream-fg"
              onClick={() => bag.go({ name: "camera", mode: "ask", askId: ask.id })}
            >
              Reply with camera
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function PingScreen({ bag, id }: { bag: Bag; id?: number }) {
  const friends = useFriends();
  const [friendId, setFriendId] = useState("");
  const [message, setMessage] = useState("Thinking of you");
  const [items, setItems] = useState<Interactions | null>(null);
  useEffect(() => {
    void listInteractions().then((next) => {
      setItems(next);
      if (id) {
        const ping = next.pings.find((item) => item.id === id);
        if (ping && !ping.seen) void seePing({ data: id }).then(() => bag.reloadHome());
      }
    });
  }, [id, bag]);
  return (
    <div className="space-y-4">
      {["Thinking of you", "Hey", "Look up"].map((item) => (
        <button key={item} type="button" onClick={() => setMessage(item)} className="mr-2 rounded-full bg-mint px-3 py-2 text-sm text-ink">
          {item}
        </button>
      ))}
      <input value={message} onChange={(event) => setMessage(event.target.value)} className="h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none" />
      <FriendPick friends={friends} selected={friendId ? [friendId] : []} onToggle={setFriendId} />
      <CreamButton
        onClick={() => {
          void sendPing({ data: { friendId, message } })
            .then(async () => {
              await bag.reloadHome();
              bag.say("Ping sent.");
              bag.back();
            })
            .catch((error) => bag.say(errText(error)));
        }}
      >
        Send ping
      </CreamButton>
      {(items?.pings ?? []).map((ping) => (
        <button
          key={ping.id}
          type="button"
          className="block w-full rounded-2xl bg-card p-3 text-left"
          onClick={() => {
            void seePing({ data: ping.id }).then(() => bag.reloadHome());
          }}
        >
          <span className="font-semibold">{ping.fromName}</span>
          <span className="mt-1 block text-sm text-muted">{ping.message}</span>
        </button>
      ))}
    </div>
  );
}

export function PollScreen({ bag, id }: { bag: Bag; id?: number }) {
  const friends = useFriends();
  const [friendId, setFriendId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [optionA, setOptionA] = useState("");
  const [optionB, setOptionB] = useState("");
  const [items, setItems] = useState<Interactions | null>(null);
  function load() {
    void listInteractions().then(setItems).catch((error) => bag.say(errText(error)));
  }
  useEffect(load, []);
  return (
    <div className="space-y-3">
      <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Question" className="h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none" />
      <input value={optionA} onChange={(e) => setOptionA(e.target.value)} placeholder="Choice A" className="h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none" />
      <input value={optionB} onChange={(e) => setOptionB(e.target.value)} placeholder="Choice B" className="h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none" />
      <FriendPick friends={friends} selected={friendId ? [friendId] : []} onToggle={setFriendId} />
      <CreamButton
        onClick={() => {
          void sendPoll({ data: { friendId, prompt, optionA, optionB, imageA: null, imageB: null } })
            .then(async () => {
              await bag.reloadHome();
              bag.say("Question sent.");
              load();
            })
            .catch((error) => bag.say(errText(error)));
        }}
      >
        Send
      </CreamButton>
      {(items?.polls ?? []).map((poll) => (
        <article key={poll.id} className={`rounded-card bg-sky p-4 text-ink ${id === poll.id ? "ring-2 ring-sun" : ""}`}>
          <h3 className="text-lg font-extrabold">{poll.prompt}</h3>
          <p className="text-sm">{poll.mineIsAuthor ? `To ${poll.recipientName}` : `From ${poll.authorName}`}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["a", "b"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                disabled={poll.status !== "open"}
                onClick={() => {
                  void answerPoll({ data: { id: poll.id, choice } })
                    .then(() => {
                      bag.say("Answer saved.");
                      load();
                    })
                    .catch((error) => bag.say(errText(error)));
                }}
                className={`rounded-2xl bg-bg/10 px-3 py-4 text-left font-semibold ${poll.myChoice === choice ? "bg-bg text-fg" : ""}`}
              >
                {choice === "a" ? poll.optionA : poll.optionB}
                <span className="mt-1 block text-xs font-normal">
                  {poll.myChoice === choice ? "You" : ""}
                  {poll.theirChoice === choice ? " Them" : ""}
                </span>
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

export function TogetherScreen({ bag, id }: { bag: Bag; id?: number }) {
  const friends = useFriends();
  const [friendId, setFriendId] = useState("");
  const [prompt, setPrompt] = useState("Right now");
  const [items, setItems] = useState<Interactions | null>(null);
  function load() {
    void listInteractions().then(setItems).catch(() => undefined);
  }
  useEffect(load, []);
  return (
    <div className="space-y-4">
      <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="h-12 w-full rounded-2xl border border-line bg-nav px-3 outline-none" />
      <FriendPick friends={friends} selected={friendId ? [friendId] : []} onToggle={setFriendId} />
      <CreamButton
        onClick={() => {
          void startTogether({ data: { friendId, prompt } })
            .then(async () => {
              await bag.reloadHome();
              bag.say("Invite sent. Photos stay hidden until you both send one.");
              load();
            })
            .catch((error) => bag.say(errText(error)));
        }}
      >
        Start together moment
      </CreamButton>
      {(items?.togethers ?? []).map((item) => (
        <article key={item.id} className={`rounded-card bg-blush p-4 text-ink ${id === item.id ? "ring-2 ring-ink" : ""}`}>
          <h3 className="font-extrabold">{item.partnerName}</h3>
          <p className="text-sm">{item.prompt || "Together"} · {item.status}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {item.mineImage ? (
              <img src={item.mineImage} alt="Your photo" className="aspect-square rounded-2xl object-cover" />
            ) : (
              <div className="grid aspect-square place-items-center rounded-2xl bg-bg/10 text-sm">Your photo</div>
            )}
            {item.theirImage ? (
              <img src={item.theirImage} alt="Their photo" className="aspect-square rounded-2xl object-cover" />
            ) : (
              <div className="grid aspect-square place-items-center rounded-2xl bg-bg/10 text-center text-sm">
                {item.theirIn ? "Hidden until you both finish" : "Waiting for them"}
              </div>
            )}
          </div>
          {item.status === "pending" && !item.mineIn ? (
            <button
              type="button"
              className="mt-3 h-11 w-full rounded-full bg-ink font-semibold text-on-photo"
              onClick={() => bag.go({ name: "camera", mode: "together", togetherId: item.id })}
            >
              Add your photo
            </button>
          ) : null}
          {item.status === "pending" ? (
            <button
              type="button"
              className="mt-2 text-sm"
              onClick={() => {
                void cancelTogether({ data: item.id }).then(() => {
                  bag.say("Cancelled.");
                  load();
                });
              }}
            >
              Cancel
            </button>
          ) : null}
        </article>
      ))}
    </div>
  );
}

export function DoodleScreen({ bag }: { bag: Bag }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [color, setColor] = useState("#ffdf00");
  const [eraser, setEraser] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendId, setFriendId] = useState("");
  useEffect(() => {
    void listFriends().then(setFriends);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);
  function pos(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * event.currentTarget.width,
      y: ((event.clientY - rect.top) / rect.height) * event.currentTarget.height,
    };
  }
  return (
    <div className="space-y-4">
      <canvas
        ref={canvasRef}
        width={640}
        height={640}
        className="w-full touch-none rounded-card bg-ink"
        onPointerDown={(event) => {
          drawing.current = true;
          const ctx = canvasRef.current?.getContext("2d");
          if (!ctx) return;
          const point = pos(event);
          ctx.beginPath();
          ctx.moveTo(point.x, point.y);
        }}
        onPointerMove={(event) => {
          if (!drawing.current) return;
          const ctx = canvasRef.current?.getContext("2d");
          if (!ctx) return;
          const point = pos(event);
          ctx.strokeStyle = eraser ? "#000000" : color;
          ctx.lineWidth = eraser ? 28 : 8;
          ctx.lineCap = "round";
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        onPointerLeave={() => {
          drawing.current = false;
        }}
      />
      <div className="flex flex-wrap gap-2">
        {[
          ["bg-sun", "Sun"],
          ["bg-blush", "Blush"],
          ["bg-sky", "Sky"],
          ["bg-mint", "Mint"],
          ["bg-cream", "Cream"],
        ].map(([swatch, label]) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            onClick={(event) => {
              setColor(getComputedStyle(event.currentTarget).backgroundColor);
              setEraser(false);
            }}
            className={`size-10 rounded-full border border-line ${swatch}`}
          />
        ))}
        <button type="button" className="rounded-full bg-card px-3 text-sm" onClick={() => setEraser(true)}>
          Eraser
        </button>
        <button
          type="button"
          className="rounded-full bg-card px-3 text-sm"
          onClick={() => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext("2d");
            if (!canvas || !ctx) return;
            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }}
        >
          Clear
        </button>
      </div>
      <FriendPick friends={friends} selected={friendId ? [friendId] : []} onToggle={setFriendId} />
      <CreamButton
        onClick={() => {
          const canvas = canvasRef.current;
          if (!canvas || !friendId) {
            bag.say("Pick a friend.");
            return;
          }
          try {
            const image = canvasToJpeg(canvas, 0.85);
            const thumb = document.createElement("canvas");
            thumb.width = 480;
            thumb.height = 480;
            thumb.getContext("2d")?.drawImage(canvas, 0, 0, 480, 480);
            const small = canvasToJpeg(thumb, 0.8);
            void sharePhoto({
              data: {
                imageData: image,
                thumbData: small,
                caption: "Doodle",
                recipientIds: [friendId],
                saveMemory: false,
                kind: "doodle",
              },
            })
              .then(async () => {
                await bag.reloadHome();
                bag.say("Doodle sent.");
                bag.back();
              })
              .catch((error) => bag.say(errText(error)));
          } catch (error) {
            bag.say(errText(error));
          }
        }}
      >
        Send doodle
      </CreamButton>
    </div>
  );
}
