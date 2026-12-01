import type { HomeData, Me } from "@/lib/emigo/types";

export type View =
  | { name: "home" }
  | { name: "moments" }
  | { name: "memories" }
  | { name: "chat" }
  | { name: "settings" }
  | { name: "pair" }
  | { name: "share" }
  | { name: "friends" }
  | { name: "widgets" }
  | { name: "notes" }
  | { name: "blocked" }
  | { name: "edit" }
  | { name: "policy" }
  | { name: "help" }
  | { name: "feedback" }
  | { name: "gold" }
  | { name: "moment"; id: number }
  | { name: "friend"; userId: string }
  | { name: "thread"; friendId: string }
  | {
      name: "camera";
      mode: "share" | "memory" | "ask" | "together";
      askId?: number;
      togetherId?: number;
    }
  | { name: "doodle" }
  | { name: "ask"; id?: number }
  | { name: "ping"; id?: number }
  | { name: "poll"; id?: number }
  | { name: "together"; id?: number };

export type Bag = {
  me: Me;
  home: HomeData;
  offline: boolean;
  go: (view: View) => void;
  replace: (view: View) => void;
  back: () => void;
  say: (message: string) => void;
  reloadHome: () => Promise<void>;
  reloadMe: () => Promise<void>;
  openHref: (href: string) => void;
};

export function viewFromHref(href: string): View {
  if (href.startsWith("moment:")) return { name: "moment", id: Number(href.slice(7)) || 0 };
  if (href.startsWith("thread:")) return { name: "thread", friendId: href.slice(7) };
  if (href.startsWith("together:")) return { name: "together", id: Number(href.slice(9)) || 0 };
  if (href.startsWith("poll:")) return { name: "poll", id: Number(href.slice(5)) || 0 };
  if (href.startsWith("ask:")) return { name: "ask", id: Number(href.slice(4)) || 0 };
  if (href.startsWith("ping:")) return { name: "ping", id: Number(href.slice(5)) || 0 };
  if (href === "friends") return { name: "friends" };
  if (href === "pair") return { name: "pair" };
  if (href === "share") return { name: "share" };
  return { name: "notes" };
}

const TITLES: Partial<Record<View["name"], string>> = {
  memories: "Memories",
  chat: "Chat",
  settings: "Settings",
  pair: "Your person",
  share: "Share a moment",
  friends: "Friends",
  widgets: "Widgets",
  notes: "Notifications",
  blocked: "Blocked",
  edit: "Edit profile",
  policy: "Privacy",
  help: "Help",
  feedback: "Feedback",
  gold: "Emigo Gold",
  moment: "Photo",
  friend: "Friend",
  thread: "Chat",
  doodle: "Doodle",
  ask: "Ask for a moment",
  ping: "Ping",
  poll: "This or That",
  together: "Together",
};

export function titleFor(view: View): string {
  return TITLES[view.name] ?? "Emigo";
}

export function showsNav(view: View): boolean {
  return (
    view.name === "home" ||
    view.name === "moments" ||
    view.name === "memories" ||
    view.name === "chat" ||
    view.name === "settings"
  );
}

export function showsHomeHeader(view: View): boolean {
  return view.name === "home" || view.name === "moments";
}
