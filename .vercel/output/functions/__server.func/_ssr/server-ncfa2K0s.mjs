import { i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { r as getSql } from "./db-B44W61EG.mjs";
import { i as validUsername, n as randomInvite, r as slugUsername, t as authMiddleware } from "./names-TQ0kKZXi.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/server-ncfa2K0s.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
/** A friend can see a moment only when they were a recipient and still are friends. */
function canSeeSharedMoment(input) {
	if (!input.viewerId || input.deleted || input.blocked) return false;
	if (input.viewerId === input.authorId) return true;
	if (!input.areFriends) return false;
	return input.recipientIds.includes(input.viewerId);
}
/**
* Together photos stay hidden from the other person until both have submitted.
* Each person can always see the photo they took.
*/
function togetherImageVisible(input) {
	if (input.viewerId === input.ownerId) return true;
	return input.status === "complete";
}
function iso(value) {
	if (value instanceof Date) return value.toISOString();
	const date = new Date(String(value));
	return Number.isFinite(date.getTime()) ? date.toISOString() : (/* @__PURE__ */ new Date()).toISOString();
}
function num(value) {
	const n = typeof value === "number" ? value : Number(value);
	return Number.isFinite(n) ? n : 0;
}
function text(value, max) {
	if (typeof value !== "string") return "";
	return value.replace(/\s+/g, " ").trim().slice(0, max);
}
function assertJpeg(data, max = 18e5) {
	if (!data.startsWith("data:image/jpeg;base64,")) throw new Error("Use a JPEG photo.");
	if (data.length > max) throw new Error("That photo is too large.");
}
async function relation(sql, me, other) {
	const rows = await sql`
    select
      exists(
        select 1 from friendships
        where user_id = ${me} and friend_id = ${other}
      ) as friends,
      exists(
        select 1 from blocks
        where (user_id = ${me} and blocked_id = ${other})
           or (user_id = ${other} and blocked_id = ${me})
      ) as blocked
  `;
	return {
		friends: Boolean(rows[0]?.friends),
		blocked: Boolean(rows[0]?.blocked)
	};
}
async function displayName(sql, userId) {
	return (await sql`
    select display_name from profiles where user_id = ${userId}
  `)[0]?.display_name ?? "Someone";
}
async function notify(sql, userId, kind, title, body, href) {
	const prefs = await sql`
    select notifications from user_settings where user_id = ${userId}
  `;
	if (prefs[0] && prefs[0].notifications === false) return;
	await sql`
    insert into notifications (user_id, kind, title, body, href)
    values (${userId}, ${kind}, ${title}, ${body}, ${href})
  `;
}
async function ensureProfile(sql, userId) {
	const read = async () => {
		return (await sql`
      select p.user_id, p.display_name, p.username, p.bio, p.avatar_data,
             p.invite_code, p.discoverable, p.requests_mode, p.needs_setup,
             s.notifications, s.theme
      from profiles p
      left join user_settings s on s.user_id = p.user_id
      where p.user_id = ${userId}
    `)[0] ?? null;
	};
	let row = await read();
	if (!row) {
		const account = (await sql`
      select name, email from "user" where id = ${userId}
    `)[0];
		const baseName = text(account?.name || "Friend", 40) || "Friend";
		let stem = slugUsername(account?.name || account?.email?.split("@")[0] || "friend");
		if (!validUsername(stem)) stem = `friend${stem}`.slice(0, 20);
		if (!validUsername(stem)) stem = "friend";
		for (let attempt = 0; attempt < 8; attempt += 1) {
			const username = attempt === 0 ? stem : `${stem.slice(0, 16)}${attempt + 2}`.slice(0, 20);
			try {
				await sql`
          insert into profiles (user_id, display_name, username, invite_code)
          values (${userId}, ${baseName}, ${username}, ${randomInvite()})
        `;
				break;
			} catch (error) {
				const message = error instanceof Error ? error.message : "";
				if (!/unique|duplicate/i.test(message)) throw error;
			}
		}
		row = await read();
	}
	if (!row) throw new Error("Could not create your profile.");
	await sql`
    insert into user_settings (user_id) values (${userId})
    on conflict (user_id) do nothing
  `;
	if (row.notifications == null || row.theme == null) {
		const refreshed = await read();
		if (refreshed) return refreshed;
	}
	return row;
}
function toMe(row, counts, incoming) {
	return {
		userId: row.user_id,
		displayName: row.display_name,
		username: row.username,
		bio: row.bio,
		avatarData: row.avatar_data,
		inviteCode: row.invite_code,
		discoverable: row.discoverable,
		requestsMode: row.requests_mode === "code_only" ? "code_only" : "everyone",
		needsSetup: row.needs_setup,
		notifications: row.notifications !== false,
		theme: row.theme === "light" ? "light" : "ember",
		unreadNotes: counts.notes,
		unreadMessages: counts.msgs,
		pendingRequests: counts.reqs,
		friendCount: counts.friends,
		incoming
	};
}
async function loadMe(sql, userId) {
	const row = await ensureProfile(sql, userId);
	const counts = await sql`
    select
      (select count(*) from notifications where user_id = ${userId} and read = false) as notes,
      (select count(*) from messages where recipient_id = ${userId} and read_at is null) as msgs,
      (select count(*) from friend_requests where to_user_id = ${userId} and status = 'pending') as reqs,
      (select count(*) from friendships where user_id = ${userId}) as friends
  `;
	const incomingRows = await sql`
    select r.id, p.user_id, p.display_name, p.username, p.avatar_data
    from friend_requests r
    join profiles p on p.user_id = r.from_user_id
    where r.to_user_id = ${userId} and r.status = 'pending'
    order by r.id desc
  `;
	const c = counts[0];
	return toMe(row, {
		notes: num(c?.notes),
		msgs: num(c?.msgs),
		reqs: num(c?.reqs),
		friends: num(c?.friends)
	}, incomingRows.map((item) => ({
		id: num(item.id),
		userId: item.user_id,
		displayName: item.display_name,
		username: item.username,
		avatarData: item.avatar_data
	})));
}
async function assertFriends(sql, me, other) {
	if (!other || other === me) throw new Error("Pick a friend.");
	const rel = await relation(sql, me, other);
	if (rel.blocked) throw new Error("That person isn't available.");
	if (!rel.friends) throw new Error("You can only do this with a friend.");
}
var getMe_createServerFn_handler = createServerRpc({
	id: "6e26d14376ceecfd0563f10c82fdbf988471cb2cac755acc898ac0353a4c5d22",
	name: "getMe",
	filename: "src/lib/emigo/server.ts"
}, (opts) => getMe.__executeServer(opts));
var getMe = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(getMe_createServerFn_handler, async ({ context }) => {
	return loadMe(await getSql(), context.userId);
});
var saveProfile_createServerFn_handler = createServerRpc({
	id: "a274909d8836c3eaf70d3382782390028b8ec61f1ec1381dc1928c4502ffe77e",
	name: "saveProfile",
	filename: "src/lib/emigo/server.ts"
}, (opts) => saveProfile.__executeServer(opts));
var saveProfile = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const displayName = text(input?.displayName, 40);
	const username = slugUsername(text(input?.username, 20));
	const bio = text(input?.bio, 160);
	if (displayName.length < 1) throw new Error("Add a name.");
	if (!validUsername(username)) throw new Error("Usernames are 3–20 letters, numbers, or underscores.");
	const avatarData = input?.avatarData ?? null;
	if (avatarData) assertJpeg(avatarData, 4e5);
	return {
		displayName,
		username,
		bio,
		avatarData,
		finishSetup: Boolean(input?.finishSetup)
	};
}).handler(saveProfile_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	await ensureProfile(sql, me);
	if ((await sql`
      select user_id from profiles
      where lower(username) = ${data.username} and user_id <> ${me}
    `)[0]) throw new Error("That username is taken.");
	await sql`
      update profiles
      set display_name = ${data.displayName},
          username = ${data.username},
          bio = ${data.bio},
          avatar_data = ${data.avatarData},
          needs_setup = case when ${data.finishSetup} then false else needs_setup end
      where user_id = ${me}
    `;
	return loadMe(sql, me);
});
var skipSetup_createServerFn_handler = createServerRpc({
	id: "15a10635afe5f1fc58b00043861348484d7a7a8ff8e2a250f16eb18d01440236",
	name: "skipSetup",
	filename: "src/lib/emigo/server.ts"
}, (opts) => skipSetup.__executeServer(opts));
var skipSetup = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(skipSetup_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	await ensureProfile(sql, context.userId);
	await sql`update profiles set needs_setup = false where user_id = ${context.userId}`;
	return loadMe(sql, context.userId);
});
var saveSettings_createServerFn_handler = createServerRpc({
	id: "e11a340d7aca58ed1fe97f5b08a4e5d194558b52dde72667b763b2e4968c4f3d",
	name: "saveSettings",
	filename: "src/lib/emigo/server.ts"
}, (opts) => saveSettings.__executeServer(opts));
var saveSettings = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	notifications: typeof input?.notifications === "boolean" ? input.notifications : void 0,
	theme: input?.theme === "light" || input?.theme === "ember" ? input.theme : void 0,
	discoverable: typeof input?.discoverable === "boolean" ? input.discoverable : void 0,
	requestsMode: input?.requestsMode === "code_only" || input?.requestsMode === "everyone" ? input.requestsMode : void 0
})).handler(saveSettings_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	await ensureProfile(sql, me);
	if (data.notifications !== void 0 || data.theme) await sql`
        update user_settings
        set notifications = coalesce(${data.notifications ?? null}, notifications),
            theme = coalesce(${data.theme ?? null}, theme)
        where user_id = ${me}
      `;
	if (data.discoverable !== void 0 || data.requestsMode) await sql`
        update profiles
        set discoverable = coalesce(${data.discoverable ?? null}, discoverable),
            requests_mode = coalesce(${data.requestsMode ?? null}, requests_mode)
        where user_id = ${me}
      `;
	return loadMe(sql, me);
});
var searchPeople_createServerFn_handler = createServerRpc({
	id: "2fee007933aa79e4b9e4e7748d5dd2184d14e4020ce7bf05e96c685590139a48",
	name: "searchPeople",
	filename: "src/lib/emigo/server.ts"
}, (opts) => searchPeople.__executeServer(opts));
var searchPeople = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((query) => text(query, 40).replace(/^@/, "")).handler(searchPeople_createServerFn_handler, async ({ context, data: query }) => {
	const sql = await getSql();
	const me = context.userId;
	await ensureProfile(sql, me);
	if (query.length < 2) return [];
	const like = `%${query.toLowerCase()}%`;
	const rows = await sql`
      select user_id, display_name, username, avatar_data, discoverable, invite_code
      from profiles
      where user_id <> ${me}
        and (
          lower(username) = ${query.toLowerCase()}
          or invite_code = ${query.toUpperCase()}
          or (discoverable and lower(username) like ${like})
          or (discoverable and lower(display_name) like ${like})
        )
      order by lower(username) = ${query.toLowerCase()} desc, display_name
      limit 20
    `;
	const hits = [];
	for (const row of rows) {
		const exact = row.username.toLowerCase() === query.toLowerCase() || row.invite_code === query.toUpperCase();
		if (!row.discoverable && !exact) continue;
		const rel = await relation(sql, me, row.user_id);
		const pending = (await sql`
        select id, from_user_id, status from friend_requests
        where status = 'pending'
          and (
            (from_user_id = ${me} and to_user_id = ${row.user_id})
            or (from_user_id = ${row.user_id} and to_user_id = ${me})
          )
        limit 1
      `)[0];
		let relationName = "none";
		if (rel.blocked) relationName = "blocked";
		else if (rel.friends) relationName = "friends";
		else if (pending?.from_user_id === me) relationName = "out";
		else if (pending) relationName = "in";
		hits.push({
			userId: row.user_id,
			displayName: row.display_name,
			username: row.username,
			avatarData: row.avatar_data,
			relation: relationName,
			requestId: pending ? num(pending.id) : null
		});
	}
	return hits;
});
async function connect(sql, a, b) {
	await sql`
    insert into friendships (user_id, friend_id) values (${a}, ${b})
    on conflict do nothing
  `;
	await sql`
    insert into friendships (user_id, friend_id) values (${b}, ${a})
    on conflict do nothing
  `;
	await sql`
    update friend_requests set status = 'accepted'
    where status = 'pending'
      and (
        (from_user_id = ${a} and to_user_id = ${b})
        or (from_user_id = ${b} and to_user_id = ${a})
      )
  `;
}
var sendRequest_createServerFn_handler = createServerRpc({
	id: "5accaa8d2d16c2b1f470cc7626a6fd58d7696e4e0de22785c093269ca6c3c774",
	name: "sendRequest",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendRequest.__executeServer(opts));
var sendRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	code: text(input?.code, 12).toUpperCase()
})).handler(sendRequest_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	await ensureProfile(sql, me);
	const target = (data.userId ? await sql`
          select user_id, requests_mode, invite_code from profiles where user_id = ${data.userId}
        ` : await sql`
          select user_id, requests_mode, invite_code from profiles where invite_code = ${data.code}
        `)[0];
	if (!target || target.user_id === me) throw new Error("No one matches that.");
	const rel = await relation(sql, me, target.user_id);
	if (rel.blocked) throw new Error("That person isn't available.");
	if (rel.friends) return loadMe(sql, me);
	if (target.requests_mode === "code_only" && data.code !== target.invite_code) throw new Error("They only accept requests with their invite code.");
	if ((await sql`
      select id from friend_requests
      where from_user_id = ${target.user_id} and to_user_id = ${me} and status = 'pending'
    `)[0]) {
		await connect(sql, me, target.user_id);
		await notify(sql, target.user_id, "friend", "You're friends", `${await displayName(sql, me)} accepted your request.`, "friends");
		return loadMe(sql, me);
	}
	if (!(await sql`
      select id from friend_requests
      where from_user_id = ${me} and to_user_id = ${target.user_id} and status = 'pending'
    `)[0]) {
		await sql`
        insert into friend_requests (from_user_id, to_user_id, status)
        values (${me}, ${target.user_id}, 'pending')
        on conflict (from_user_id, to_user_id)
        do update set status = 'pending', created_at = now()
      `;
		await notify(sql, target.user_id, "friend", "Friend request", `${await displayName(sql, me)} wants to share moments.`, "friends");
	}
	return loadMe(sql, me);
});
var respondRequest_createServerFn_handler = createServerRpc({
	id: "3af723334bb284f5afe657ea1cd4c7b477aa05b07450c23657cdf0d8ba1126f8",
	name: "respondRequest",
	filename: "src/lib/emigo/server.ts"
}, (opts) => respondRequest.__executeServer(opts));
var respondRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	id: num(input?.id),
	accept: Boolean(input?.accept)
})).handler(respondRequest_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	const from = (await sql`
      select from_user_id from friend_requests
      where id = ${data.id} and to_user_id = ${me} and status = 'pending'
    `)[0]?.from_user_id;
	if (!from) throw new Error("That request is gone.");
	if ((await relation(sql, me, from)).blocked || !data.accept) {
		await sql`
        update friend_requests set status = 'rejected'
        where id = ${data.id} and to_user_id = ${me}
      `;
		return loadMe(sql, me);
	}
	await connect(sql, me, from);
	await notify(sql, from, "friend", "Request accepted", `${await displayName(sql, me)} accepted. You can share photos now.`, "friends");
	return loadMe(sql, me);
});
var cancelRequest_createServerFn_handler = createServerRpc({
	id: "afabb96d5e0c72b961a8cc8252f3334a1229ca745b30343baad6d0878dfc48ec",
	name: "cancelRequest",
	filename: "src/lib/emigo/server.ts"
}, (opts) => cancelRequest.__executeServer(opts));
var cancelRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(cancelRequest_createServerFn_handler, async ({ context, data: id }) => {
	const sql = await getSql();
	await sql`
      delete from friend_requests
      where id = ${id} and from_user_id = ${context.userId} and status = 'pending'
    `;
	return loadMe(sql, context.userId);
});
var unfriend_createServerFn_handler = createServerRpc({
	id: "76d2be68843fba37f3215aad13e18a776abd52e5d9a3f09d32e33f41da0aa98d",
	name: "unfriend",
	filename: "src/lib/emigo/server.ts"
}, (opts) => unfriend.__executeServer(opts));
var unfriend = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(unfriend_createServerFn_handler, async ({ context, data: other }) => {
	const sql = await getSql();
	const me = context.userId;
	await sql`delete from friendships where user_id = ${me} and friend_id = ${other}`;
	await sql`delete from friendships where user_id = ${other} and friend_id = ${me}`;
	return loadMe(sql, me);
});
var blockPerson_createServerFn_handler = createServerRpc({
	id: "8237636e49fe4d17157c737f22ff613abd9db4aaa17ff0dd162f64dd9a246131",
	name: "blockPerson",
	filename: "src/lib/emigo/server.ts"
}, (opts) => blockPerson.__executeServer(opts));
var blockPerson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(blockPerson_createServerFn_handler, async ({ context, data: other }) => {
	const sql = await getSql();
	const me = context.userId;
	if (!other || other === me) throw new Error("Pick someone else.");
	await sql`
      insert into blocks (user_id, blocked_id) values (${me}, ${other})
      on conflict do nothing
    `;
	await sql`delete from friendships where user_id = ${me} and friend_id = ${other}`;
	await sql`delete from friendships where user_id = ${other} and friend_id = ${me}`;
	await sql`
      delete from friend_requests
      where (from_user_id = ${me} and to_user_id = ${other})
         or (from_user_id = ${other} and to_user_id = ${me})
    `;
	return loadMe(sql, me);
});
var unblockPerson_createServerFn_handler = createServerRpc({
	id: "ee9010c6a65d4cb036745a7fabe9f3c6d2fb4659e94ac3e43591ad7a8198c82d",
	name: "unblockPerson",
	filename: "src/lib/emigo/server.ts"
}, (opts) => unblockPerson.__executeServer(opts));
var unblockPerson = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(unblockPerson_createServerFn_handler, async ({ context, data: other }) => {
	const sql = await getSql();
	await sql`
      delete from blocks where user_id = ${context.userId} and blocked_id = ${other}
    `;
	return loadMe(sql, context.userId);
});
var listBlocked_createServerFn_handler = createServerRpc({
	id: "2f8fb1583fb936db41ff70c164d5a45127e1f2f5210a657839fa59e2640666e6",
	name: "listBlocked",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listBlocked.__executeServer(opts));
var listBlocked = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listBlocked_createServerFn_handler, async ({ context }) => {
	return (await (await getSql())`
      select p.user_id, p.display_name, p.username, p.avatar_data
      from blocks b
      join profiles p on p.user_id = b.blocked_id
      where b.user_id = ${context.userId}
      order by p.display_name
    `).map((row) => ({
		id: 0,
		userId: row.user_id,
		displayName: row.display_name,
		username: row.username,
		avatarData: row.avatar_data
	}));
});
var listFriends_createServerFn_handler = createServerRpc({
	id: "cd9730dc074f1eaf2de6c09ab5adc90a996005987827c973d3dcd6c1e2c80161",
	name: "listFriends",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listFriends.__executeServer(opts));
var listFriends = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listFriends_createServerFn_handler, async ({ context }) => {
	return (await (await getSql())`
      select p.user_id, p.display_name, p.username, p.avatar_data, f.favorite, f.created_at
      from friendships f
      join profiles p on p.user_id = f.friend_id
      where f.user_id = ${context.userId}
        and not exists (
          select 1 from blocks b
          where (b.user_id = ${context.userId} and b.blocked_id = f.friend_id)
             or (b.user_id = f.friend_id and b.blocked_id = ${context.userId})
        )
      order by p.display_name
    `).map((row) => ({
		id: 0,
		userId: row.user_id,
		displayName: row.display_name,
		username: row.username,
		avatarData: row.avatar_data,
		favorite: Boolean(row.favorite),
		since: iso(row.created_at)
	}));
});
var setFavorite_createServerFn_handler = createServerRpc({
	id: "15fc3c72d067e3b1d34a3ab8fb0d4e70b1ba3a0b81ae496ad254b5cc9d033142",
	name: "setFavorite",
	filename: "src/lib/emigo/server.ts"
}, (opts) => setFavorite.__executeServer(opts));
var setFavorite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	favorite: Boolean(input?.favorite)
})).handler(setFavorite_createServerFn_handler, async ({ context, data }) => {
	await (await getSql())`
      update friendships set favorite = ${data.favorite}
      where user_id = ${context.userId} and friend_id = ${data.userId}
    `;
	return { ok: true };
});
function mapFeed(row) {
	return {
		id: num(row.id),
		authorId: row.author_id,
		displayName: row.display_name,
		username: row.username,
		avatarData: row.avatar_data,
		thumbData: row.thumb_data,
		caption: row.caption,
		kind: row.kind,
		createdAt: iso(row.created_at),
		seen: Boolean(row.seen)
	};
}
var loadHome_createServerFn_handler = createServerRpc({
	id: "2f8b9d48531da21b74674805379d1b9af7d4f83855bc9bff29cda5204239af21",
	name: "loadHome",
	filename: "src/lib/emigo/server.ts"
}, (opts) => loadHome.__executeServer(opts));
var loadHome = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(loadHome_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	await ensureProfile(sql, me);
	const meRow = await loadMe(sql, me);
	const feedRows = await sql`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.thumb_data, m.caption, m.kind, m.created_at,
             exists(
               select 1 from moment_reads r
               where r.moment_id = m.id and r.user_id = ${me}
             ) as seen
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      join friendships f on f.user_id = ${me} and f.friend_id = m.author_id
      join profiles p on p.user_id = m.author_id
      where m.deleted_at is null
        and not exists (
          select 1 from blocks b
          where (b.user_id = ${me} and b.blocked_id = m.author_id)
             or (b.user_id = m.author_id and b.blocked_id = ${me})
        )
      order by m.created_at desc
      limit 40
    `;
	const noteRows = await sql`
      select id, kind, title, body, href, read, created_at
      from notifications
      where user_id = ${me}
      order by id desc
      limit 30
    `;
	const asks = await sql`
      select a.id, a.prompt, p.display_name
      from photo_requests a
      join profiles p on p.user_id = a.from_user_id
      join friendships f on f.user_id = ${me} and f.friend_id = a.from_user_id
      where a.to_user_id = ${me} and a.status = 'pending' and a.expires_at > now()
      order by a.id desc
      limit 6
    `;
	const togethers = await sql`
      select t.id, t.prompt, p.display_name
      from together_moments t
      join profiles p on p.user_id = case when t.initiator_id = ${me} then t.partner_id else t.initiator_id end
      where t.status = 'pending' and t.expires_at > now()
        and (
          (t.initiator_id = ${me} and t.image_a is null)
          or (t.partner_id = ${me} and t.image_b is null)
        )
      order by t.id desc
      limit 6
    `;
	const polls = await sql`
      select o.id, o.prompt, p.display_name
      from polls o
      join profiles p on p.user_id = case when o.author_id = ${me} then o.recipient_id else o.author_id end
      where o.expires_at > now()
        and (o.author_id = ${me} or o.recipient_id = ${me})
        and not exists (
          select 1 from poll_responses r where r.poll_id = o.id and r.user_id = ${me}
        )
      order by o.id desc
      limit 6
    `;
	const pings = await sql`
      select g.id, g.message, p.display_name
      from pings g
      join profiles p on p.user_id = g.from_user_id
      where g.to_user_id = ${me} and g.seen = false
      order by g.id desc
      limit 6
    `;
	const banner = (id, title, body, href) => ({
		id,
		title,
		body,
		href
	});
	return {
		friendCount: meRow.friendCount,
		incoming: meRow.incoming,
		feed: feedRows.map(mapFeed),
		notifications: noteRows.map((row) => ({
			id: num(row.id),
			kind: row.kind,
			title: row.title,
			body: row.body,
			href: row.href,
			read: Boolean(row.read),
			createdAt: iso(row.created_at)
		})),
		asks: asks.map((row) => banner(num(row.id), row.display_name, row.prompt, `ask:${num(row.id)}`)),
		togethers: togethers.map((row) => banner(num(row.id), "Together moment", row.prompt || `With ${row.display_name}`, `together:${num(row.id)}`)),
		polls: polls.map((row) => banner(num(row.id), row.display_name, row.prompt, `poll:${num(row.id)}`)),
		pings: pings.map((row) => banner(num(row.id), row.display_name, row.message, `ping:${num(row.id)}`))
	};
});
var listSent_createServerFn_handler = createServerRpc({
	id: "89faf4b9b707fe70f1767082dbba726d24bdeed320f64570aef5c32063ce5e5f",
	name: "listSent",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listSent.__executeServer(opts));
var listSent = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listSent_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	const profile = await ensureProfile(sql, me);
	return (await sql`
      select id, thumb_data, caption, kind, created_at
      from moments
      where author_id = ${me} and deleted_at is null
      order by created_at desc
      limit 24
    `).map((row) => ({
		id: num(row.id),
		authorId: me,
		displayName: profile.display_name,
		username: profile.username,
		avatarData: profile.avatar_data,
		thumbData: row.thumb_data,
		caption: row.caption,
		kind: row.kind,
		createdAt: iso(row.created_at),
		seen: true
	}));
});
var friendCards_createServerFn_handler = createServerRpc({
	id: "d9db192ef4efbec1a4cbdd38a26e045c12882890ebc47883406173e5279fd331",
	name: "friendCards",
	filename: "src/lib/emigo/server.ts"
}, (opts) => friendCards.__executeServer(opts));
var friendCards = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(friendCards_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	const friends = await listFriendRows(sql, me);
	const cards = [];
	for (const friend of friends) {
		const shot = (await sql`
        select m.id, m.thumb_data, m.created_at, m.kind,
               exists(
                 select 1 from moment_reads r
                 where r.moment_id = m.id and r.user_id = ${me}
               ) as seen
        from moments m
        join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
        where m.author_id = ${friend.userId} and m.deleted_at is null
        order by m.created_at desc
        limit 1
      `)[0];
		cards.push({
			userId: friend.userId,
			displayName: friend.displayName,
			username: friend.username,
			avatarData: friend.avatarData,
			favorite: friend.favorite,
			momentId: shot ? num(shot.id) : null,
			thumbData: shot?.thumb_data ?? null,
			createdAt: shot ? iso(shot.created_at) : null,
			kind: shot?.kind ?? null,
			seen: shot ? Boolean(shot.seen) : true
		});
	}
	return cards;
});
async function listFriendRows(sql, me) {
	return (await sql`
    select p.user_id, p.display_name, p.username, p.avatar_data, f.favorite, f.created_at
    from friendships f
    join profiles p on p.user_id = f.friend_id
    where f.user_id = ${me}
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = f.friend_id)
           or (b.user_id = f.friend_id and b.blocked_id = ${me})
      )
    order by p.display_name
  `).map((row) => ({
		id: 0,
		userId: row.user_id,
		displayName: row.display_name,
		username: row.username,
		avatarData: row.avatar_data,
		favorite: Boolean(row.favorite),
		since: iso(row.created_at)
	}));
}
var friendAlbum_createServerFn_handler = createServerRpc({
	id: "8c58b9ad09bf74fc97049b51284db231540352ec5ed98b1564bf2aca4216031d",
	name: "friendAlbum",
	filename: "src/lib/emigo/server.ts"
}, (opts) => friendAlbum.__executeServer(opts));
var friendAlbum = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((userId) => text(userId, 80)).handler(friendAlbum_createServerFn_handler, async ({ context, data: other }) => {
	const sql = await getSql();
	const me = context.userId;
	await assertFriends(sql, me, other);
	const friend = (await listFriendRows(sql, me)).find((item) => item.userId === other);
	if (!friend) throw new Error("That friend isn't available.");
	const rows = await sql`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.thumb_data, m.caption, m.kind, m.created_at, true as seen
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      join profiles p on p.user_id = m.author_id
      where m.author_id = ${other} and m.deleted_at is null
      order by m.created_at desc
      limit 60
    `;
	await sql`
      insert into moment_reads (user_id, moment_id)
      select ${me}, m.id
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      where m.author_id = ${other} and m.deleted_at is null
      on conflict do nothing
    `;
	return {
		friend,
		items: rows.map(mapFeed)
	};
});
var openMoment_createServerFn_handler = createServerRpc({
	id: "a5da4fe377192cd020da9e0ca2dd51e7e9fd1a84e3124b66dab7f713b2de9bc6",
	name: "openMoment",
	filename: "src/lib/emigo/server.ts"
}, (opts) => openMoment.__executeServer(opts));
var openMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(openMoment_createServerFn_handler, async ({ context, data: id }) => {
	const sql = await getSql();
	const me = context.userId;
	const row = (await sql`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.image_data, m.thumb_data, m.caption, m.kind, m.created_at, m.deleted_at
      from moments m
      join profiles p on p.user_id = m.author_id
      where m.id = ${id}
    `)[0];
	if (!row) throw new Error("That photo is gone.");
	const recipients = await sql`
      select user_id from moment_recipients where moment_id = ${id}
    `;
	const rel = await relation(sql, me, row.author_id);
	if (!canSeeSharedMoment({
		viewerId: me,
		authorId: row.author_id,
		recipientIds: recipients.map((item) => item.user_id),
		deleted: row.deleted_at != null,
		areFriends: rel.friends,
		blocked: rel.blocked
	})) throw new Error("You can't view that photo.");
	await sql`
      insert into moment_reads (user_id, moment_id) values (${me}, ${id})
      on conflict do nothing
    `;
	const reactions = await sql`
      select reaction,
             count(*) as count,
             bool_or(user_id = ${me}) as mine
      from moment_reactions
      where moment_id = ${id}
      group by reaction
    `;
	return {
		...mapFeed({
			...row,
			seen: true
		}),
		imageData: row.image_data,
		mine: row.author_id === me,
		reactions: reactions.map((item) => ({
			reaction: item.reaction,
			count: num(item.count),
			mine: Boolean(item.mine)
		}))
	};
});
var reactToMoment_createServerFn_handler = createServerRpc({
	id: "d337a70ab832c260dbfee2fcd684c45e907e6087d1330429cbbb8361e289dc4f",
	name: "reactToMoment",
	filename: "src/lib/emigo/server.ts"
}, (opts) => reactToMoment.__executeServer(opts));
var reactToMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const reaction = text(input?.reaction, 16);
	if (reaction && ![
		"heart",
		"laugh",
		"spark"
	].includes(reaction)) throw new Error("Unknown reaction.");
	return {
		id: num(input?.id),
		reaction
	};
}).handler(reactToMoment_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	const row = (await sql`
      select author_id, deleted_at from moments where id = ${data.id}
    `)[0];
	if (!row) throw new Error("That photo is gone.");
	const recipients = await sql`
      select user_id from moment_recipients where moment_id = ${data.id}
    `;
	const rel = await relation(sql, me, row.author_id);
	if (!canSeeSharedMoment({
		viewerId: me,
		authorId: row.author_id,
		recipientIds: recipients.map((item) => item.user_id),
		deleted: row.deleted_at != null,
		areFriends: rel.friends,
		blocked: rel.blocked
	})) throw new Error("You can't react to that photo.");
	const current = await sql`
      select reaction from moment_reactions
      where moment_id = ${data.id} and user_id = ${me}
    `;
	if (!data.reaction || current[0]?.reaction === data.reaction) await sql`
        delete from moment_reactions
        where moment_id = ${data.id} and user_id = ${me}
      `;
	else await sql`
        insert into moment_reactions (moment_id, user_id, reaction)
        values (${data.id}, ${me}, ${data.reaction})
        on conflict (moment_id, user_id)
        do update set reaction = ${data.reaction}, created_at = now()
      `;
	return { ok: true };
});
var removeMoment_createServerFn_handler = createServerRpc({
	id: "a26bb1ec8bbd742ce14e192d002bd92d49e72a59db30ad23b39bfb95b383ebe1",
	name: "removeMoment",
	filename: "src/lib/emigo/server.ts"
}, (opts) => removeMoment.__executeServer(opts));
var removeMoment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(removeMoment_createServerFn_handler, async ({ context, data: id }) => {
	if (!(await (await getSql())`
      update moments set deleted_at = now()
      where id = ${id} and author_id = ${context.userId} and deleted_at is null
      returning id
    `)[0]) throw new Error("You can only remove your own photo.");
	return { ok: true };
});
var sharePhoto_createServerFn_handler = createServerRpc({
	id: "157017e42ff4590a31e40f0870d58c7059e1034339f704d99e287dae364494e4",
	name: "sharePhoto",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sharePhoto.__executeServer(opts));
var sharePhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const imageData = typeof input?.imageData === "string" ? input.imageData : "";
	const thumbData = typeof input?.thumbData === "string" ? input.thumbData : "";
	assertJpeg(imageData);
	assertJpeg(thumbData, 7e5);
	const recipientIds = Array.isArray(input?.recipientIds) ? [...new Set(input.recipientIds.map((id) => text(id, 80)).filter(Boolean))].slice(0, 30) : [];
	if (recipientIds.length === 0) throw new Error("Choose who will receive this.");
	const kind = input?.kind === "doodle" ? "doodle" : "photo";
	return {
		imageData,
		thumbData,
		caption: text(input?.caption, 140),
		recipientIds,
		saveMemory: Boolean(input?.saveMemory),
		askId: input?.askId ? num(input.askId) : 0,
		kind
	};
}).handler(sharePhoto_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	for (const recipient of data.recipientIds) await assertFriends(sql, me, recipient);
	const id = num((await sql`
      insert into moments (author_id, image_data, thumb_data, caption, kind)
      values (${me}, ${data.imageData}, ${data.thumbData}, ${data.caption}, ${data.kind})
      returning id
    `)[0]?.id);
	const name = await displayName(sql, me);
	for (const recipient of data.recipientIds) {
		await sql`
        insert into moment_recipients (moment_id, user_id) values (${id}, ${recipient})
        on conflict do nothing
      `;
		await notify(sql, recipient, "moment", name, data.caption || "Sent you a photo.", `moment:${id}`);
	}
	if (data.saveMemory) await sql`
        insert into saved_memories (user_id, image_data, thumb_data, caption, source_moment_id)
        values (${me}, ${data.imageData}, ${data.thumbData}, ${data.caption}, ${id})
      `;
	if (data.askId) await sql`
        update photo_requests
        set status = 'fulfilled', moment_id = ${id}
        where id = ${data.askId} and to_user_id = ${me} and status = 'pending'
      `;
	return { id };
});
var listMemories_createServerFn_handler = createServerRpc({
	id: "7118c8abdf2873119a08ea7cc4da38809b7f4abfc7aaba9624fe6b644fda7833",
	name: "listMemories",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listMemories.__executeServer(opts));
var listMemories = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listMemories_createServerFn_handler, async ({ context }) => {
	return (await (await getSql())`
      select id, thumb_data, caption, created_at
      from saved_memories
      where user_id = ${context.userId}
      order by created_at desc
      limit 200
    `).map((row) => ({
		id: num(row.id),
		thumbData: row.thumb_data,
		caption: row.caption,
		createdAt: iso(row.created_at),
		privateOnly: true
	}));
});
var openMemory_createServerFn_handler = createServerRpc({
	id: "7255a9d637aadb2c2b55990eb84baa3c4f2b76c62ac8b8277d4ea1baf3959b77",
	name: "openMemory",
	filename: "src/lib/emigo/server.ts"
}, (opts) => openMemory.__executeServer(opts));
var openMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(openMemory_createServerFn_handler, async ({ context, data: id }) => {
	const row = (await (await getSql())`
      select id, thumb_data, image_data, caption, created_at
      from saved_memories
      where id = ${id} and user_id = ${context.userId}
    `)[0];
	if (!row) throw new Error("That memory is gone.");
	return {
		id: num(row.id),
		thumbData: row.thumb_data,
		imageData: row.image_data,
		caption: row.caption,
		createdAt: iso(row.created_at),
		privateOnly: true
	};
});
var saveMemory_createServerFn_handler = createServerRpc({
	id: "ae8ac2085868acebeeb885189304d21745d96f68e1594d36c2d1cd8b6a64d72b",
	name: "saveMemory",
	filename: "src/lib/emigo/server.ts"
}, (opts) => saveMemory.__executeServer(opts));
var saveMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	assertJpeg(input?.imageData);
	assertJpeg(input?.thumbData, 7e5);
	return {
		imageData: input.imageData,
		thumbData: input.thumbData,
		caption: text(input?.caption, 140)
	};
}).handler(saveMemory_createServerFn_handler, async ({ context, data }) => {
	return { id: num((await (await getSql())`
      insert into saved_memories (user_id, image_data, thumb_data, caption)
      values (${context.userId}, ${data.imageData}, ${data.thumbData}, ${data.caption})
      returning id
    `)[0]?.id) };
});
var deleteMemory_createServerFn_handler = createServerRpc({
	id: "5b77f3fb1ee5ea5584ce0be4d94b5e58c09d0516fdb9e8da46550925e1fd3251",
	name: "deleteMemory",
	filename: "src/lib/emigo/server.ts"
}, (opts) => deleteMemory.__executeServer(opts));
var deleteMemory = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(deleteMemory_createServerFn_handler, async ({ context, data: id }) => {
	await (await getSql())`delete from saved_memories where id = ${id} and user_id = ${context.userId}`;
	return { ok: true };
});
var listThreads_createServerFn_handler = createServerRpc({
	id: "320ad05faf70c8fc4a52eb1a61fd9480024b4e7fbeccc1b0661e041dd90b9871",
	name: "listThreads",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listThreads.__executeServer(opts));
var listThreads = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listThreads_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	const friends = await listFriendRows(sql, me);
	const threads = [];
	for (const friend of friends) {
		const last = await sql`
        select body, image_data, created_at from messages
        where (sender_id = ${me} and recipient_id = ${friend.userId})
           or (sender_id = ${friend.userId} and recipient_id = ${me})
        order by id desc
        limit 1
      `;
		const unread = await sql`
        select count(*) as count from messages
        where sender_id = ${friend.userId} and recipient_id = ${me} and read_at is null
      `;
		const row = last[0];
		threads.push({
			friendId: friend.userId,
			displayName: friend.displayName,
			username: friend.username,
			avatarData: friend.avatarData,
			favorite: friend.favorite,
			lastBody: row ? row.body || (row.image_data ? "Photo" : "") : "",
			lastAt: row ? iso(row.created_at) : null,
			unread: num(unread[0]?.count)
		});
	}
	threads.sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
	return threads;
});
var openThread_createServerFn_handler = createServerRpc({
	id: "1d092dcbf6335bc5634be2d723f959d2f286646c8f2944aa4d7e4a1150c3ece2",
	name: "openThread",
	filename: "src/lib/emigo/server.ts"
}, (opts) => openThread.__executeServer(opts));
var openThread = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((friendId) => text(friendId, 80)).handler(openThread_createServerFn_handler, async ({ context, data: friendId }) => {
	const sql = await getSql();
	const me = context.userId;
	await assertFriends(sql, me, friendId);
	const friend = (await listFriendRows(sql, me)).find((item) => item.userId === friendId);
	if (!friend) throw new Error("That chat isn't available.");
	await sql`
      update messages set read_at = now()
      where sender_id = ${friendId} and recipient_id = ${me} and read_at is null
    `;
	const rows = await sql`
      select id, sender_id, body, image_data, reply_to, created_at, read_at
      from messages
      where (sender_id = ${me} and recipient_id = ${friendId})
         or (sender_id = ${friendId} and recipient_id = ${me})
      order by id asc
      limit 200
    `;
	const byId = new Map(rows.map((row) => [num(row.id), row.body || "Photo"]));
	const typing = await sql`
      select at from typing where user_id = ${friendId} and peer_id = ${me}
    `;
	const typingAt = typing[0] ? Date.parse(iso(typing[0].at)) : 0;
	return {
		friend,
		messages: rows.map((row) => ({
			id: num(row.id),
			senderId: row.sender_id,
			body: row.body,
			imageData: row.image_data,
			replyTo: row.reply_to == null ? null : num(row.reply_to),
			replyBody: row.reply_to == null ? null : byId.get(num(row.reply_to)) ?? null,
			createdAt: iso(row.created_at),
			readAt: row.read_at ? iso(row.read_at) : null,
			mine: row.sender_id === me
		})),
		typing: Date.now() - typingAt < 4e3
	};
});
var sendChat_createServerFn_handler = createServerRpc({
	id: "863e2adeef9bc3c4afc37570243bf5a8f44f4c0ced6c499ff91ebf4dd9b1ce87",
	name: "sendChat",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendChat.__executeServer(opts));
var sendChat = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const body = text(input?.body, 1e3);
	const imageData = input?.imageData || null;
	if (imageData) assertJpeg(imageData, 12e5);
	if (!body && !imageData) throw new Error("Write a message.");
	return {
		friendId: text(input?.friendId, 80),
		body,
		imageData,
		replyTo: input?.replyTo ? num(input.replyTo) : 0
	};
}).handler(sendChat_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	await assertFriends(sql, me, data.friendId);
	await sql`
      insert into messages (sender_id, recipient_id, body, image_data, reply_to)
      values (
        ${me},
        ${data.friendId},
        ${data.body},
        ${data.imageData},
        ${data.replyTo || null}
      )
    `;
	await notify(sql, data.friendId, "chat", await displayName(sql, me), data.body || "Sent a photo.", `thread:${me}`);
	return { ok: true };
});
var setTyping_createServerFn_handler = createServerRpc({
	id: "0849342efbc2e4297d0ee496394b4c23c49f392dc1db31bd8f27c104388c1932",
	name: "setTyping",
	filename: "src/lib/emigo/server.ts"
}, (opts) => setTyping.__executeServer(opts));
var setTyping = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((friendId) => text(friendId, 80)).handler(setTyping_createServerFn_handler, async ({ context, data: friendId }) => {
	await (await getSql())`
      insert into typing (user_id, peer_id, at)
      values (${context.userId}, ${friendId}, now())
      on conflict (user_id, peer_id) do update set at = now()
    `;
	return { ok: true };
});
var readNotes_createServerFn_handler = createServerRpc({
	id: "2ebdf10b3fc6b06578cb23771017365ab7c24d67640e3f4840b6ac085fc589e7",
	name: "readNotes",
	filename: "src/lib/emigo/server.ts"
}, (opts) => readNotes.__executeServer(opts));
var readNotes = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(readNotes_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	await sql`
      update notifications set read = true
      where user_id = ${context.userId} and read = false
    `;
	return (await sql`
      select id, kind, title, body, href, read, created_at
      from notifications
      where user_id = ${context.userId}
      order by id desc
      limit 30
    `).map((row) => ({
		id: num(row.id),
		kind: row.kind,
		title: row.title,
		body: row.body,
		href: row.href,
		read: true,
		createdAt: iso(row.created_at)
	}));
});
async function latestWidgetMoment(sql, me, slot) {
	const friendOnly = slot.mode === "friend" ? slot.friend_id : null;
	const row = (await sql`
    select m.id,
           m.image_data,
           m.thumb_data,
           m.caption,
           m.author_id,
           p.display_name,
           m.created_at,
           f.favorite
    from moments m
    join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
    join friendships f on f.user_id = ${me} and f.friend_id = m.author_id
    join profiles p on p.user_id = m.author_id
    where m.deleted_at is null
      and m.author_id <> ${me}
      and (${friendOnly}::text is null or m.author_id = ${friendOnly})
      and (${slot.mode === "favorites" || slot.favorites_only}::boolean = false or f.favorite = true)
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = m.author_id)
           or (b.user_id = m.author_id and b.blocked_id = ${me})
      )
    order by m.created_at desc
    limit 1
  `)[0];
	if (!row) return null;
	const useFull = slot.size !== "small";
	return {
		id: num(row.id),
		imageData: useFull ? row.image_data : row.thumb_data,
		caption: row.caption,
		authorId: row.author_id,
		authorName: row.display_name,
		createdAt: iso(row.created_at)
	};
}
var listWidgets_createServerFn_handler = createServerRpc({
	id: "38bda74cd6a5f052b128d597520a8e7c4e27cd1b3e90bdfc48341af5ccb38ee3",
	name: "listWidgets",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listWidgets.__executeServer(opts));
var listWidgets = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listWidgets_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	const slots = await sql`
      select id, label, mode, friend_id, favorites_only, fit, show_name, show_time, size
      from widget_slots
      where user_id = ${me}
      order by id
    `;
	const ping = await sql`
      select message from pings
      where to_user_id = ${me} and seen = false
      order by id desc
      limit 1
    `;
	const out = [];
	for (const slot of slots) {
		const mode = slot.mode === "friend" || slot.mode === "favorites" ? slot.mode : "any";
		out.push({
			id: num(slot.id),
			label: slot.label,
			mode,
			friendId: slot.friend_id,
			favoritesOnly: Boolean(slot.favorites_only),
			fit: slot.fit === "fit" ? "fit" : "fill",
			showName: slot.show_name !== false,
			showTime: slot.show_time !== false,
			size: slot.size === "small" || slot.size === "large" ? slot.size : "medium",
			moment: await latestWidgetMoment(sql, me, slot),
			ping: ping[0]?.message ?? null
		});
	}
	return out;
});
var saveWidget_createServerFn_handler = createServerRpc({
	id: "c4d0bdd63433aa231fbfadbb1c1b753ebccd110c767934433d5d3be9abef57ba",
	name: "saveWidget",
	filename: "src/lib/emigo/server.ts"
}, (opts) => saveWidget.__executeServer(opts));
var saveWidget = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const mode = input?.mode === "friend" || input?.mode === "favorites" ? input.mode : "any";
	const size = input?.size === "small" || input?.size === "large" ? input.size : "medium";
	return {
		id: num(input?.id),
		label: text(input?.label, 24) || "Latest",
		mode,
		friendId: mode === "friend" ? text(input?.friendId, 80) : null,
		fit: input?.fit === "fit" ? "fit" : "fill",
		showName: input?.showName !== false,
		showTime: input?.showTime !== false,
		size
	};
}).handler(saveWidget_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	if (data.mode === "friend") await assertFriends(sql, me, data.friendId || "");
	const favorites = data.mode === "favorites";
	if (data.id) await sql`
        update widget_slots
        set label = ${data.label},
            mode = ${data.mode},
            friend_id = ${data.friendId},
            favorites_only = ${favorites},
            fit = ${data.fit},
            show_name = ${data.showName},
            show_time = ${data.showTime},
            size = ${data.size}
        where id = ${data.id} and user_id = ${me}
      `;
	else {
		if (num((await sql`
        select count(*) as count from widget_slots where user_id = ${me}
      `)[0]?.count) >= 6) throw new Error("Six widgets is the limit.");
		await sql`
        insert into widget_slots
          (user_id, label, mode, friend_id, favorites_only, fit, show_name, show_time, size)
        values (
          ${me}, ${data.label}, ${data.mode}, ${data.friendId}, ${favorites},
          ${data.fit}, ${data.showName}, ${data.showTime}, ${data.size}
        )
      `;
	}
	return { ok: true };
});
var deleteWidget_createServerFn_handler = createServerRpc({
	id: "f1955384a8d54f725196ea171d2fdeb80ec1bd592b428a032a98cfd15db76abb",
	name: "deleteWidget",
	filename: "src/lib/emigo/server.ts"
}, (opts) => deleteWidget.__executeServer(opts));
var deleteWidget = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(deleteWidget_createServerFn_handler, async ({ context, data: id }) => {
	await (await getSql())`delete from widget_slots where id = ${id} and user_id = ${context.userId}`;
	return { ok: true };
});
var touchDevice_createServerFn_handler = createServerRpc({
	id: "aa5387909df8b2d0ef33b203b2283a4bf7ed7483771d0abac89767a22d36b7c2",
	name: "touchDevice",
	filename: "src/lib/emigo/server.ts"
}, (opts) => touchDevice.__executeServer(opts));
var touchDevice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => text(id, 80)).handler(touchDevice_createServerFn_handler, async ({ context, data: id }) => {
	const sql = await getSql();
	if (!id) return { ok: false };
	await sql`
      insert into widget_devices (id, user_id, label, updated_at)
      values (${id}, ${context.userId}, 'This browser', now())
      on conflict (id) do update set user_id = ${context.userId}, updated_at = now()
    `;
	return { ok: true };
});
async function expireLoose(sql, me) {
	await sql`
    update photo_requests set status = 'expired'
    where status = 'pending' and expires_at <= now()
      and (from_user_id = ${me} or to_user_id = ${me})
  `;
	await sql`
    update together_moments set status = 'expired'
    where status = 'pending' and expires_at <= now()
      and (initiator_id = ${me} or partner_id = ${me})
  `;
}
var listInteractions_createServerFn_handler = createServerRpc({
	id: "e9550accd59cfea63ec3e0f34870c12c81003bb9cacce26fd6bc320193df38f4",
	name: "listInteractions",
	filename: "src/lib/emigo/server.ts"
}, (opts) => listInteractions.__executeServer(opts));
var listInteractions = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listInteractions_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	await expireLoose(sql, me);
	const asks = await sql`
      select a.id, a.prompt, a.status, a.from_user_id, a.to_user_id, a.created_at,
             p.display_name
      from photo_requests a
      join profiles p on p.user_id = case when a.from_user_id = ${me} then a.to_user_id else a.from_user_id end
      where a.from_user_id = ${me} or a.to_user_id = ${me}
      order by a.id desc
      limit 20
    `;
	const polls = await sql`
      select o.id, o.prompt, o.option_a, o.option_b, o.image_a, o.image_b,
             o.author_id, o.recipient_id, o.expires_at,
             pa.display_name as author_name, pr.display_name as recipient_name
      from polls o
      join profiles pa on pa.user_id = o.author_id
      join profiles pr on pr.user_id = o.recipient_id
      where o.author_id = ${me} or o.recipient_id = ${me}
      order by o.id desc
      limit 20
    `;
	const pollItems = [];
	for (const poll of polls) {
		const answers = await sql`
        select user_id, choice from poll_responses where poll_id = ${poll.id}
      `;
		const mine = answers.find((item) => item.user_id === me)?.choice;
		const theirs = answers.find((item) => item.user_id !== me)?.choice;
		const open = Date.parse(iso(poll.expires_at)) > Date.now();
		pollItems.push({
			id: num(poll.id),
			prompt: poll.prompt,
			optionA: poll.option_a,
			optionB: poll.option_b,
			imageA: poll.image_a,
			imageB: poll.image_b,
			authorName: poll.author_name,
			recipientName: poll.recipient_name,
			mineIsAuthor: poll.author_id === me,
			myChoice: mine === "a" || mine === "b" ? mine : null,
			theirChoice: theirs === "a" || theirs === "b" ? theirs : null,
			status: open ? "open" : "closed"
		});
	}
	const togetherRows = await sql`
      select t.id, t.prompt, t.status, t.initiator_id, t.partner_id, t.image_a, t.image_b,
             p.display_name
      from together_moments t
      join profiles p on p.user_id = case when t.initiator_id = ${me} then t.partner_id else t.initiator_id end
      where t.initiator_id = ${me} or t.partner_id = ${me}
      order by t.id desc
      limit 20
    `;
	const pings = await sql`
      select g.id, g.message, g.from_user_id, g.seen, g.created_at, p.display_name
      from pings g
      join profiles p on p.user_id = g.from_user_id
      where g.to_user_id = ${me}
      order by g.id desc
      limit 20
    `;
	return {
		asks: asks.map((row) => ({
			id: num(row.id),
			prompt: row.prompt,
			status: row.status,
			direction: row.from_user_id === me ? "out" : "in",
			personName: row.display_name,
			personId: row.from_user_id === me ? row.to_user_id : row.from_user_id,
			createdAt: iso(row.created_at)
		})),
		polls: pollItems,
		togethers: togetherRows.map((row) => {
			const iAmInitiator = row.initiator_id === me;
			const complete = row.status === "complete";
			const mineImage = iAmInitiator ? row.image_a : row.image_b;
			const theirRaw = iAmInitiator ? row.image_b : row.image_a;
			const theirOwner = iAmInitiator ? row.partner_id : row.initiator_id;
			const theirImage = togetherImageVisible({
				viewerId: me,
				ownerId: theirOwner,
				status: complete ? "complete" : row.status
			}) ? theirRaw : null;
			return {
				id: num(row.id),
				prompt: row.prompt,
				status: row.status,
				partnerName: row.display_name,
				partnerId: iAmInitiator ? row.partner_id : row.initiator_id,
				iAmInitiator,
				mineImage,
				theirImage,
				mineIn: Boolean(mineImage),
				theirIn: Boolean(theirRaw)
			};
		}),
		pings: pings.map((row) => ({
			id: num(row.id),
			message: row.message,
			fromName: row.display_name,
			fromId: row.from_user_id,
			seen: Boolean(row.seen),
			createdAt: iso(row.created_at)
		}))
	};
});
var sendAsk_createServerFn_handler = createServerRpc({
	id: "5362d7c9a79452a0bd2025578a6bd17a498666464f64efb79d665a291997b1ec",
	name: "sendAsk",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendAsk.__executeServer(opts));
var sendAsk = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	prompt: text(input?.prompt, 140)
})).handler(sendAsk_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	if (!data.prompt) throw new Error("Say what you'd like to see.");
	await assertFriends(sql, context.userId, data.friendId);
	await sql`
      insert into photo_requests (from_user_id, to_user_id, prompt, expires_at)
      values (${context.userId}, ${data.friendId}, ${data.prompt}, now() + interval '48 hours')
    `;
	await notify(sql, data.friendId, "ask", await displayName(sql, context.userId), data.prompt, "share");
	return { ok: true };
});
var sendPing_createServerFn_handler = createServerRpc({
	id: "3f51c2701c40ec92a36795e852da3fc5af193df1ca82f9383a67d9bc061cf16c",
	name: "sendPing",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendPing.__executeServer(opts));
var sendPing = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	message: text(input?.message, 80)
})).handler(sendPing_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	if (!data.message) throw new Error("Write a short ping.");
	await assertFriends(sql, context.userId, data.friendId);
	await sql`
      insert into pings (from_user_id, to_user_id, message)
      values (${context.userId}, ${data.friendId}, ${data.message})
    `;
	await notify(sql, data.friendId, "ping", await displayName(sql, context.userId), data.message, "share");
	return { ok: true };
});
var seePing_createServerFn_handler = createServerRpc({
	id: "9741e7908e6704d3afdbf8c20aef4b048cddab71c6e797435e07d2ba2b827caf",
	name: "seePing",
	filename: "src/lib/emigo/server.ts"
}, (opts) => seePing.__executeServer(opts));
var seePing = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(seePing_createServerFn_handler, async ({ context, data: id }) => {
	await (await getSql())`
      update pings set seen = true where id = ${id} and to_user_id = ${context.userId}
    `;
	return { ok: true };
});
var sendPoll_createServerFn_handler = createServerRpc({
	id: "0c1ff78a189f56c4c55f926a38d7eec0578f1bf372c5bb41ecdc904e66cc34b6",
	name: "sendPoll",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendPoll.__executeServer(opts));
var sendPoll = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const imageA = input?.imageA || null;
	const imageB = input?.imageB || null;
	if (imageA) assertJpeg(imageA, 9e5);
	if (imageB) assertJpeg(imageB, 9e5);
	return {
		friendId: text(input?.friendId, 80),
		prompt: text(input?.prompt, 140),
		optionA: text(input?.optionA, 40),
		optionB: text(input?.optionB, 40),
		imageA,
		imageB
	};
}).handler(sendPoll_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	if (!data.prompt || !data.optionA || !data.optionB) throw new Error("Add a question and two choices.");
	await assertFriends(sql, context.userId, data.friendId);
	const rows = await sql`
      insert into polls (author_id, recipient_id, prompt, option_a, option_b, image_a, image_b, expires_at)
      values (
        ${context.userId}, ${data.friendId}, ${data.prompt}, ${data.optionA}, ${data.optionB},
        ${data.imageA}, ${data.imageB}, now() + interval '7 days'
      )
      returning id
    `;
	await notify(sql, data.friendId, "poll", await displayName(sql, context.userId), data.prompt, `poll:${num(rows[0]?.id)}`);
	return { id: num(rows[0]?.id) };
});
var answerPoll_createServerFn_handler = createServerRpc({
	id: "6d996fd29ff44e59feec4d51f6e180c6c0829c89b7894742908495e8333a864a",
	name: "answerPoll",
	filename: "src/lib/emigo/server.ts"
}, (opts) => answerPoll.__executeServer(opts));
var answerPoll = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	const choice = input?.choice === "b" ? "b" : input?.choice === "a" ? "a" : "";
	if (!choice) throw new Error("Pick one.");
	return {
		id: num(input?.id),
		choice
	};
}).handler(answerPoll_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	const poll = (await sql`
      select author_id, recipient_id, expires_at, prompt from polls where id = ${data.id}
    `)[0];
	if (!poll || poll.author_id !== me && poll.recipient_id !== me) throw new Error("That question isn't yours.");
	if (Date.parse(iso(poll.expires_at)) <= Date.now()) throw new Error("That question closed.");
	const other = poll.author_id === me ? poll.recipient_id : poll.author_id;
	await assertFriends(sql, me, other);
	await sql`
      insert into poll_responses (poll_id, user_id, choice)
      values (${data.id}, ${me}, ${data.choice})
      on conflict (poll_id, user_id) do update set choice = ${data.choice}
    `;
	await notify(sql, other, "poll", await displayName(sql, me), `Answered “${poll.prompt}”.`, `poll:${data.id}`);
	return { ok: true };
});
var startTogether_createServerFn_handler = createServerRpc({
	id: "09f846fda3ce3f1609cbf4fe00e54144774d786d252d77295c1bce718b9187e6",
	name: "startTogether",
	filename: "src/lib/emigo/server.ts"
}, (opts) => startTogether.__executeServer(opts));
var startTogether = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	friendId: text(input?.friendId, 80),
	prompt: text(input?.prompt, 140)
})).handler(startTogether_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	await assertFriends(sql, context.userId, data.friendId);
	const rows = await sql`
      insert into together_moments (initiator_id, partner_id, prompt, expires_at)
      values (${context.userId}, ${data.friendId}, ${data.prompt}, now() + interval '24 hours')
      returning id
    `;
	await notify(sql, data.friendId, "together", await displayName(sql, context.userId), data.prompt || "Wants a together moment.", `together:${num(rows[0]?.id)}`);
	return { id: num(rows[0]?.id) };
});
var addTogetherPhoto_createServerFn_handler = createServerRpc({
	id: "8bd8dbb976440b96f551410ce613e78c79f14069d911d9cfe912af8df55bea3a",
	name: "addTogetherPhoto",
	filename: "src/lib/emigo/server.ts"
}, (opts) => addTogetherPhoto.__executeServer(opts));
var addTogetherPhoto = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => {
	assertJpeg(input?.imageData);
	assertJpeg(input?.thumbData, 7e5);
	return {
		id: num(input?.id),
		imageData: input.imageData,
		thumbData: input.thumbData
	};
}).handler(addTogetherPhoto_createServerFn_handler, async ({ context, data }) => {
	const sql = await getSql();
	const me = context.userId;
	const row = (await sql`
      select id, initiator_id, partner_id, status, image_a, image_b, prompt
      from together_moments
      where id = ${data.id} and status = 'pending' and expires_at > now()
        and (initiator_id = ${me} or partner_id = ${me})
    `)[0];
	if (!row) throw new Error("That together moment isn't open.");
	await assertFriends(sql, me, row.initiator_id === me ? row.partner_id : row.initiator_id);
	if (row.initiator_id === me) await sql`
        update together_moments set image_a = ${data.imageData}
        where id = ${data.id} and initiator_id = ${me}
      `;
	else await sql`
        update together_moments set image_b = ${data.imageData}
        where id = ${data.id} and partner_id = ${me}
      `;
	const done = (await sql`
      update together_moments set status = 'complete'
      where id = ${data.id} and status = 'pending'
        and image_a is not null and image_b is not null
      returning image_a, image_b, initiator_id, partner_id, prompt
    `)[0];
	if (done) {
		const caption = done.prompt || "Together moment";
		const first = await sql`
        insert into moments (author_id, image_data, thumb_data, caption, kind, together_id)
        values (${done.initiator_id}, ${done.image_a}, ${done.image_a}, ${caption}, 'together', ${data.id})
        returning id
      `;
		const second = await sql`
        insert into moments (author_id, image_data, thumb_data, caption, kind, together_id)
        values (${done.partner_id}, ${done.image_b}, ${done.image_b}, ${caption}, 'together', ${data.id})
        returning id
      `;
		await sql`
        insert into moment_recipients (moment_id, user_id)
        values (${num(first[0]?.id)}, ${done.partner_id})
      `;
		await sql`
        insert into moment_recipients (moment_id, user_id)
        values (${num(second[0]?.id)}, ${done.initiator_id})
      `;
		await notify(sql, done.partner_id, "together", "Together moment", "You can both see it now.", `together:${data.id}`);
		await notify(sql, done.initiator_id, "together", "Together moment", "You can both see it now.", `together:${data.id}`);
	}
	return { complete: Boolean(done) };
});
var cancelTogether_createServerFn_handler = createServerRpc({
	id: "8dca4b7a017473f7071e3b1595e75f8571780f3b90cb5a69c146fd7313765ec4",
	name: "cancelTogether",
	filename: "src/lib/emigo/server.ts"
}, (opts) => cancelTogether.__executeServer(opts));
var cancelTogether = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => num(id)).handler(cancelTogether_createServerFn_handler, async ({ context, data: id }) => {
	const sql = await getSql();
	const me = context.userId;
	await sql`
      update together_moments set status = 'cancelled'
      where id = ${id} and status = 'pending'
        and (initiator_id = ${me} or partner_id = ${me})
    `;
	return { ok: true };
});
var sendFeedback_createServerFn_handler = createServerRpc({
	id: "0b106f816289d13540ad48d258e220e48f5675e1a6f4038c7755bfaf44368a05",
	name: "sendFeedback",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendFeedback.__executeServer(opts));
var sendFeedback = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((message) => text(message, 1e3)).handler(sendFeedback_createServerFn_handler, async ({ context, data: message }) => {
	if (message.length < 3) throw new Error("Write a little more.");
	await (await getSql())`
      insert into feedback (user_id, message) values (${context.userId}, ${message})
    `;
	return { ok: true };
});
var sendReport_createServerFn_handler = createServerRpc({
	id: "37332731d092b5d2c1a4adba4ef785184d4bcd19934e980b44cd7a228f7021f4",
	name: "sendReport",
	filename: "src/lib/emigo/server.ts"
}, (opts) => sendReport.__executeServer(opts));
var sendReport = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => ({
	userId: text(input?.userId, 80),
	reason: text(input?.reason, 500)
})).handler(sendReport_createServerFn_handler, async ({ context, data }) => {
	if (!data.reason) throw new Error("Add a reason.");
	await (await getSql())`
      insert into reports (reporter_id, target_id, reason)
      values (${context.userId}, ${data.userId}, ${data.reason})
    `;
	return { ok: true };
});
var exportMine_createServerFn_handler = createServerRpc({
	id: "75418bc0b6a957f83b73bf16e49948a40406da5a3fc4e375590384477b81bfbe",
	name: "exportMine",
	filename: "src/lib/emigo/server.ts"
}, (opts) => exportMine.__executeServer(opts));
var exportMine = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(exportMine_createServerFn_handler, async ({ context }) => {
	const sql = await getSql();
	const me = context.userId;
	const profile = await ensureProfile(sql, me);
	const friends = await listFriendRows(sql, me);
	const moments = await sql`
      select count(*) as count from moments where author_id = ${me} and deleted_at is null
    `;
	const memories = await sql`
      select count(*) as count from saved_memories where user_id = ${me}
    `;
	const messages = await sql`
      select count(*) as count from messages where sender_id = ${me}
    `;
	return {
		profile: {
			displayName: profile.display_name,
			username: profile.username,
			bio: profile.bio
		},
		friends: friends.map((friend) => ({
			displayName: friend.displayName,
			username: friend.username
		})),
		momentsShared: num(moments[0]?.count),
		memoriesSaved: num(memories[0]?.count),
		messagesSent: num(messages[0]?.count),
		note: "Photo files stay in your account until you delete them. This export lists names and counts only."
	};
});
var deleteAccount_createServerFn_handler = createServerRpc({
	id: "82daedda4c24a82541c6ae407f10ec79d495b582e568fa7bd1982ed6f2a6602e",
	name: "deleteAccount",
	filename: "src/lib/emigo/server.ts"
}, (opts) => deleteAccount.__executeServer(opts));
var deleteAccount = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((phrase) => text(phrase, 20)).handler(deleteAccount_createServerFn_handler, async ({ context, data: phrase }) => {
	if (phrase !== "DELETE") throw new Error("Type DELETE to confirm.");
	const sql = await getSql();
	const me = context.userId;
	await sql`delete from moment_reactions where user_id = ${me}`;
	await sql`delete from moment_reads where user_id = ${me}`;
	await sql`delete from moment_recipients where user_id = ${me}`;
	await sql`
      delete from moment_recipients
      where moment_id in (select id from moments where author_id = ${me})
    `;
	await sql`delete from moments where author_id = ${me}`;
	await sql`delete from saved_memories where user_id = ${me}`;
	await sql`delete from messages where sender_id = ${me} or recipient_id = ${me}`;
	await sql`delete from typing where user_id = ${me} or peer_id = ${me}`;
	await sql`delete from photo_requests where from_user_id = ${me} or to_user_id = ${me}`;
	await sql`delete from pings where from_user_id = ${me} or to_user_id = ${me}`;
	await sql`delete from poll_responses where user_id = ${me}`;
	await sql`delete from polls where author_id = ${me} or recipient_id = ${me}`;
	await sql`delete from together_moments where initiator_id = ${me} or partner_id = ${me}`;
	await sql`delete from friend_requests where from_user_id = ${me} or to_user_id = ${me}`;
	await sql`delete from friendships where user_id = ${me} or friend_id = ${me}`;
	await sql`delete from blocks where user_id = ${me} or blocked_id = ${me}`;
	await sql`delete from widget_slots where user_id = ${me}`;
	await sql`delete from widget_devices where user_id = ${me}`;
	await sql`delete from notifications where user_id = ${me}`;
	await sql`delete from feedback where user_id = ${me}`;
	await sql`delete from reports where reporter_id = ${me} or target_id = ${me}`;
	await sql`delete from user_settings where user_id = ${me}`;
	await sql`delete from profiles where user_id = ${me}`;
	await sql`delete from "user" where id = ${me}`;
	return { ok: true };
});
//#endregion
export { addTogetherPhoto_createServerFn_handler, answerPoll_createServerFn_handler, blockPerson_createServerFn_handler, cancelRequest_createServerFn_handler, cancelTogether_createServerFn_handler, deleteAccount_createServerFn_handler, deleteMemory_createServerFn_handler, deleteWidget_createServerFn_handler, exportMine_createServerFn_handler, friendAlbum_createServerFn_handler, friendCards_createServerFn_handler, getMe_createServerFn_handler, listBlocked_createServerFn_handler, listFriends_createServerFn_handler, listInteractions_createServerFn_handler, listMemories_createServerFn_handler, listSent_createServerFn_handler, listThreads_createServerFn_handler, listWidgets_createServerFn_handler, loadHome_createServerFn_handler, openMemory_createServerFn_handler, openMoment_createServerFn_handler, openThread_createServerFn_handler, reactToMoment_createServerFn_handler, readNotes_createServerFn_handler, removeMoment_createServerFn_handler, respondRequest_createServerFn_handler, saveMemory_createServerFn_handler, saveProfile_createServerFn_handler, saveSettings_createServerFn_handler, saveWidget_createServerFn_handler, searchPeople_createServerFn_handler, seePing_createServerFn_handler, sendAsk_createServerFn_handler, sendChat_createServerFn_handler, sendFeedback_createServerFn_handler, sendPing_createServerFn_handler, sendPoll_createServerFn_handler, sendReport_createServerFn_handler, sendRequest_createServerFn_handler, setFavorite_createServerFn_handler, setTyping_createServerFn_handler, sharePhoto_createServerFn_handler, skipSetup_createServerFn_handler, startTogether_createServerFn_handler, touchDevice_createServerFn_handler, unblockPerson_createServerFn_handler, unfriend_createServerFn_handler };
