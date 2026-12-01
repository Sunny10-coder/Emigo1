package app.emigo

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

data class Profile(
    val name: String,
    val username: String,
    val bio: String,
    val code: String,
    val avatar: String?,
    val notifications: Boolean,
    val light: Boolean,
    val discoverable: Boolean,
    val requestsOpen: Boolean,
)

data class Friend(
    val id: String,
    val name: String,
    val username: String,
    val sample: Boolean,
    val unread: Boolean,
)

data class Moment(
    val id: String,
    val authorId: String,
    val path: String,
    val caption: String,
    val at: Long,
    val reaction: String,
)

data class Memory(val id: String, val path: String, val caption: String, val at: Long)

data class Msg(
    val id: String,
    val friendId: String,
    val mine: Boolean,
    val text: String,
    val image: String?,
    val at: Long,
    val read: Boolean,
)

data class Note(
    val id: String,
    val title: String,
    val body: String,
    val at: Long,
    val href: String,
    val read: Boolean,
)

data class Ask(
    val id: String,
    val friendId: String,
    val prompt: String,
    val photo: String?,
    val at: Long,
)

data class Poll(
    val id: String,
    val friendId: String,
    val a: String,
    val b: String,
    val theirs: String?,
    val at: Long,
)

data class Together(
    val id: String,
    val friendId: String,
    val mine: String?,
    val theirs: String?,
    val at: Long,
)

data class Blocked(val id: String, val name: String, val username: String)

/** A mood a friend has published to the shared backend. */
data class Mood(
    val userId: String,
    val name: String,
    val mood: String,
    val note: String,
    val at: Long,
)

/** A small interaction (hug, heartbeat…) someone sent to this account. */
data class Pulse(
    val id: Int,
    val fromUserId: String,
    val fromName: String,
    val kind: String,
    val note: String,
    val at: Long,
    val seen: Boolean,
)

/** The one person this account is paired with, as the server describes them. */
data class Partner(
    val id: String,
    val name: String,
    val nickname: String,
    val nicknameForMe: String,
    val mood: String?,
    val moodNote: String,
)

/**
 * The two-person connection. `direction` is "active" when the pairing is agreed,
 * "incoming" when they asked us, "outgoing" while we wait, and blank when there
 * is no pairing at all. Mirrors /api/v1/pair.
 */
data class Pairing(
    val linkId: Int = 0,
    val direction: String = "",
    val since: String = "",
    val days: Int = 0,
    val relationship: String = "",
    val partner: Partner? = null,
    val createdAt: Long = 0L,
    val policy: String = "",
    val inviteCode: String = "",
    val inviteUntil: Long = 0L,
) {
    val active: Boolean get() = direction == "active"
}

data class MoodOption(val key: String, val label: String, val emoji: String)

/** The mood keys `/api/v1/moods` accepts, with a face for each. */
val MOODS = listOf(
    MoodOption("happy", "Happy", "\uD83D\uDE04"),
    MoodOption("excited", "Excited", "\uD83E\uDD29"),
    MoodOption("relaxed", "Relaxed", "\uD83C\uDF3F"),
    MoodOption("missing_you", "Missing you", "\uD83E\uDD7A"),
    MoodOption("romantic", "Romantic", "\uD83D\uDC9E"),
    MoodOption("tired", "Tired", "\uD83E\uDD71"),
    MoodOption("sad", "Sad", "\uD83D\uDE14"),
    MoodOption("stressed", "Stressed", "\uD83D\uDE16"),
    MoodOption("busy", "Busy", "\uD83D\uDCDA"),
    MoodOption("sleeping", "Sleeping", "\uD83D\uDE34"),
    MoodOption("available", "Free now", "\uD83D\uDFE2"),
    MoodOption("traveling", "Traveling", "\u2708\uFE0F"),
)

/** The pulse kinds `/api/v1/pulses` accepts. */
val PULSES = listOf(
    MoodOption("hug", "Hug", "\uD83E\uDD17"),
    MoodOption("kiss", "Kiss", "\uD83D\uDE18"),
    MoodOption("heartbeat", "Heartbeat", "\uD83D\uDC93"),
    MoodOption("tap", "Tap", "\uD83D\uDC4B"),
    MoodOption("thinking_of_you", "Thinking of you", "\uD83D\uDCAD"),
    MoodOption("good_morning", "Good morning", "\u2600\uFE0F"),
    MoodOption("good_night", "Good night", "\uD83C\uDF19"),
    MoodOption("missing_you", "Missing you", "\uD83E\uDD70"),
    MoodOption("hold_hands", "Hold hands", "\uD83E\uDD1D"),
    MoodOption("flower", "Flower", "\uD83C\uDF38"),
)

fun moodLabel(key: String?): String = MOODS.find { it.key == key }?.label ?: "No mood set"

fun moodEmoji(key: String?): String = MOODS.find { it.key == key }?.emoji ?: "\uD83D\uDCAC"

fun pulseLabel(key: String): String = PULSES.find { it.key == key }?.label ?: key.replace('_', ' ')

fun pulseEmoji(key: String): String = PULSES.find { it.key == key }?.emoji ?: "\u2728"

data class WidgetSlot(val id: Int, val friendId: String?)

data class Model(
    val profile: Profile? = null,
    val friends: List<Friend> = emptyList(),
    val moments: List<Moment> = emptyList(),
    val memories: List<Memory> = emptyList(),
    val messages: List<Msg> = emptyList(),
    val notes: List<Note> = emptyList(),
    val asks: List<Ask> = emptyList(),
    val polls: List<Poll> = emptyList(),
    val togethers: List<Together> = emptyList(),
    val blocked: List<Blocked> = emptyList(),
    /** This account's published mood, or null when none/cleared. */
    val mood: String? = null,
    val moodNote: String = "",
    val moodAt: Long = 0L,
    /** Moods friends have shared, refreshed when the mood screen opens. */
    val friendMoods: List<Mood> = emptyList(),
    val pulses: List<Pulse> = emptyList(),
    /** The two-person pairing: link, pending request and invite code. */
    val pair: Pairing = Pairing(),
    val widgets: List<WidgetSlot> = emptyList(),
    val widgetNames: Boolean = true,
    val widgetFit: Boolean = false,
    val assetCursor: Int = 0,
    val feedback: List<String> = emptyList(),
)

fun Model.friend(id: String) = friends.find { it.id == id }

fun Model.latestFrom(authorId: String) = moments.filter { it.authorId == authorId }.maxByOrNull { it.at }

fun Model.incoming() = moments.filter { moment ->
    moment.authorId != "me" && friends.any { it.id == moment.authorId }
}.sortedByDescending { it.at }

fun Model.widgetMoment(slot: WidgetSlot): Moment? {
    val pool = incoming()
    val filtered = slot.friendId?.let { id -> pool.filter { it.authorId == id } } ?: pool
    return filtered.maxByOrNull { it.at }
}

/** Parse an ISO-8601 timestamp from the API into epoch millis. */
fun parseTime(value: String): Long = try {
    if (value.isBlank()) System.currentTimeMillis() else Instant.parse(value).toEpochMilli()
} catch (_: Exception) {
    System.currentTimeMillis()
}

fun relTime(at: Long): String {
    val delta = System.currentTimeMillis() - at
    if (delta < 60_000) return "Just now"
    if (delta < 3_600_000) return "${delta / 60_000}m"
    if (delta < 86_400_000) return "${delta / 3_600_000}h"
    if (delta < 7 * 86_400_000) return "${delta / 86_400_000}d"
    val days = java.util.Calendar.getInstance().apply { timeInMillis = at }
    return "${days.get(java.util.Calendar.MONTH) + 1}/${days.get(java.util.Calendar.DAY_OF_MONTH)}"
}

private val ASSETS = listOf("cafe.jpg", "dusk.jpg", "window.jpg", "friends.jpg")

class Store(private val app: Context, val api: Api, val session: Session) {
    private val root = File(app.filesDir, "emigo").apply { mkdirs() }
    private val media = File(root, "media").apply { mkdirs() }
    private val file = File(root, "state.json")
    val state = MutableStateFlow(readFile())

    /** True when a server session exists; the UI gates on this. */
    val signedIn: Boolean get() = session.signedIn

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun update(widgets: Boolean = true, block: (Model) -> Model) {
        synchronized(this) {
            val prev = state.value
            val next = block(prev)
            val used = referenced(next)
            referenced(prev).filter { it !in used }.forEach { path -> File(path).delete() }
            write(next)
            state.value = next
        }
        if (widgets) Widgets.refresh(app)
    }

    fun reset() {
        synchronized(this) {
            media.listFiles()?.forEach { it.delete() }
            file.delete()
            state.value = Model()
        }
        Widgets.refresh(app)
    }

    fun createProfile(name: String, username: String, bio: String) {
        val clean = username.lowercase().filter { it.isLetterOrDigit() || it == '_' }.take(16)
        require(name.isNotBlank()) { "Add your name." }
        require(clean.length >= 3) { "Username needs at least 3 letters." }
        update(widgets = false) {
            it.copy(
                profile = Profile(
                    name = name.trim().take(40),
                    username = clean,
                    bio = bio.trim().take(160),
                    code = inviteCode(),
                    avatar = null,
                    notifications = true,
                    light = false,
                    discoverable = true,
                    requestsOpen = true,
                ),
            )
        }
    }

    fun saveProfile(name: String, username: String, bio: String) {
        val current = state.value.profile ?: return
        val clean = username.lowercase().filter { it.isLetterOrDigit() || it == '_' }.take(16)
        require(name.isNotBlank()) { "Add your name." }
        require(clean.length >= 3) { "Username needs at least 3 letters." }
        update(widgets = false) {
            it.copy(profile = current.copy(name = name.trim().take(40), username = clean, bio = bio.trim().take(160)))
        }
    }

    fun setAvatar(path: String) {
        val current = state.value.profile ?: return
        update(widgets = false) { it.copy(profile = current.copy(avatar = path)) }
    }

    fun setNotifications(on: Boolean) = update(widgets = false) { m ->
        m.copy(profile = m.profile?.copy(notifications = on))
    }

    fun setLight(on: Boolean) = update(widgets = false) { m ->
        m.copy(profile = m.profile?.copy(light = on))
    }

    fun setDiscoverable(on: Boolean) = update(widgets = false) { m ->
        m.copy(profile = m.profile?.copy(discoverable = on))
    }

    fun setRequestsOpen(on: Boolean) = update(widgets = false) { m ->
        m.copy(profile = m.profile?.copy(requestsOpen = on))
    }

    fun setWidgetChrome(names: Boolean, fit: Boolean) = update {
        it.copy(widgetNames = names, widgetFit = fit)
    }

    fun setWidgetFriend(widgetId: Int, friendId: String?) = update {
        val slots = it.widgets.filter { slot -> slot.id != widgetId } + WidgetSlot(widgetId, friendId)
        it.copy(widgets = slots)
    }

    fun removeWidget(widgetId: Int) = update(widgets = false) {
        it.copy(widgets = it.widgets.filter { slot -> slot.id != widgetId })
    }

    fun addSampleCircle(): String {
        if (state.value.friends.any { it.sample }) return "The sample circle is already here."
        val defs = listOf(
            Triple("maya", "Maya", "The cafe light is doing its thing."),
            Triple("omar", "Omar", "Dusk from the walk home."),
            Triple("lina", "Lina", "Window, just now."),
        )
        update { start ->
            var cursor = start.assetCursor
            val friends = start.friends.toMutableList()
            val moments = start.moments.toMutableList()
            val messages = start.messages.toMutableList()
            defs.forEachIndexed { index, (id, name, caption) ->
                val path = copyAsset(ASSETS[cursor % ASSETS.size])
                cursor += 1
                friends += Friend(id, name, id, sample = true, unread = true)
                moments += Moment(nid(), id, path, caption, System.currentTimeMillis() - (index + 1) * 3_600_000L, "")
                messages += Msg(nid(), id, false, "Hey, it's $name.", null, System.currentTimeMillis() - 86_400_000L, false)
            }
            val note = Note(nid(), "Your circle is here", "Maya, Omar, and Lina sent a photo.", System.currentTimeMillis(), "home", false)
            start.copy(
                friends = friends,
                moments = moments,
                messages = messages,
                notes = listOf(note) + start.notes,
                assetCursor = cursor,
            )
        }
        return "Maya, Omar, and Lina are in."
    }

    // ── remote actions ───────────────────────────────────────────────────────

    /**
     * Connection requests go through the shared backend: the other person has
     * to accept on their own account. Nothing is invented locally.
     */
    fun addByCode(raw: String): String {
        val code = raw.trim()
        val me = state.value.profile ?: return "Create your profile first."
        if (code.equals(me.code, true)) return "That's your code."
        if (code.length < 3) return "That code is too short."
        scope.launch { sendRequestFor(code) }
        return "Sending…"
    }

    fun addCustom(name: String, username: String): String {
        val clean = username.lowercase().filter { it.isLetterOrDigit() || it == '_' }.take(16)
        if (name.isBlank() || clean.length < 3) return "Add a name and a username."
        scope.launch { sendRequestFor(clean) }
        return "Sending…"
    }

    private suspend fun sendRequestFor(code: String) {
        val reply = api.requestFriend(code)
        if (!reply.ok) {
            note("Couldn't send that request", reply.message() ?: "Try again.", false)
            return
        }
        note("Request sent", "They'll appear here once they accept.", false)
        sync()
    }

    fun acceptRequest(requestId: Int) {
        scope.launch {
            val reply = api.respondRequest(requestId, accept = true)
            if (reply.ok) sync() else note("Couldn't accept", reply.message() ?: "Try again.", false)
        }
    }

    fun declineRequest(requestId: Int) {
        scope.launch { api.respondRequest(requestId, accept = false) }
    }

    /** Pull everything this account is allowed to see, and cache it for offline use. */
    suspend fun sync(): String? = withContext(Dispatchers.IO) {
        if (!session.signedIn) return@withContext "Sign in first."
        val reply = api.sync(0)
        val body = reply.body
        if (!reply.ok || body == null) {
            return@withContext reply.message() ?: "Couldn't reach Emigo."
        }
        val meBlock = body.optJSONObject("me") ?: return@withContext "Unexpected server reply."
        val user = meBlock.optJSONObject("user")
        val settings = meBlock.optJSONObject("settings")
        val selfId = user?.optString("id").orEmpty().ifBlank { session.userId ?: "me" }

        val threads = body.optJSONArray("threads").objects()
        val unread = threads.associate { it.optString("friendId") to it.optInt("unread") }

        val friends = body.optJSONArray("friends").objects().map { row ->
            val id = row.optString("userId")
            Friend(
                id = id,
                name = row.optString("displayName"),
                username = row.optString("username"),
                sample = false,
                unread = (unread[id] ?: 0) > 0,
            )
        }

        val moments = body.optJSONArray("moments").objects().mapNotNull { row ->
            momentFrom(row, selfId)
        }

        // Messages for the most recent conversations, so chats work offline.
        val loaded = mutableListOf<Msg>()
        threads.sortedByDescending { it.optString("lastAt") }.take(8).forEach { thread ->
            val friendId = thread.optString("friendId")
            val replyMessages = api.messages(friendId, 40)
            replyMessages.arr("items")?.objects()?.forEach { row ->
                loaded += Msg(
                    id = row.optString("clientId").ifBlank { "s${row.optInt("id")}" },
                    friendId = friendId,
                    mine = row.optBoolean("mine"),
                    text = row.optString("body"),
                    image = row.optString("imageData").ifBlank { null }?.let { it },
                    at = parseTime(row.optString("createdAt")),
                    read = !row.optString("readAt").isBlank(),
                )
            }
        }

        val pulseRows = body.optJSONArray("pulses").objects()
        val pulses = pulseRows.map { row ->
            Note(
                id = "pulse-${row.optInt("id")}",
                title = row.optString("fromName"),
                body = row.optString("kind").replace('_', ' '),
                at = parseTime(row.optString("createdAt")),
                href = "pulses",
                read = row.optBoolean("seen"),
            )
        }
        val received = pulseRows.mapNotNull { row ->
            val id = row.optInt("id")
            if (id <= 0) return@mapNotNull null
            Pulse(
                id = id,
                fromUserId = row.optString("fromUserId"),
                fromName = row.optString("fromName"),
                kind = row.optString("kind"),
                note = row.optString("note"),
                at = parseTime(row.optString("createdAt")),
                seen = row.optBoolean("seen"),
            )
        }

        // The sync payload has no mood, so read my own (one small request).
        val myMood = api.myMood()
        val ownKey = if (myMood.ok) myMood.body?.optString("mood").orEmpty().ifBlank { null } else state.value.mood
        val ownNote = if (myMood.ok) myMood.body?.optString("note").orEmpty() else state.value.moodNote
        val ownAt = if (myMood.ok && ownKey != null) parseTime(myMood.body?.optString("updatedAt").orEmpty()) else state.value.moodAt

        val profile = Profile(
            name = user?.optString("displayName").orEmpty(),
            username = user?.optString("username").orEmpty(),
            bio = user?.optString("bio").orEmpty(),
            code = user?.optString("inviteCode").orEmpty(),
            avatar = null,
            notifications = settings?.optBoolean("notifications", true) ?: true,
            light = state.value.profile?.light ?: false,
            discoverable = user?.optBoolean("discoverable", true) ?: true,
            requestsOpen = (user?.optString("requestsMode") ?: "everyone") == "everyone",
        )

        val pairing = pairingFrom(body.optJSONObject("pair"))

        update { m ->
            m.copy(
                profile = profile,
                friends = friends,
                moments = moments,
                messages = loaded,
                pair = pairing,
                notes = pulses + m.notes.filterNot { it.id.startsWith("pulse-") },
                mood = ownKey,
                moodNote = ownNote,
                moodAt = ownAt,
                pulses = received.sortedByDescending { it.at },
            )
        }
        null
    }

    private suspend fun momentFrom(row: org.json.JSONObject, selfId: String): Moment? {
        val id = row.optInt("id")
        if (id <= 0) return null
        val mediaUrl = row.optString("mediaUrl")
        val inline = row.optString("imageData")
        val path = when {
            mediaUrl.isNotBlank() -> mediaBytesToFile(mediaUrl, "m$id")
            inline.startsWith("data:image") -> base64ToFile(inline, "m$id")
            else -> null
        } ?: return null
        return Moment(
            id = "m$id",
            authorId = row.optString("authorId"),
            path = path,
            caption = row.optString("caption"),
            at = parseTime(row.optString("createdAt")),
            reaction = "",
        )
    }

    private suspend fun mediaBytesToFile(mediaUrl: String, name: String): String? {
        val target = File(media, "$name.jpg")
        val bytes = api.mediaBytes(mediaUrl) ?: return null
        return try {
            FileOutputStream(target).use { it.write(bytes) }
            target.absolutePath
        } catch (_: Exception) {
            null
        }
    }

    private fun base64ToFile(dataUrl: String, name: String): String? {
        return try {
            val payload = dataUrl.substringAfter(",")
            val bytes = android.util.Base64.decode(payload, android.util.Base64.DEFAULT)
            val target = File(media, "$name.jpg")
            FileOutputStream(target).use { it.write(bytes) }
            target.absolutePath
        } catch (_: Exception) {
            null
        }
    }

    // ── moods + pulses ───────────────────────────────────────────────────────

    /** Publish this account's mood. Friends (and only friends) can read it. */
    fun publishMood(mood: String, noteText: String, minutes: Int): String {
        val clean = noteText.trim().take(120)
        val before = state.value
        update(widgets = false) { m ->
            m.copy(mood = mood, moodNote = clean, moodAt = System.currentTimeMillis())
        }
        scope.launch {
            val reply = api.setMood(mood, clean, minutes)
            if (reply.ok) {
                loadMoods()
            } else {
                // Put the old mood back rather than showing something unsent.
                update(widgets = false) { m ->
                    m.copy(mood = before.mood, moodNote = before.moodNote, moodAt = before.moodAt)
                }
                note("Mood not shared", reply.message() ?: "Try again.", false)
            }
        }
        return "Mood shared."
    }

    fun clearMood() {
        update(widgets = false) { m -> m.copy(mood = null, moodNote = "", moodAt = 0L) }
        scope.launch { api.setMood("clear", "", 0) }
    }

    /** Send one of the ten interactions to a friend. */
    fun sendPulse(friendId: String, kind: String, noteText: String = ""): String {
        val friend = state.value.friend(friendId) ?: return "Pick a friend first."
        val clean = noteText.trim().take(80)
        scope.launch {
            val reply = api.sendPulse(friendId, kind, clean)
            if (reply.ok) {
                note("Sent to ${friend.name}", pulseLabel(kind), false)
                loadPulses()
            } else {
                note("Couldn't send that", reply.message() ?: "Try again.", false)
            }
        }
        return "Sending…"
    }

    /** Pull my mood plus the mood of each friend this account can see. */
    suspend fun loadMoods(): String? = withContext(Dispatchers.IO) {
        if (!session.signedIn) return@withContext "Sign in first."
        val mine = api.myMood()
        if (mine.status == 0) return@withContext mine.message() ?: "Couldn't reach Emigo."
        val ownKey = mine.body?.optString("mood").orEmpty().ifBlank { null }
        val ownNote = mine.body?.optString("note").orEmpty()
        val ownAt = parseTime(mine.body?.optString("updatedAt").orEmpty())

        val rows = state.value.friends.take(20).mapNotNull { friend ->
            val reply = api.mood(friend.id)
            val key = reply.body?.optString("mood").orEmpty().ifBlank { null } ?: return@mapNotNull null
            Mood(
                userId = friend.id,
                name = friend.name,
                mood = key,
                note = reply.body?.optString("note").orEmpty(),
                at = parseTime(reply.body?.optString("updatedAt").orEmpty()),
            )
        }
        update(widgets = false) { m ->
            m.copy(
                mood = ownKey,
                moodNote = ownNote,
                moodAt = if (ownKey == null) 0L else ownAt,
                friendMoods = rows,
            )
        }
        null
    }

    /** Pull this account's received interactions. */
    suspend fun loadPulses(): String? = withContext(Dispatchers.IO) {
        if (!session.signedIn) return@withContext "Sign in first."
        val reply = api.pulses(0)
        if (!reply.ok) return@withContext reply.message() ?: "Couldn't load interactions."
        val rows = reply.arr("items").objects().mapNotNull { row ->
            val id = row.optInt("id")
            if (id <= 0) return@mapNotNull null
            Pulse(
                id = id,
                fromUserId = row.optString("fromUserId"),
                fromName = row.optString("fromName"),
                kind = row.optString("kind"),
                note = row.optString("note"),
                at = parseTime(row.optString("createdAt")),
                seen = row.optBoolean("seen"),
            )
        }
        update(widgets = false) { m -> m.copy(pulses = rows.sortedByDescending { it.at }) }
        null
    }

    /** Fire-and-forget refreshers for the two screens. */
    fun refreshMoods() {
        scope.launch { loadMoods() }
    }

    fun refreshPulses() {
        scope.launch { loadPulses() }
    }

    // ── the two-person connection ────────────────────────────────────────────

    /** Pull the pairing state: active link, waiting request, invite code. */
    suspend fun loadPair(): String? = withContext(Dispatchers.IO) {
        if (!session.signedIn) return@withContext "Sign in first."
        val reply = api.pair()
        if (!reply.ok) return@withContext reply.message() ?: "Couldn't reach Emigo."
        val pairing = pairingFrom(reply.body)
        update(widgets = false) { m -> m.copy(pair = pairing) }
        null
    }

    fun refreshPair() {
        scope.launch { loadPair() }
    }

    /** Mint a single-use code. Only sharing it invites anyone; nothing connects yet. */
    fun createPairInvite() {
        scope.launch {
            val reply = api.pairInvite()
            if (reply.ok) {
                loadPair()
                note("Pairing code ready", "Share it with your person. It works once.", true)
            } else {
                note("Couldn't create a code", reply.message() ?: "Try again.", false)
            }
        }
    }

    /** Redeem their code into a request they still have to accept. */
    fun requestPair(code: String) {
        val clean = code.trim().uppercase().take(16)
        if (clean.length < 4) {
            note("Code too short", "Enter the pairing code you were given.", false)
            return
        }
        scope.launch {
            val reply = api.requestPair(clean)
            if (reply.ok) {
                loadPair()
                note("Request sent", "They decide whether to accept.", true)
            } else {
                note("Couldn't send that", reply.message() ?: "Try again.", false)
            }
        }
    }

    fun answerPair(id: Int, accept: Boolean) {
        if (id <= 0) return
        scope.launch {
            val reply = api.answerPair(id, accept)
            if (reply.ok) {
                loadPair()
                note(if (accept) "You're connected" else "Request declined", "", true)
            } else {
                note("Couldn't do that", reply.message() ?: "Try again.", false)
            }
        }
    }

    fun cancelPair(id: Int) {
        if (id <= 0) return
        scope.launch {
            val reply = api.cancelPair(id)
            if (reply.ok) loadPair()
            else note("Couldn't cancel", reply.message() ?: "Try again.", false)
        }
    }

    fun savePair(nickname: String, relationship: String) {
        scope.launch {
            val reply = api.savePair(nickname.trim().take(40), relationship.trim().take(60))
            if (reply.ok) loadPair()
            else note("Couldn't save", reply.message() ?: "Try again.", false)
        }
    }

    /** Voluntary disconnection. The server also revokes shared access. */
    fun disconnectPair() {
        scope.launch {
            val reply = api.disconnectPair()
            if (reply.ok) {
                together.value = null
                togetherIssue.value = null
                loadPair()
                sync()
                note("Disconnected", "Your own photos and messages are still yours.", true)
            } else {
                note("Couldn't disconnect", reply.message() ?: "Try again.", false)
            }
        }
    }

    /** The shared dashboard, loaded from `/api/v1/together`. Server truth, re-read on every action. */
    val together = MutableStateFlow<TogetherView?>(null)
    val togetherBusy = MutableStateFlow<String?>(null)
    val togetherIssue = MutableStateFlow<String?>(null)

    /**
     * Load the dashboard. The pairing and its scope are decided by the server;
     * a 409 `not_paired` reply simply leaves the section empty.
     */
    suspend fun refreshTogether(): String? = withContext(Dispatchers.IO) {
        if (!session.signedIn) return@withContext null
        val reply = api.together()
        if (!reply.ok || reply.body == null) {
            val message = reply.message() ?: "Couldn't open your shared space."
            togetherIssue.value = message
            return@withContext message
        }
        together.value = parseTogether(reply.body!!)
        togetherIssue.value = null
        null
    }

    /** Run one dashboard mutation; the server answers with the fresh, scoped state. */
    private fun togetherAction(key: String, block: suspend () -> ApiReply) {
        scope.launch {
            togetherBusy.value = key
            val reply = block()
            val body = reply.body
            if (reply.ok && body != null) {
                together.value = parseTogether(body)
                togetherIssue.value = null
            } else {
                togetherIssue.value = reply.message() ?: "That didn't save. Try again."
            }
            togetherBusy.value = null
        }
    }

    fun checkIn(mood: String, noteText: String) =
        togetherAction("checkin") { api.togetherCheckIn(mood, noteText.trim().take(140)) }

    fun addTogetherTask(title: String) {
        val clean = title.trim().take(80)
        if (clean.length < 2) {
            togetherIssue.value = "Give the to-do a name."
            return
        }
        togetherAction("add-task") { api.togetherAddTask(clean) }
    }

    fun setTogetherTask(id: Int, done: Boolean) = togetherAction("task-$id") {
        api.togetherSetTask(id, done)
    }

    fun removeTogetherTask(id: Int) = togetherAction("del-$id") { api.togetherRemoveTask(id) }

    fun saveTogetherDates(
        meetingAt: String?,
        meetingTitle: String,
        occasionAt: String?,
        occasionTitle: String,
    ) = togetherAction("dates") {
        api.togetherSaveDates(meetingAt, meetingTitle.take(60), occasionAt, occasionTitle.take(60))
    }

    fun answerTogether(text: String) {
        val clean = text.trim().take(280)
        if (clean.isEmpty()) {
            togetherIssue.value = "Write a line before saving."
            return
        }
        togetherAction("answer") { api.togetherAnswer(clean) }
    }

    private fun note(title: String, body: String, read: Boolean) {
        update(widgets = false) { m ->
            m.copy(
                notes = listOf(Note(nid(), title, body, System.currentTimeMillis(), "home", read)) + m.notes,
            )
        }
    }

    /** Sign out: clear the session, the cached data and the widget photos. */
    fun signOut() {
        scope.launch { api.signOut() }
        session.clear()
        together.value = null
        togetherIssue.value = null
        reset()
    }

    fun unfriend(id: String) {
        val name = state.value.friend(id)?.name ?: "Friend"
        update { m ->
            m.copy(
                friends = m.friends.filter { it.id != id },
                moments = m.moments.filter { it.authorId != id },
                messages = m.messages.filter { it.friendId != id },
                asks = m.asks.filter { it.friendId != id },
                polls = m.polls.filter { it.friendId != id },
                togethers = m.togethers.filter { it.friendId != id },
            )
        }
        Notifier.show(app, "Removed $name", "Their photos left your widget.", "home", "", "")
    }

    fun block(id: String) {
        val friend = state.value.friend(id) ?: return
        update { m ->
            m.copy(
                friends = m.friends.filter { it.id != id },
                moments = m.moments.filter { it.authorId != id },
                messages = m.messages.filter { it.friendId != id },
                asks = m.asks.filter { it.friendId != id },
                polls = m.polls.filter { it.friendId != id },
                togethers = m.togethers.filter { it.friendId != id },
                blocked = listOf(Blocked(friend.id, friend.name, friend.username)) + m.blocked.filter { it.id != id },
            )
        }
    }

    fun unblock(id: String) = update(widgets = false) { m ->
        m.copy(blocked = m.blocked.filter { it.id != id })
    }

    fun importBytes(bytes: ByteArray): String = saveBitmap(decodePhoto(bytes))

    fun saveBitmap(bitmap: Bitmap): String {
        val file = File(media, "${nid()}.jpg")
        FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }
        if (!bitmap.isRecycled) bitmap.recycle()
        return file.absolutePath
    }

    fun shareIncoming(path: String, friendId: String, caption: String): String {
        val friend = state.value.friend(friendId) ?: return ""
        val id = nid()
        update { m ->
            m.copy(
                moments = listOf(Moment(id, friendId, path, caption, System.currentTimeMillis(), "")) + m.moments,
                friends = m.friends.map { if (it.id == friendId) it.copy(unread = true) else it },
                notes = listOf(
                    Note(nid(), "${friend.name} shared a photo", caption.ifBlank { "New moment" }, System.currentTimeMillis(), "moment:$id", false),
                ) + m.notes,
            )
        }
        notifyPhoto(friend.name, caption, id)
        return id
    }

    fun sendPhoto(path: String, friendIds: List<String>, caption: String) {
        if (friendIds.isEmpty()) return
        update(widgets = false) { m ->
            val moment = Moment(nid(), "me", path, caption, System.currentTimeMillis(), "")
            val lines = friendIds.map { friendId ->
                Msg(nid(), friendId, true, caption.ifBlank { "Sent a photo" }, path, System.currentTimeMillis(), true)
            }
            m.copy(moments = listOf(moment) + m.moments, messages = lines + m.messages)
        }
    }

    fun saveMemory(path: String, caption: String) {
        update(widgets = false) { m ->
            m.copy(memories = listOf(Memory(nid(), path, caption, System.currentTimeMillis())) + m.memories)
        }
    }

    fun deleteMemory(id: String) = update(widgets = false) { m ->
        m.copy(memories = m.memories.filter { it.id != id })
    }

    fun deleteMoment(id: String) = update { m ->
        m.copy(moments = m.moments.filter { it.id != id })
    }

    fun react(id: String) = update(widgets = false) { m ->
        m.copy(moments = m.moments.map { if (it.id == id) it.copy(reaction = if (it.reaction.isBlank()) "♥" else "") else it })
    }

    fun markFriendRead(id: String) = update(widgets = false) { m ->
        m.copy(friends = m.friends.map { if (it.id == id) it.copy(unread = false) else it })
    }

    fun sendChat(friendId: String, text: String) {
        val clean = text.trim().take(500)
        if (clean.isEmpty()) return
        val clientId = nid()
        // Optimistic local copy with a client id, so a retry cannot duplicate it.
        update(widgets = false) { m ->
            m.copy(messages = listOf(Msg(clientId, friendId, true, clean, null, System.currentTimeMillis(), false)) + m.messages)
        }
        scope.launch {
            val reply = api.sendMessage(friendId, clean, clientId)
            if (reply.ok) {
                update(widgets = false) { m ->
                    m.copy(messages = m.messages.map { if (it.id == clientId) it.copy(read = true) else it })
                }
            } else {
                note("Message not sent", reply.message() ?: "It will retry when you reconnect.", false)
            }
        }
    }

    fun sendChatImage(friendId: String, path: String) {
        update(widgets = false) { m ->
            m.copy(messages = listOf(Msg(nid(), friendId, true, "", path, System.currentTimeMillis(), true)) + m.messages)
        }
    }

    fun markThreadRead(friendId: String) = update(widgets = false) { m ->
        m.copy(messages = m.messages.map { if (it.friendId == friendId) it.copy(read = true) else it })
    }

    fun sampleReply(friendId: String) {
        val friend = state.value.friend(friendId) ?: return
        if (!friend.sample) return
        update(widgets = false) { m ->
            m.copy(
                messages = listOf(Msg(nid(), friendId, false, "Got it.", null, System.currentTimeMillis(), false)) + m.messages,
            )
        }
        if (state.value.profile?.notifications != false) {
            Notifier.show(app, friend.name, "Got it.", "thread", "friendId", friendId)
        }
    }

    fun sendAsk(friendId: String, prompt: String): String {
        val id = nid()
        update(widgets = false) { m ->
            m.copy(asks = listOf(Ask(id, friendId, prompt.trim().take(180), null, System.currentTimeMillis())) + m.asks)
        }
        return id
    }

    fun fulfillAsk(id: String) {
        val ask = state.value.asks.find { it.id == id } ?: return
        if (ask.photo != null) return
        val friend = state.value.friend(ask.friendId) ?: return
        if (!friend.sample) return
        val path = takeAsset()
        val momentId = nid()
        update { m ->
            m.copy(
                asks = m.asks.map { if (it.id == id) it.copy(photo = path) else it },
                moments = listOf(Moment(momentId, friend.id, path, ask.prompt, System.currentTimeMillis(), "")) + m.moments,
                friends = m.friends.map { if (it.id == friend.id) it.copy(unread = true) else it },
                notes = listOf(Note(nid(), "${friend.name} sent a photo", ask.prompt, System.currentTimeMillis(), "moment:$momentId", false)) + m.notes,
            )
        }
        notifyPhoto(friend.name, ask.prompt, momentId)
    }

    fun sendPing(friendId: String) {
        val friend = state.value.friend(friendId) ?: return
        update(widgets = false) { m ->
            m.copy(
                messages = listOf(Msg(nid(), friendId, true, "Ping", null, System.currentTimeMillis(), true)) + m.messages,
                notes = listOf(Note(nid(), "You pinged ${friend.name}", "A small nudge.", System.currentTimeMillis(), "thread:$friendId", true)) + m.notes,
            )
        }
    }

    fun pong(friendId: String) {
        val friend = state.value.friend(friendId) ?: return
        if (!friend.sample) return
        update(widgets = false) { m ->
            m.copy(
                messages = listOf(Msg(nid(), friendId, false, "Pinged you.", null, System.currentTimeMillis(), false)) + m.messages,
                notes = listOf(Note(nid(), "${friend.name} pinged you", "Tap to open the chat.", System.currentTimeMillis(), "thread:$friendId", false)) + m.notes,
            )
        }
        if (state.value.profile?.notifications != false) {
            Notifier.show(app, friend.name, "Pinged you.", "thread", "friendId", friendId)
        }
    }

    fun sendPoll(friendId: String, a: String, b: String): String {
        val id = nid()
        update(widgets = false) { m ->
            m.copy(polls = listOf(Poll(id, friendId, a.trim().take(40), b.trim().take(40), null, System.currentTimeMillis())) + m.polls)
        }
        return id
    }

    fun fulfillPoll(id: String) {
        val poll = state.value.polls.find { it.id == id } ?: return
        if (poll.theirs != null) return
        val friend = state.value.friend(poll.friendId) ?: return
        if (!friend.sample) return
        val pick = if ((poll.a.length + poll.b.length) % 2 == 0) "a" else "b"
        val label = if (pick == "a") poll.a else poll.b
        update(widgets = false) { m ->
            m.copy(
                polls = m.polls.map { if (it.id == id) it.copy(theirs = pick) else it },
                notes = listOf(Note(nid(), "${friend.name} picked", label, System.currentTimeMillis(), "poll:$id", false)) + m.notes,
            )
        }
        if (state.value.profile?.notifications != false) {
            Notifier.show(app, friend.name, "Picked $label", "poll", "pollId", id)
        }
    }

    fun startTogether(friendId: String): String {
        val existing = state.value.togethers.find { it.friendId == friendId && it.mine == null }
        if (existing != null) return existing.id
        val friend = state.value.friend(friendId) ?: return ""
        val id = nid()
        val theirs = if (friend.sample) takeAsset() else null
        update(widgets = false) { m ->
            m.copy(togethers = listOf(Together(id, friendId, null, theirs, System.currentTimeMillis())) + m.togethers)
        }
        return id
    }

    fun completeTogether(id: String, path: String) {
        val item = state.value.togethers.find { it.id == id } ?: return
        val friend = state.value.friend(item.friendId)
        update { m ->
            val moments = m.moments.toMutableList()
            var notes = m.notes
            item.theirs?.let { theirs ->
                val momentId = nid()
                moments.add(0, Moment(momentId, item.friendId, theirs, "Together", System.currentTimeMillis(), ""))
                notes = listOf(Note(nid(), "Together with ${friend?.name ?: "them"}", "Both photos are in.", System.currentTimeMillis(), "together:$id", false)) + notes
            }
            m.copy(
                togethers = m.togethers.map { if (it.id == id) it.copy(mine = path) else it },
                moments = moments,
                friends = m.friends.map { if (it.id == item.friendId) it.copy(unread = true) else it },
                notes = notes,
            )
        }
    }

    fun cancelTogether(id: String) = update { m ->
        m.copy(togethers = m.togethers.filter { it.id != id })
    }

    fun saveDoodle(bitmap: Bitmap, friendId: String): String {
        val path = saveBitmap(bitmap)
        return shareIncoming(path, friendId, "Doodle")
    }

    fun receiveNextSample(): String {
        val samples = state.value.friends.filter { it.sample }
        if (samples.isEmpty()) return "Add the sample circle first."
        val friend = samples.minByOrNull { friend ->
            state.value.latestFrom(friend.id)?.at ?: 0L
        } ?: return "Add the sample circle first."
        val path = takeAsset()
        val id = shareIncoming(path, friend.id, "A new moment")
        return if (id.isBlank()) "Couldn't update." else "${friend.name} shared a new photo."
    }

    fun readNotes() = update(widgets = false) { m -> m.copy(notes = m.notes.map { it.copy(read = true) }) }

    fun addFeedback(text: String) {
        val clean = text.trim().take(500)
        if (clean.isEmpty()) return
        update(widgets = false) { it.copy(feedback = listOf(clean) + it.feedback) }
    }

    fun release(path: String) {
        synchronized(this) {
            if (path !in referenced(state.value)) File(path).delete()
        }
    }

    fun exportJson(): String {
        val m = state.value
        return JSONObject().apply {
            put("profile", m.profile?.let { profileJson(it) } ?: JSONObject.NULL)
            put("friends", JSONArray(m.friends.map { friendJson(it) }))
            put("moments", JSONArray(m.moments.map { JSONObject().put("author", it.authorId).put("caption", it.caption).put("at", it.at) }))
            put("memories", m.memories.size)
            put("note", "Photos stay on this phone and are not included.")
        }.toString(2)
    }

    private fun notifyPhoto(name: String, caption: String, momentId: String) {
        if (state.value.profile?.notifications == false) return
        Notifier.show(app, name, caption.ifBlank { "Shared a photo" }, "moment", "momentId", momentId)
    }

    private fun takeAsset(): String {
        var path = ""
        update(widgets = false) { m ->
            path = copyAsset(ASSETS[m.assetCursor % ASSETS.size])
            m.copy(assetCursor = m.assetCursor + 1)
        }
        return path
    }

    private fun copyAsset(name: String): String {
        val out = File(media, "${nid()}.jpg")
        app.assets.open(name).use { input -> FileOutputStream(out).use { input.copyTo(it) } }
        return out.absolutePath
    }

    private fun referenced(m: Model): Set<String> {
        val paths = mutableSetOf<String>()
        m.profile?.avatar?.let(paths::add)
        m.moments.forEach { paths.add(it.path) }
        m.memories.forEach { paths.add(it.path) }
        m.messages.forEach { it.image?.let(paths::add) }
        m.asks.forEach { it.photo?.let(paths::add) }
        m.togethers.forEach {
            it.mine?.let(paths::add)
            it.theirs?.let(paths::add)
        }
        return paths
    }

    private fun readFile(): Model {
        if (!file.exists()) return Model()
        return try {
            parse(JSONObject(file.readText()))
        } catch (_: Exception) {
            Model()
        }
    }

    private fun write(model: Model) {
        file.writeText(dump(model).toString())
    }

    private fun dump(m: Model) = JSONObject().apply {
        put("v", 1)
        put("profile", m.profile?.let { profileJson(it) } ?: JSONObject.NULL)
        put("friends", JSONArray(m.friends.map { friendJson(it) }))
        put("moments", JSONArray(m.moments.map { momentJson(it) }))
        put("memories", JSONArray(m.memories.map { memoryJson(it) }))
        put("messages", JSONArray(m.messages.map { msgJson(it) }))
        put("notes", JSONArray(m.notes.map { noteJson(it) }))
        put("asks", JSONArray(m.asks.map { askJson(it) }))
        put("polls", JSONArray(m.polls.map { pollJson(it) }))
        put("togethers", JSONArray(m.togethers.map { togetherJson(it) }))
        put("blocked", JSONArray(m.blocked.map { JSONObject().put("id", it.id).put("name", it.name).put("username", it.username) }))
        put("mood", m.mood ?: "")
        put("moodNote", m.moodNote)
        put("moodAt", m.moodAt)
        put("pulses", JSONArray(m.pulses.map { pulseJson(it) }))
        put("pair", pairJson(m.pair))
        put("widgets", JSONArray(m.widgets.map { JSONObject().put("id", it.id).put("friendId", it.friendId ?: JSONObject.NULL) }))
        put("widgetNames", m.widgetNames)
        put("widgetFit", m.widgetFit)
        put("assetCursor", m.assetCursor)
        put("feedback", JSONArray(m.feedback))
    }

    private fun parse(json: JSONObject): Model {
        val profile = json.optJSONObject("profile")?.let {
            Profile(
                it.optString("name"),
                it.optString("username"),
                it.optString("bio"),
                it.optString("code"),
                it.optString("avatar").ifBlank { null },
                it.optBoolean("notifications", true),
                it.optBoolean("light", false),
                it.optBoolean("discoverable", true),
                it.optBoolean("requestsOpen", true),
            )
        }
        return Model(
            profile = profile,
            friends = json.optJSONArray("friends").objects().map {
                Friend(it.getString("id"), it.optString("name"), it.optString("username"), it.optBoolean("sample"), it.optBoolean("unread"))
            },
            moments = json.optJSONArray("moments").objects().map {
                Moment(it.getString("id"), it.optString("authorId"), it.optString("path"), it.optString("caption"), it.optLong("at"), it.optString("reaction"))
            },
            memories = json.optJSONArray("memories").objects().map {
                Memory(it.getString("id"), it.optString("path"), it.optString("caption"), it.optLong("at"))
            },
            messages = json.optJSONArray("messages").objects().map {
                Msg(it.getString("id"), it.optString("friendId"), it.optBoolean("mine"), it.optString("text"), it.optString("image").ifBlank { null }, it.optLong("at"), it.optBoolean("read"))
            },
            notes = json.optJSONArray("notes").objects().map {
                Note(it.getString("id"), it.optString("title"), it.optString("body"), it.optLong("at"), it.optString("href"), it.optBoolean("read"))
            },
            asks = json.optJSONArray("asks").objects().map {
                Ask(it.getString("id"), it.optString("friendId"), it.optString("prompt"), it.optString("photo").ifBlank { null }, it.optLong("at"))
            },
            polls = json.optJSONArray("polls").objects().map {
                Poll(it.getString("id"), it.optString("friendId"), it.optString("a"), it.optString("b"), it.optString("theirs").ifBlank { null }, it.optLong("at"))
            },
            togethers = json.optJSONArray("togethers").objects().map {
                Together(it.getString("id"), it.optString("friendId"), it.optString("mine").ifBlank { null }, it.optString("theirs").ifBlank { null }, it.optLong("at"))
            },
            blocked = json.optJSONArray("blocked").objects().map {
                Blocked(it.optString("id"), it.optString("name"), it.optString("username"))
            },
            mood = json.optString("mood").ifBlank { null },
            moodNote = json.optString("moodNote"),
            moodAt = json.optLong("moodAt"),
            pair = pairingFrom(json.optJSONObject("pair")),
            pulses = json.optJSONArray("pulses").objects().map {
                Pulse(
                    it.optInt("id"),
                    it.optString("fromUserId"),
                    it.optString("fromName"),
                    it.optString("kind"),
                    it.optString("note"),
                    it.optLong("at"),
                    it.optBoolean("seen"),
                )
            },
            widgets = json.optJSONArray("widgets").objects().map {
                WidgetSlot(it.optInt("id"), it.optString("friendId").ifBlank { null })
            },
            widgetNames = json.optBoolean("widgetNames", true),
            widgetFit = json.optBoolean("widgetFit", false),
            assetCursor = json.optInt("assetCursor"),
            feedback = json.optJSONArray("feedback")?.let { array -> List(array.length()) { array.optString(it) } } ?: emptyList(),
        )
    }
}

private fun profileJson(p: Profile) = JSONObject()
    .put("name", p.name)
    .put("username", p.username)
    .put("bio", p.bio)
    .put("code", p.code)
    .put("avatar", p.avatar ?: "")
    .put("notifications", p.notifications)
    .put("light", p.light)
    .put("discoverable", p.discoverable)
    .put("requestsOpen", p.requestsOpen)

private fun friendJson(f: Friend) = JSONObject()
    .put("id", f.id).put("name", f.name).put("username", f.username).put("sample", f.sample).put("unread", f.unread)

private fun momentJson(m: Moment) = JSONObject()
    .put("id", m.id).put("authorId", m.authorId).put("path", m.path).put("caption", m.caption).put("at", m.at).put("reaction", m.reaction)

private fun memoryJson(m: Memory) = JSONObject()
    .put("id", m.id).put("path", m.path).put("caption", m.caption).put("at", m.at)

private fun msgJson(m: Msg) = JSONObject()
    .put("id", m.id).put("friendId", m.friendId).put("mine", m.mine).put("text", m.text).put("image", m.image ?: "").put("at", m.at).put("read", m.read)

private fun noteJson(n: Note) = JSONObject()
    .put("id", n.id).put("title", n.title).put("body", n.body).put("at", n.at).put("href", n.href).put("read", n.read)

private fun askJson(a: Ask) = JSONObject()
    .put("id", a.id).put("friendId", a.friendId).put("prompt", a.prompt).put("photo", a.photo ?: "").put("at", a.at)

private fun pulseJson(p: Pulse) = JSONObject()
    .put("id", p.id).put("fromUserId", p.fromUserId).put("fromName", p.fromName)
    .put("kind", p.kind).put("note", p.note).put("at", p.at).put("seen", p.seen)

private fun pollJson(p: Poll) = JSONObject()
    .put("id", p.id).put("friendId", p.friendId).put("a", p.a).put("b", p.b).put("theirs", p.theirs ?: "").put("at", p.at)

private fun togetherJson(t: Together) = JSONObject()
    .put("id", t.id).put("friendId", t.friendId).put("mine", t.mine ?: "").put("theirs", t.theirs ?: "").put("at", t.at)

private fun JSONArray?.objects(): List<JSONObject> {
    if (this == null) return emptyList()
    return List(length()) { index -> optJSONObject(index) }.filterNotNull()
}

/** Map `/api/v1/pair` (and the `pair` block of `/sync`) into the cache model. */
private fun pairingFrom(json: JSONObject?): Pairing {
    if (json == null) return Pairing()
    val link = json.optJSONObject("link")
    val invite = json.optJSONObject("invite")
    val partner = link?.optJSONObject("partner")?.let {
        Partner(
            id = it.optString("userId"),
            name = it.optString("displayName"),
            nickname = it.optString("nickname"),
            nicknameForMe = it.optString("nicknameForMe"),
            mood = it.optString("mood").ifBlank { null },
            moodNote = it.optString("moodNote"),
        )
    }
    return Pairing(
        linkId = link?.optInt("id") ?: 0,
        direction = link?.optString("direction").orEmpty(),
        since = link?.optString("since").orEmpty(),
        days = link?.optInt("daysTogether") ?: 0,
        relationship = link?.optString("relationshipName").orEmpty(),
        partner = partner,
        createdAt = if (link == null) 0L else parseTime(link.optString("createdAt")),
        policy = json.optString("policy"),
        inviteCode = invite?.optString("code").orEmpty(),
        inviteUntil = if (invite == null) 0L else parseTime(invite.optString("expiresAt")),
    )
}

private fun pairJson(p: Pairing) = JSONObject().apply {
    put("linkId", p.linkId)
    put("direction", p.direction)
    put("since", p.since)
    put("days", p.days)
    put("relationship", p.relationship)
    put("createdAt", p.createdAt)
    put("policy", p.policy)
    put("inviteCode", p.inviteCode)
    put("inviteUntil", p.inviteUntil)
    put(
        "partner",
        p.partner?.let {
            JSONObject()
                .put("id", it.id)
                .put("name", it.name)
                .put("nickname", it.nickname)
                .put("nicknameForMe", it.nicknameForMe)
                .put("mood", it.mood ?: "")
                .put("moodNote", it.moodNote)
        } ?: JSONObject.NULL,
    )
}

private fun nid() = UUID.randomUUID().toString()

private fun inviteCode(): String {
    val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return List(6) { alphabet[kotlin.random.Random.nextInt(alphabet.length)] }.joinToString("")
}

fun decodePhoto(bytes: ByteArray): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    var sample = 1
    while (bounds.outWidth / sample > 3200 || bounds.outHeight / sample > 3200) sample *= 2
    val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
        ?: error("That image could not be opened.")
    val rotated = rotateExif(raw, bytes)
    val maxSide = 1600
    val largest = maxOf(rotated.width, rotated.height)
    if (largest <= maxSide) return rotated
    val scale = maxSide.toFloat() / largest
    val scaled = Bitmap.createScaledBitmap(rotated, (rotated.width * scale).toInt().coerceAtLeast(1), (rotated.height * scale).toInt().coerceAtLeast(1), true)
    if (scaled != rotated) rotated.recycle()
    return scaled
}

private fun rotateExif(bitmap: Bitmap, bytes: ByteArray): Bitmap {
    val orientation = ExifInterface(ByteArrayInputStream(bytes)).getAttributeInt(
        ExifInterface.TAG_ORIENTATION,
        ExifInterface.ORIENTATION_NORMAL,
    )
    val degrees = when (orientation) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
        else -> 0f
    }
    if (degrees == 0f) return bitmap
    val matrix = Matrix().apply { postRotate(degrees) }
    val out = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
    if (out != bitmap) bitmap.recycle()
    return out
}
