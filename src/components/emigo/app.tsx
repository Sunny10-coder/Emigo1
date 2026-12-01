import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Bell, CalendarDays, Camera, House, Layers, MessageCircle, Plus, CircleUser, Sparkles } from "lucide-react";
import { getMe, loadHome, touchDevice } from "@/lib/emigo/server";
import type { HomeData, Me } from "@/lib/emigo/types";
import { deviceId } from "@/lib/emigo/widget-cache";
import { AlbumScreen, MomentScreen, MomentsScreen } from "./feed";
import { CameraScreen } from "./camera";
import { ChatScreen, ThreadScreen } from "./chat";
import { MemoriesScreen } from "./memories";
import { FriendsScreen, SetupScreen } from "./people";
import { AskScreen, DoodleScreen, PingScreen, PollScreen, ShareScreen, TogetherScreen } from "./share";
import { SettingsScreen } from "./settings";
import { WidgetScreen } from "./widgets";
import { Header, Wordmark, errText } from "./bits";
import { DashboardScreen } from "./dashboard";
import { showsHomeHeader, showsNav, titleFor, viewFromHref, type Bag, type View } from "./nav";

export function EmigoApp() {
  const [me, setMe] = useState<Me | null>(null);
  const [home, setHome] = useState<HomeData | null>(null);
  const [stack, setStack] = useState<View[]>([{ name: "home" }]);
  const [toast, setToast] = useState("");
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState("");
  const seenNote = useRef<number | null>(null);
  const view = stack[stack.length - 1] ?? { name: "home" as const };

  const say = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }, []);

  const reloadMe = useCallback(async () => {
    const next = await getMe();
    setMe(next);
    return next;
  }, []);

  const reloadHome = useCallback(async () => {
    const next = await loadHome();
    setHome(next);
    setOffline(false);
    const fresh = next.notifications.filter((note) => !note.read);
    const maxId = fresh.reduce((max, note) => Math.max(max, note.id), 0);
    if (seenNote.current == null) {
      seenNote.current = maxId;
    } else if (maxId > seenNote.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
      const note = fresh.find((item) => item.id === maxId);
      if (note) {
        const popup = new Notification(note.title, { body: note.body });
        popup.onclick = () => {
          window.focus();
          setStack((current) => [...current, viewFromHref(note.href)]);
        };
      }
      seenNote.current = maxId;
    }
  }, []);

  useEffect(() => {
    let stop = false;
    void (async () => {
      try {
        await reloadMe();
        await reloadHome();
        await touchDevice({ data: deviceId() });
      } catch (error) {
        if (!stop) setFailed(errText(error));
      }
    })();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void reloadHome().catch(() => setOffline(true));
      void reloadMe().catch(() => undefined);
    }, 12000);
    const onOff = () => setOffline(!navigator.onLine);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOff);
    return () => {
      stop = true;
      window.clearInterval(timer);
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOff);
    };
  }, [reloadHome, reloadMe]);

  useEffect(() => {
    if (!me) return;
    document.documentElement.classList.toggle("theme-light", me.theme === "light");
  }, [me]);

  const go = (next: View) => setStack((current) => [...current, next]);
  const replace = (next: View) => setStack([next]);
  const back = () => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));

  if (failed && !me) {
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-md place-items-center bg-bg px-6 text-center text-fg">
        <div>
          <Wordmark />
          <p className="mt-6 text-muted">{failed}</p>
          <button type="button" className="mt-4 underline" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!me || !home) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg text-fg">
        <Wordmark />
      </main>
    );
  }

  if (me.needsSetup) {
    return (
      <SetupScreen
        me={me}
        onDone={(next) => {
          setMe(next);
        }}
      />
    );
  }

  const bag: Bag = {
    me,
    home,
    offline,
    go,
    replace,
    back,
    say,
    reloadHome,
    reloadMe: async () => {
      await reloadMe();
    },
    openHref: (href) => go(viewFromHref(href)),
  };

  const full = view.name === "camera";
  const wide = view.name === "home";

  const rail = (next: View, label: string, Icon: typeof House, on: boolean) => (
    <button
      key={label}
      type="button"
      onClick={() => replace(next)}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
        on ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-accent-wash hover:text-fg"
      }`}
    >
      <Icon className="size-5" aria-hidden="true" />
      {label}
    </button>
  );

  return (
    <div
      className={`mx-auto flex min-h-dvh w-full bg-bg text-fg ${me.theme === "light" ? "theme-light" : ""} ${
        wide ? "max-w-md lg:max-w-6xl" : "max-w-md lg:max-w-4xl"
      }`}
    >
      <aside className="hidden w-56 shrink-0 flex-col gap-1 border-r border-line px-4 py-6 lg:flex" aria-label="Primary">
        <div className="px-2">
          <Wordmark />
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          {rail({ name: "home" }, "Home", House, view.name === "home")}
          {rail({ name: "memories" }, "Memories", CalendarDays, view.name === "memories")}
          {rail({ name: "moments" }, "Moments", Layers, view.name === "moments")}
          {rail({ name: "chat" }, "Messages", MessageCircle, view.name === "chat")}
          {rail({ name: "widgets" }, "Widgets", Sparkles, view.name === "widgets")}
          {rail({ name: "settings" }, "Profile", CircleUser, view.name === "settings")}
        </nav>
        <button
          type="button"
          onClick={() => go({ name: "camera", mode: "share" })}
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-cream-fg transition-colors hover:bg-heading"
        >
          <Camera className="size-4" aria-hidden="true" /> New moment
        </button>
        <p className="mt-auto px-2 text-xs leading-relaxed text-muted">Two people, one private world.</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {toast ? (
          <p
            className="fixed top-4 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-full bg-cream px-4 py-3 text-center text-sm font-medium text-cream-fg shadow-lg"
            role="status"
          >
            {toast}
          </p>
        ) : null}
        {showsHomeHeader(view) ? (
          <header className="px-5 pt-4 lg:hidden">
            <div className="flex items-center justify-between">
              <Wordmark />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="relative grid size-11 place-items-center"
                  aria-label="Notifications"
                  onClick={() => go({ name: "notes" })}
                >
                  <Bell className="size-6" />
                  {me.unreadNotes > 0 ? <i className="absolute top-2 right-2 size-2 rounded-full bg-sun" /> : null}
                </button>
                <button
                  type="button"
                  className="grid size-11 place-items-center"
                  aria-label="Share a moment"
                  onClick={() => go({ name: "share" })}
                >
                  <Plus className="size-6" />
                </button>
              </div>
            </div>
            {view.name === "moments" ? (
              <div className="mt-4 flex gap-6" role="tablist">
                <Tab on={false} onClick={() => replace({ name: "home" })}>
                  Home
                </Tab>
                <Tab on onClick={() => replace({ name: "moments" })}>
                  Moments
                </Tab>
              </div>
            ) : null}
          </header>
        ) : null}
        {!full && !showsHomeHeader(view) ? <Header title={titleFor(view)} onBack={back} /> : null}
        {offline ? (
          <p className="px-5 pb-2 text-sm text-muted" role="status">
            Offline. Showing the last photos that already loaded.
          </p>
        ) : null}
        <div className={`min-h-0 flex-1 overflow-y-auto px-5 pb-4 lg:px-8 lg:pb-8 ${wide ? "" : "lg:mx-auto lg:w-full lg:max-w-2xl"}`}>
          {view.name === "home" ? <DashboardScreen bag={bag} /> : null}
          {view.name === "moments" ? <MomentsScreen bag={bag} /> : null}
          {view.name === "moment" ? <MomentScreen bag={bag} id={view.id} /> : null}
          {view.name === "friend" ? <AlbumScreen bag={bag} userId={view.userId} /> : null}
          {view.name === "camera" ? <CameraScreen bag={bag} view={view} /> : null}
          {view.name === "memories" ? <MemoriesScreen bag={bag} /> : null}
          {view.name === "chat" ? <ChatScreen bag={bag} /> : null}
          {view.name === "thread" ? <ThreadScreen bag={bag} friendId={view.friendId} /> : null}
          {view.name === "settings" ||
          view.name === "edit" ||
          view.name === "blocked" ||
          view.name === "policy" ||
          view.name === "help" ||
          view.name === "feedback" ||
          view.name === "gold" ||
          view.name === "notes" ? (
            <SettingsScreen bag={bag} view={view} />
          ) : null}
          {view.name === "friends" ? <FriendsScreen bag={bag} /> : null}
          {view.name === "share" ? <ShareScreen bag={bag} /> : null}
          {view.name === "ask" ? <AskScreen bag={bag} id={view.id} /> : null}
          {view.name === "ping" ? <PingScreen bag={bag} id={view.id} /> : null}
          {view.name === "poll" ? <PollScreen bag={bag} id={view.id} /> : null}
          {view.name === "together" ? <TogetherScreen bag={bag} id={view.id} /> : null}
          {view.name === "doodle" ? <DoodleScreen bag={bag} /> : null}
          {view.name === "widgets" ? <WidgetScreen bag={bag} /> : null}
        </div>
        {showsNav(view) ? (
          <nav
            className="relative border-t border-line bg-nav px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
            aria-label="Primary"
          >
            <div className="grid grid-cols-5 items-end">
              <NavButton label="Home" on={view.name === "home"} onClick={() => replace({ name: "home" })}>
                <House className="size-6" />
              </NavButton>
              <NavButton label="Moments" on={view.name === "moments"} onClick={() => replace({ name: "moments" })}>
                <Layers className="size-6" />
              </NavButton>
              <button
                type="button"
                className="-mt-7 grid place-items-center"
                aria-label="Camera"
                onClick={() => go({ name: "camera", mode: "share" })}
              >
                <span className="grid size-16 place-items-center rounded-full bg-accent text-cream-fg shadow-lg">
                  <Camera className="size-7" />
                </span>
              </button>
              <NavButton label="Messages" on={view.name === "chat"} onClick={() => replace({ name: "chat" })}>
                <span className="relative">
                  <MessageCircle className="size-6" />
                  {me.unreadMessages > 0 ? <i className="absolute -top-1 -right-1 size-2 rounded-full bg-sun" /> : null}
                </span>
              </NavButton>
              <NavButton label="Profile" on={view.name === "settings"} onClick={() => replace({ name: "settings" })}>
                <CircleUser className="size-6" />
              </NavButton>
            </div>
          </nav>
        ) : null}
      </div>
    </div>
  );
}

function Tab({ children, on, onClick }: { children: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={onClick}
      className={`border-b-2 pb-2 text-lg font-bold ${on ? "border-sun text-fg" : "border-transparent text-muted"}`}
    >
      {children}
    </button>
  );
}

function NavButton({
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
      onClick={onClick}
      aria-label={label}
      aria-current={on ? "page" : undefined}
      className={`grid h-12 place-items-center ${on ? "text-fg" : "text-muted"}`}
    >
      {children}
    </button>
  );
}
