package app.emigo

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

const val DEFAULT_BASE_URL = "https://emigo-staging.sabithsalim22.workers.dev"

fun serverOrigin(value: String): String? {
    val url = value.trim().toHttpUrlOrNull() ?: return null
    val localDebug = BuildConfig.DEBUG && url.host in setOf("10.0.2.2", "127.0.0.1", "localhost")
    if ((!url.isHttps && !localDebug) || url.username.isNotEmpty() || url.password.isNotEmpty() ||
        url.encodedPath != "/" || url.query != null || url.fragment != null
    ) return null
    return url.toString().trimEnd('/')
}

/**
 * Session + server address, stored in an EncryptedSharedPreferences file backed
 * by an Android Keystore master key. If the Keystore is unavailable (ancient or
 * locked-down devices) it degrades to private preferences rather than crashing,
 * and the token is short-lived server-side anyway.
 */
class Session(context: Context) {
    private val prefs: SharedPreferences = secure(context)

    private fun secure(context: Context): SharedPreferences {
        return try {
            val key = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                "emigo.secure",
                key,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
        } catch (_: Exception) {
            context.getSharedPreferences("emigo.fallback", Context.MODE_PRIVATE)
        }
    }

    var token: String?
        get() = if (storedOrigin == null) null else prefs.getString(KEY_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    var userId: String?
        get() = if (storedOrigin == null) null else prefs.getString(KEY_USER, null)
        set(value) = prefs.edit().putString(KEY_USER, value).apply()

    private val storedOrigin: String?
        get() = prefs.getString(KEY_BASE, null)?.let(::serverOrigin)

    /** Editable backend origin. A session belongs to the origin that issued it. */
    var baseUrl: String
        get() = storedOrigin ?: DEFAULT_BASE_URL
        private set(value) {
            val editor = prefs.edit().putString(KEY_BASE, value)
            if (value != storedOrigin) editor.remove(KEY_TOKEN).remove(KEY_USER)
            editor.apply()
        }

    fun selectServer(value: String): Boolean {
        val origin = serverOrigin(value) ?: return false
        baseUrl = origin
        return true
    }

    val signedIn: Boolean get() = !token.isNullOrBlank()

    fun clear() {
        prefs.edit().remove(KEY_TOKEN).remove(KEY_USER).apply()
    }

    private companion object {
        const val KEY_TOKEN = "token"
        const val KEY_USER = "user"
        const val KEY_BASE = "baseUrl"
    }
}

class ApiReply(
    val status: Int,
    val body: JSONObject?,
    val error: String?,
    val bytes: ByteArray? = null,
) {
    val ok: Boolean get() = status in 200..299
    fun message(): String? =
        error ?: body?.optJSONObject("error")?.optString("message")?.takeIf { it.isNotBlank() }

    fun str(key: String): String = body?.optString(key) ?: ""
    fun obj(key: String): JSONObject? = body?.optJSONObject(key)
    fun arr(key: String): JSONArray? = body?.optJSONArray(key)
}

/**
 * Thin OkHttp client for `/api/v1`. Auth is the Better Auth session token in an
 * `Authorization: Bearer` header; the app also sends its own origin because
 * Better Auth's CSRF guard requires one on credential requests.
 */
class Api(private val session: Session) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(40, TimeUnit.SECONDS)
        .followRedirects(false)
        .retryOnConnectionFailure(true)
        .build()

    private fun url(path: String): String =
        session.baseUrl.trimEnd('/') + if (path.startsWith("/")) path else "/$path"

    private suspend fun call(
        method: String,
        path: String,
        json: JSONObject? = null,
        bytes: ByteArray? = null,
        contentType: String? = null,
        idempotencyKey: String? = null,
    ): ApiReply = withContext(Dispatchers.IO) {
        val payload: RequestBody? = when {
            bytes != null -> bytes.toRequestBody((contentType ?: "application/octet-stream").toMediaType())
            json != null -> json.toString().toRequestBody("application/json".toMediaType())
            method == "GET" -> null
            else -> ByteArray(0).toRequestBody(null)
        }
        val builder = Request.Builder()
            .url(url(path))
            .header("origin", session.baseUrl.trimEnd('/'))
            .header("accept", "application/json")
            .method(method, payload)
        session.token?.let { builder.header("authorization", "Bearer $it") }
        idempotencyKey?.let { builder.header("idempotency-key", it) }

        try {
            client.newCall(builder.build()).execute().use { response ->
                val stream = response.body?.bytes() ?: ByteArray(0)
                if (contentType != null && path.startsWith("/api/v1/media")) {
                    return@use ApiReply(response.code, null, null, stream)
                }
                val text = String(stream, Charsets.UTF_8)
                val parsed = try {
                    if (text.isBlank()) null else JSONObject(text)
                } catch (_: Exception) {
                    null
                }
                ApiReply(
                    status = response.code,
                    body = parsed,
                    error = if (response.isSuccessful) null else "Server said ${response.code}.",
                )
            }
        } catch (error: IOException) {
            ApiReply(0, null, "Can't reach Emigo. Check the server address and your connection.")
        } catch (error: Exception) {
            ApiReply(0, null, error.message ?: "Something went wrong.")
        }
    }

    // ── identity ─────────────────────────────────────────────────────────────

    suspend fun signIn(email: String, password: String): ApiReply {
        val reply = call(
            "POST",
            "/api/auth/sign-in/email",
            JSONObject().put("email", email.trim()).put("password", password),
        )
        remember(reply)
        return reply
    }

    suspend fun signUp(name: String, email: String, password: String): ApiReply {
        val reply = call(
            "POST",
            "/api/auth/sign-up/email",
            JSONObject()
                .put("name", name.trim())
                .put("email", email.trim())
                .put("password", password),
        )
        remember(reply)
        return reply
    }

    private fun remember(reply: ApiReply) {
        val token = reply.str("token")
        if (reply.ok && token.isNotBlank()) {
            session.token = token
            session.userId = reply.obj("user")?.optString("id")
        }
    }

    suspend fun signOut() {
        call("POST", "/api/auth/sign-out", JSONObject())
        session.clear()
    }

    // ── data ─────────────────────────────────────────────────────────────────

    suspend fun sync(since: Int) = call("GET", "/api/v1/sync?since=$since")
    suspend fun me() = call("GET", "/api/v1/me")
    suspend fun friends() = call("GET", "/api/v1/friends")

    suspend fun requestFriend(code: String) =
        call("POST", "/api/v1/friends/requests", JSONObject().put("code", code))

    suspend fun respondRequest(id: Int, accept: Boolean) =
        call("POST", "/api/v1/friends/requests/$id/${if (accept) "accept" else "decline"}", JSONObject())

    suspend fun removeFriend(friendId: String) =
        call("DELETE", "/api/v1/friends/$friendId")

    suspend fun block(userId: String) =
        call("POST", "/api/v1/blocks", JSONObject().put("userId", userId))

    suspend fun unblock(userId: String) = call("DELETE", "/api/v1/blocks/$userId")

    suspend fun messages(friendId: String, limit: Int = 50) =
        call("GET", "/api/v1/conversations/$friendId/messages?limit=$limit")

    suspend fun sendMessage(friendId: String, body: String, clientId: String) =
        call(
            "POST",
            "/api/v1/conversations/$friendId/messages",
            JSONObject().put("body", body).put("clientId", clientId),
            idempotencyKey = clientId,
        )

    suspend fun markRead(friendId: String) =
        call("POST", "/api/v1/conversations/$friendId/read", JSONObject())

    suspend fun uploadImage(bytes: ByteArray) =
        call("POST", "/api/v1/media", bytes = bytes, contentType = "image/jpeg")

    suspend fun shareMoment(recipientIds: List<String>, caption: String, mediaId: String) =
        call(
            "POST",
            "/api/v1/moments",
            JSONObject()
                .put("recipientIds", JSONArray(recipientIds))
                .put("caption", caption)
                .put("mediaId", mediaId),
        )

    suspend fun deleteMoment(id: String) = call("DELETE", "/api/v1/moments/$id")

    suspend fun react(momentId: String, reaction: String) =
        call("POST", "/api/v1/moments/$momentId/reactions", JSONObject().put("reaction", reaction))

    suspend fun sendPulse(toUserId: String, kind: String, note: String) =
        call(
            "POST",
            "/api/v1/pulses",
            JSONObject().put("toUserId", toUserId).put("kind", kind).put("note", note),
        )

    suspend fun setMood(mood: String, note: String, minutes: Int) =
        call(
            "PUT",
            "/api/v1/moods",
            JSONObject()
                .put("mood", mood)
                .put("note", note)
                .put("audience", "friends")
                .put("expiresInMinutes", minutes),
        )

    /** My own published mood. */
    suspend fun myMood() = call("GET", "/api/v1/moods")

    /** A friend's mood; the server checks the friendship. */
    suspend fun mood(userId: String) = call("GET", "/api/v1/moods/$userId")

    suspend fun pulses(since: Int) = call("GET", "/api/v1/pulses?since=$since")

    // ── the two-person connection ─────────────────────────────────────────────

    suspend fun pair() = call("GET", "/api/v1/pair")

    suspend fun pairInvite() = call("POST", "/api/v1/pair/invite", JSONObject())

    suspend fun requestPair(code: String) =
        call("POST", "/api/v1/pair/requests", JSONObject().put("code", code))

    suspend fun answerPair(id: Int, accept: Boolean) =
        call("POST", "/api/v1/pair/$id/${if (accept) "accept" else "decline"}", JSONObject())

    suspend fun cancelPair(id: Int) = call("POST", "/api/v1/pair/$id/cancel", JSONObject())

    suspend fun savePair(nickname: String, relationshipName: String) =
        call(
            "PATCH",
            "/api/v1/pair",
            JSONObject().put("nickname", nickname).put("relationshipName", relationshipName),
        )

    suspend fun disconnectPair() = call("DELETE", "/api/v1/pair")

    // ── shared dashboard (Emigo 3.0) ─────────────────────────────────────────
    // Every one of these is scoped server-side to the verified active pairing.

    suspend fun together() = call("GET", "/api/v1/together")

    suspend fun togetherCheckIn(mood: String, note: String = "") =
        call("POST", "/api/v1/together/checkins", JSONObject().put("mood", mood).put("note", note))

    suspend fun togetherAddTask(title: String) =
        call("POST", "/api/v1/together/tasks", JSONObject().put("title", title))

    suspend fun togetherSetTask(id: Int, done: Boolean) =
        call("POST", "/api/v1/together/tasks/$id", JSONObject().put("done", done))

    suspend fun togetherRemoveTask(id: Int) = call("DELETE", "/api/v1/together/tasks/$id")

    suspend fun togetherSaveDates(
        meetingAt: String?,
        meetingTitle: String,
        occasionAt: String?,
        occasionTitle: String,
    ) = call(
        "PUT",
        "/api/v1/together/dates",
        JSONObject()
            .put("meetingAt", meetingAt ?: JSONObject.NULL)
            .put("meetingTitle", meetingTitle)
            .put("occasionAt", occasionAt ?: JSONObject.NULL)
            .put("occasionTitle", occasionTitle),
    )

    suspend fun togetherAnswer(answer: String) =
        call("POST", "/api/v1/together/answers", JSONObject().put("answer", answer))

    suspend fun updateProfile(name: String, username: String, bio: String) =
        call(
            "PATCH",
            "/api/v1/profile",
            JSONObject().put("displayName", name).put("username", username).put("bio", bio),
        )

    suspend fun updateSettings(notifications: Boolean) =
        call("PATCH", "/api/v1/settings", JSONObject().put("notifications", notifications))

    suspend fun registerDevice(pushToken: String?) {
        call(
            "POST",
            "/api/v1/devices",
            JSONObject()
                .put("id", session.userId ?: "")
                .put("label", android.os.Build.MODEL ?: "Android")
                .put("platform", "android")
                .put("appVersion", "2.0.0")
                .put("pushToken", pushToken ?: JSONObject.NULL),
        )
    }

    /** Raw bytes for a media object the caller is allowed to see. */
    suspend fun mediaBytes(mediaUrl: String): ByteArray? {
        val reply = call("GET", mediaUrl, contentType = "image/jpeg")
        return if (reply.ok) reply.bytes else null
    }
}
