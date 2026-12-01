import { useEffect, useState, type ReactNode } from "react";
import { Heart, Laugh, Sparkles } from "lucide-react";
import { friendAlbum, friendCards, listSent, openMoment, reactToMoment, removeMoment, saveMemory } from "@/lib/emigo/server";
import type { Album, FeedItem, FriendCard, MomentDetail } from "@/lib/emigo/types";
import { shareJpegFile } from "@/lib/emigo/images";
import { relTime } from "@/lib/emigo/time";
import { Avatar, errText } from "./bits";
import { TogetherPanel } from "./together-panel";
import type { Bag } from "./nav";

export function HomeScreen({ bag }: { bag: Bag }) {
  const empty = bag.home.friendCount === 0 && bag.home.feed.length === 0;
  const banners = [
    ...bag.home.incoming.map((item) => ({
      key: `in-${item.id}`,
      title: item.displayName,
      body: "Sent you a friend request",
      href: "friends",
    })),
    ...bag.home.asks,
    ...bag.home.togethers,
    ...bag.home.polls,
    ...bag.home.pings,
  ];
  const pair = bag.home.pair;
  const link = pair.link;
  const paired = Boolean(link && link.direction === "active");
  const together = paired ? (
    <TogetherPanel onPair={() => bag.go({ name: "pair" })} onMemories={() => bag.go({ name: "memories" })} />
  ) : null;
  const pairCard = (
    <button
      type="button"
      onClick={() => bag.go({ name: "pair" })}
      className="block w-full rounded-card bg-card p-4 text-left"
    >
      {link && link.direction === "active" ? (
        <span className="flex items-center gap-3">
          <Avatar src={link.partner.avatarData} name={link.partner.displayName} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] tracking-wide text-muted uppercase">
              {link.relationshipName || "Your person"}
            </span>
            <span className="block truncate text-lg font-extrabold">
              {link.partner.nickname || link.partner.displayName}
            </span>
            <span className="block truncate text-sm text-muted">
              {link.daysTogether} {link.daysTogether === 1 ? "day" : "days"} together
              {link.partner.mood ? ` · ${link.partner.mood.replace(/_/g, " ")}` : ""}
            </span>
          </span>
        </span>
      ) : link ? (
        <span className="block">
          <span className="block font-semibold">
            {link.direction === "incoming"
              ? `${link.partner.displayName} wants to be your person`
              : `Waiting for ${link.partner.displayName}`}
          </span>
          <span className="block text-sm text-muted">
            {link.direction === "incoming" ? "Tap to accept or decline" : "Tap to see the request"}
          </span>
        </span>
      ) : (
        <span className="block">
          <span className="block font-semibold">Emigo is for two</span>
          <span className="block text-sm text-muted">Pair with your person to open your private world</span>
        </span>
      )}
    </button>
  );

  if (empty) {
    return (
      <div className="pt-4 space-y-4">
        {paired ? null : pairCard}
        {together}
        <div className="relative overflow-hidden rounded-card">
          <div className="grid grid-cols-2">
            <img src="/emigo/cafe.jpg" alt="" className="h-40 w-full object-cover blur-sm" />
            <img src="/emigo/window.jpg" alt="" className="h-40 w-full object-cover blur-sm" />
            <img src="/emigo/dusk.jpg" alt="" className="h-40 w-full object-cover blur-sm" />
            <img src="/emigo/friends.jpg" alt="" className="h-40 w-full object-cover blur-sm" />
          </div>
          <div className="absolute inset-0 bg-bg/35" />
        </div>
        <h2 className="mt-8 text-3xl font-extrabold tracking-tight">Add friends to start sharing moments</h2>
        <button
          type="button"
          onClick={() => bag.go({ name: "friends" })}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cream text-base font-semibold text-cream-fg"
        >
          Find friends
        </button>
        <p className="mt-4 text-sm leading-6 text-muted">
          When a friend shares a photo, it lands here. Your widget uses the same private list and
          only shows photos they sent you.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-4 pt-4">
      {paired ? null : pairCard}
      {together}
      {banners.map((banner) => (
        <button
          key={`${banner.href}-${banner.title}-${banner.body}`}
          type="button"
          onClick={() => bag.openHref(banner.href)}
          className="block w-full rounded-3xl bg-card px-4 py-3 text-left"
        >
          <span className="block font-semibold">{banner.title}</span>
          <span className="block text-sm text-muted">{banner.body}</span>
        </button>
      ))}
      {bag.home.feed.length === 0 ? (
        <p className="pt-10 text-center text-muted">No photos yet. Your friends’ newest shares will stack here.</p>
      ) : (
        bag.home.feed.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => bag.go({ name: "moment", id: item.id })}
            className="block w-full overflow-hidden rounded-card text-left"
          >
            <span className="relative block">
              <img src={item.thumbData} alt={item.caption || `Photo from ${item.displayName}`} className="frame-tall w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-linear-to-t from-ink/80 to-transparent px-4 pt-16 pb-4 text-on-photo">
                <Avatar src={item.avatarData} name={item.displayName} size="sm" />
                <span>
                  <span className="block font-semibold">{item.displayName}</span>
                  <span className="block text-sm opacity-80">{relTime(item.createdAt)}</span>
                </span>
              </span>
            </span>
          </button>
        ))
      )}
    </div>
  );
}

export function MomentsScreen({ bag }: { bag: Bag }) {
  const [cards, setCards] = useState<FriendCard[] | null>(null);
  const [sent, setSent] = useState<FeedItem[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let stop = false;
    const load = () => {
      void friendCards()
        .then((next) => {
          if (!stop) setCards(next);
        })
        .catch((caught) => {
          if (!stop) setError(errText(caught));
        });
      void listSent()
        .then((next) => {
          if (!stop) setSent(next);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 12000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);
  if (error) return <p className="pt-8 text-danger">{error}</p>;
  if (!cards) return <p className="pt-8 text-muted">Loading moments…</p>;
  if (cards.length === 0) {
    return (
      <div className="pt-4">
        <div className="grid grid-cols-2 gap-3">
          {["one", "two", "three", "four"].map((key) => (
            <div key={key} className="frame-card rounded-tile bg-card" />
          ))}
        </div>
        <h2 className="mt-8 text-3xl font-extrabold tracking-tight">A card for every friend</h2>
        <p className="mt-3 text-sm leading-6 text-muted">
          Once your friends start sharing, their newest photo shows up here.
        </p>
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
  return (
    <>
    <div className="grid grid-cols-2 gap-3 pt-4">
      {cards.map((card) => (
        <button
          key={card.userId}
          type="button"
          onClick={() => bag.go({ name: "friend", userId: card.userId })}
          className="relative frame-card overflow-hidden rounded-tile text-left"
        >
          {card.thumbData ? (
            <img src={card.thumbData} alt="" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center bg-card px-3 text-center text-sm text-muted">
              No photo yet
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/80 to-transparent px-3 pt-10 pb-3 text-on-photo">
            <span className="flex items-center gap-2 font-semibold">
              {card.displayName}
              {!card.seen ? <i className="size-2 rounded-full bg-sun" /> : null}
            </span>
            <span className="block text-xs opacity-80">{card.createdAt ? relTime(card.createdAt) : "Waiting"}</span>
          </span>
        </button>
      ))}
    </div>
    {sent.length > 0 ? (
      <div className="mt-6">
        <h2 className="text-sm font-semibold text-muted">Photos you sent</h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {sent.map((item) => (
            <button key={item.id} type="button" onClick={() => bag.go({ name: "moment", id: item.id })}>
              <img src={item.thumbData} alt={item.caption || "Photo you sent"} className="aspect-square w-full rounded-2xl object-cover" />
            </button>
          ))}
        </div>
      </div>
    ) : null}
    </>
  );
}

export function MomentScreen({ bag, id }: { bag: Bag; id: number }) {
  const [moment, setMoment] = useState<MomentDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void openMoment({ data: id })
      .then(setMoment)
      .catch((caught) => setError(errText(caught)));
  }, [id]);
  if (error) return <p className="text-danger">{error}</p>;
  if (!moment) return <p className="text-muted">Opening photo…</p>;
  const mine = (name: string) => moment.reactions.find((item) => item.reaction === name)?.mine;
  async function react(name: string) {
    try {
      await reactToMoment({ data: { id, reaction: name } });
      setMoment(await openMoment({ data: id }));
    } catch (caught) {
      bag.say(errText(caught));
    }
  }
  return (
    <div>
      <img src={moment.imageData} alt={moment.caption || `Photo from ${moment.displayName}`} className="w-full rounded-card object-cover" />
      <button type="button" className="mt-4 flex items-center gap-3" onClick={() => bag.go({ name: "friend", userId: moment.authorId })}>
        <Avatar src={moment.avatarData} name={moment.displayName} size="sm" />
        <span>
          <span className="block font-semibold">{moment.displayName}</span>
          <span className="block text-sm text-muted">{relTime(moment.createdAt)}</span>
        </span>
      </button>
      {moment.caption ? <p className="mt-3 text-base">{moment.caption}</p> : null}
      <div className="mt-4 flex gap-2">
        <ReactButton label="Heart" on={Boolean(mine("heart"))} onClick={() => void react("heart")}>
          <Heart className="size-5" />
        </ReactButton>
        <ReactButton label="Laugh" on={Boolean(mine("laugh"))} onClick={() => void react("laugh")}>
          <Laugh className="size-5" />
        </ReactButton>
        <ReactButton label="Spark" on={Boolean(mine("spark"))} onClick={() => void react("spark")}>
          <Sparkles className="size-5" />
        </ReactButton>
      </div>
      <div className="mt-4 space-y-3">
        <button
          type="button"
          className="h-12 w-full rounded-full bg-cream font-semibold text-cream-fg"
          onClick={() => {
            void saveMemory({
              data: { imageData: moment.imageData, thumbData: moment.thumbData, caption: moment.caption },
            })
              .then(() => bag.say("Saved to your private memories."))
              .catch((caught) => bag.say(errText(caught)));
          }}
        >
          Save privately
        </button>
        {moment.mine ? (
          <>
            <button
              type="button"
              className="h-12 w-full rounded-full border border-line font-semibold"
              onClick={() => {
                void shareJpegFile(moment.imageData, moment.caption)
                  .then((result) => {
                    if (result === "shared") bag.say("Choose Google Drive, then who can open the photo.");
                    if (result === "saved") bag.say("Photo saved. Add it to Drive and choose who can view it.");
                  })
                  .catch((caught) => bag.say(errText(caught)));
              }}
            >
              Share to Drive
            </button>
            <button
              type="button"
              className="h-12 w-full rounded-full border border-line font-semibold text-danger"
              onClick={() => {
                void removeMoment({ data: id })
                  .then(async () => {
                    await bag.reloadHome();
                    bag.say("Photo removed for everyone it was shared with.");
                    bag.back();
                  })
                  .catch((caught) => bag.say(errText(caught)));
              }}
            >
              Delete photo
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ReactButton({
  children,
  label,
  on,
  onClick,
}: {
  children: ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`grid size-12 place-items-center rounded-full ${on ? "bg-sun text-ink" : "bg-card text-fg"}`}
    >
      {children}
    </button>
  );
}

export function AlbumScreen({ bag, userId }: { bag: Bag; userId: string }) {
  const [album, setAlbum] = useState<Album | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void friendAlbum({ data: userId })
      .then(setAlbum)
      .catch((caught) => setError(errText(caught)));
  }, [userId]);
  if (error) return <p className="text-danger">{error}</p>;
  if (!album) return <p className="text-muted">Loading…</p>;
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar src={album.friend.avatarData} name={album.friend.displayName} />
        <div>
          <h2 className="text-xl font-bold">{album.friend.displayName}</h2>
          <p className="text-sm text-muted">@{album.friend.username}</p>
        </div>
      </div>
      {album.items.length === 0 ? (
        <p className="mt-8 text-muted">No shared photos from {album.friend.displayName} yet.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {album.items.map((item) => (
            <button key={item.id} type="button" onClick={() => bag.go({ name: "moment", id: item.id })}>
              <img src={item.thumbData} alt={item.caption || "Shared photo"} className="aspect-square w-full rounded-2xl object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
