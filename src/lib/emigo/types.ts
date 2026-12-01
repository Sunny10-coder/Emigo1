export type ThemeName = "ember" | "light";

export type Me = {
  userId: string;
  displayName: string;
  username: string;
  bio: string;
  avatarData: string | null;
  inviteCode: string;
  discoverable: boolean;
  requestsMode: "everyone" | "code_only";
  needsSetup: boolean;
  notifications: boolean;
  theme: ThemeName;
  unreadNotes: number;
  unreadMessages: number;
  pendingRequests: number;
  friendCount: number;
  incoming: PersonRequest[];
};

export type PersonRequest = {
  id: number;
  userId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
};

export type Friend = PersonRequest & {
  favorite: boolean;
  since: string;
};

export type FeedItem = {
  id: number;
  authorId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  thumbData: string;
  caption: string;
  kind: string;
  createdAt: string;
  seen: boolean;
};

export type MomentDetail = FeedItem & {
  imageData: string;
  mine: boolean;
  reactions: { reaction: string; count: number; mine: boolean }[];
};

export type FriendCard = {
  userId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  favorite: boolean;
  momentId: number | null;
  thumbData: string | null;
  createdAt: string | null;
  kind: string | null;
  seen: boolean;
};

export type MemoryItem = {
  id: number;
  thumbData: string;
  imageData?: string;
  caption: string;
  createdAt: string;
  privateOnly: true;
};

export type Note = {
  id: number;
  kind: string;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
};

export type Banner = {
  id: number;
  title: string;
  body: string;
  href: string;
};

export type PartnerCard = {
  userId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  nickname: string;
  nicknameForMe: string;
  mood: string | null;
  moodNote: string;
};

/** The one person this account is paired with, or a request waiting on one. */
export type PairLink = {
  id: number;
  direction: "active" | "incoming" | "outgoing";
  since: string | null;
  daysTogether: number;
  relationshipName: string;
  partner: PartnerCard;
  createdAt: string;
};

export type PairState = {
  link: PairLink | null;
  invite: { code: string; expiresAt: string; link: string } | null;
  policy: string;
};

export type HomeData = {
  friendCount: number;
  incoming: PersonRequest[];
  feed: FeedItem[];
  notifications: Note[];
  asks: Banner[];
  togethers: Banner[];
  polls: Banner[];
  pings: Banner[];
  pair: PairState;
};

export type Thread = {
  friendId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  favorite: boolean;
  lastBody: string;
  lastAt: string | null;
  unread: number;
};

export type ChatMessage = {
  id: number;
  senderId: string;
  body: string;
  imageData: string | null;
  replyTo: number | null;
  replyBody: string | null;
  createdAt: string;
  readAt: string | null;
  mine: boolean;
};

export type WidgetMoment = {
  id: number;
  imageData: string;
  caption: string;
  authorId: string;
  authorName: string;
  createdAt: string;
};

export type WidgetSlot = {
  id: number;
  label: string;
  mode: "any" | "friend" | "favorites";
  friendId: string | null;
  favoritesOnly: boolean;
  fit: "fill" | "fit";
  showName: boolean;
  showTime: boolean;
  size: "small" | "medium" | "large";
  moment: WidgetMoment | null;
  ping: string | null;
};

export type AskItem = {
  id: number;
  prompt: string;
  status: string;
  direction: "in" | "out";
  personName: string;
  personId: string;
  createdAt: string;
};

export type PollItem = {
  id: number;
  prompt: string;
  optionA: string;
  optionB: string;
  imageA: string | null;
  imageB: string | null;
  authorName: string;
  recipientName: string;
  mineIsAuthor: boolean;
  myChoice: "a" | "b" | null;
  theirChoice: "a" | "b" | null;
  status: string;
};

export type TogetherItem = {
  id: number;
  prompt: string;
  status: string;
  partnerName: string;
  partnerId: string;
  iAmInitiator: boolean;
  mineImage: string | null;
  theirImage: string | null;
  mineIn: boolean;
  theirIn: boolean;
};

export type PingItem = {
  id: number;
  message: string;
  fromName: string;
  fromId: string;
  seen: boolean;
  createdAt: string;
};

export type Interactions = {
  asks: AskItem[];
  polls: PollItem[];
  togethers: TogetherItem[];
  pings: PingItem[];
};

export type SearchHit = {
  userId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  relation: "none" | "out" | "in" | "friends" | "blocked";
  requestId: number | null;
};

export type Album = {
  friend: Friend;
  items: FeedItem[];
};

export type ThreadData = {
  friend: Friend;
  messages: ChatMessage[];
  typing: boolean;
};

export type ExportPack = {
  profile: {
    displayName: string;
    username: string;
    bio: string;
  };
  friends: { displayName: string; username: string }[];
  momentsShared: number;
  memoriesSaved: number;
  messagesSent: number;
  note: string;
};

/* ── Together dashboard (Emigo 3.0) ─────────────────────────────────────────
 * Shared between the web server functions, the REST API and the Android app's
 * JSON contract. Everything here is scoped to one active pairing.
 */

export type MoodId = "radiant" | "good" | "steady" | "tired" | "low";

export type TogetherCheckInView = {
  mood: MoodId;
  note: string;
  day: string;
  at: string | null;
};

export type TogetherTask = {
  id: number;
  title: string;
  done: boolean;
  doneAt: string | null;
  mine: boolean;
};

export type TogetherMemory = {
  id: number;
  caption: string;
  thumb: string | null;
  createdAt: string;
};

export type TogetherQuestion = {
  day: string;
  prompt: string;
  mine: string | null;
  theirs: string | null;
};

export type TogetherDate = {
  at: string;
  title: string;
  days: number;
};

export type TogetherState = {
  partner: {
    userId: string;
    displayName: string;
    username: string;
    avatarData: string | null;
    mood: MoodId | null;
    moodNote: string;
    lastCheckInAt: string | null;
  };
  startedOn: string | null;
  daysTogether: number | null;
  checkIn: {
    mine: TogetherCheckInView | null;
    theirs: TogetherCheckInView | null;
    streak: number;
    checkedInToday: boolean;
  };
  nextMeeting: TogetherDate | null;
  occasion: TogetherDate | null;
  tasks: TogetherTask[];
  question: TogetherQuestion;
  memories: TogetherMemory[];
  unreadMessages: number;
};
