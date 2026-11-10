/** Pure sharing rules. SQL in the server mirrors these checks. */

export type MomentAccessInput = {
  viewerId: string;
  authorId: string;
  recipientIds: string[];
  deleted: boolean;
  areFriends: boolean;
  blocked: boolean;
};

/** A friend can see a moment only when they were a recipient and still are friends. */
export function canSeeSharedMoment(input: MomentAccessInput): boolean {
  if (!input.viewerId || input.deleted || input.blocked) return false;
  if (input.viewerId === input.authorId) return true;
  if (!input.areFriends) return false;
  return input.recipientIds.includes(input.viewerId);
}

export type WidgetAccessInput = MomentAccessInput & {
  favorite: boolean;
  mode: "any" | "friend" | "favorites";
  selectedFriendId: string | null;
};

/** Widgets never show the viewer's own photos, and they drop revoked access. */
export function widgetMomentAllowed(input: WidgetAccessInput): boolean {
  if (input.viewerId === input.authorId) return false;
  if (!canSeeSharedMoment(input)) return false;
  if (input.mode === "friend") return input.selectedFriendId === input.authorId;
  if (input.mode === "favorites") return input.favorite;
  return true;
}

/**
 * Together photos stay hidden from the other person until both have submitted.
 * Each person can always see the photo they took.
 */
export function togetherImageVisible(input: {
  viewerId: string;
  ownerId: string;
  status: string;
}): boolean {
  if (input.viewerId === input.ownerId) return true;
  return input.status === "complete";
}

/** Losing a friendship, a block, a deletion, or sign-out must blank a widget. */
export function widgetShouldClear(input: {
  signedOut: boolean;
  allowed: boolean;
}): boolean {
  return input.signedOut || !input.allowed;
}
