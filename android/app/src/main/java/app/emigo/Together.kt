package app.emigo

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.Image
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.launch
import kotlin.math.abs

/* ── model ─────────────────────────────────────────────────────────────────
 * One-to-one with the JSON `/api/v1/together` returns; the server decides which
 * pairing this belongs to, so nothing here can widen the scope.
 */

data class TogetherCheckInView(
    val mood: String,
    val note: String,
    val day: String,
    val at: Long,
)

data class TogetherTaskView(val id: Int, val title: String, val done: Boolean, val mine: Boolean)

data class TogetherPoint(val at: String, val title: String, val days: Int)

data class TogetherQuestionView(
    val day: String,
    val prompt: String,
    val mine: String?,
    val theirs: String?,
)

data class TogetherMemoryView(val id: Int, val caption: String, val thumb: String?, val at: Long)

data class TogetherPartnerView(
    val id: String,
    val name: String,
    val username: String,
    val mood: String?,
    val moodNote: String,
    val lastCheckInAt: Long,
)

data class TogetherView(
    val partner: TogetherPartnerView,
    val startedOn: String,
    val daysTogether: Int?,
    val mine: TogetherCheckInView?,
    val theirs: TogetherCheckInView?,
    val streak: Int,
    val checkedInToday: Boolean,
    val nextMeeting: TogetherPoint?,
    val occasion: TogetherPoint?,
    val tasks: List<TogetherTaskView>,
    val question: TogetherQuestionView,
    val memories: List<TogetherMemoryView>,
    val unread: Int,
)

val TOGETHER_MOODS = listOf(
    "radiant" to Triple("Radiant", "\u2728", Color(0xFFFFE9A3)),
    "good" to Triple("Good", "\uD83D\uDE0A", Color(0xFFB7E3C6)),
    "steady" to Triple("Steady", "\uD83D\uDE42", Color(0xFFB9D6F6)),
    "tired" to Triple("Tired", "\uD83D\uDE34", Color(0xFFD4C2F3)),
    "low" to Triple("Low", "\uD83D\uDE14", Color(0xFFF3C3A4)),
)

fun togetherMoodLabel(key: String?): String =
    TOGETHER_MOODS.firstOrNull { it.first == key }?.second?.first ?: "No check-in yet"

private fun JSONArray?.rows(): List<JSONObject> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optJSONObject(it) }
}

/** ISO-8601 → epoch millis; 0 when the value is missing or unparseable. */
private fun parseIso(value: String): Long {
    if (value.isBlank()) return 0L
    return try {
        java.time.Instant.parse(value).toEpochMilli()
    } catch (_: Exception) {
        try {
            java.time.OffsetDateTime.parse(value).toInstant().toEpochMilli()
        } catch (_: Exception) {
            0L
        }
    }
}

private fun checkInOf(row: JSONObject?): TogetherCheckInView? {
    if (row == null) return null
    val mood = row.optString("mood")
    if (mood.isBlank()) return null
    return TogetherCheckInView(
        mood = mood,
        note = row.optString("note"),
        day = row.optString("day"),
        at = parseIso(row.optString("at")),
    )
}

private fun pointOf(row: JSONObject?): TogetherPoint? {
    if (row == null) return null
    val at = row.optString("at")
    if (at.isBlank()) return null
    return TogetherPoint(at = at, title = row.optString("title"), days = row.optInt("days"))
}

fun parseTogether(body: JSONObject): TogetherView {
    val partner = body.optJSONObject("partner")
    val checkIn = body.optJSONObject("checkIn")
    val question = body.optJSONObject("question")
    return TogetherView(
        partner = TogetherPartnerView(
            id = partner?.optString("userId").orEmpty(),
            name = partner?.optString("displayName").orEmpty().ifBlank { "Your person" },
            username = partner?.optString("username").orEmpty(),
            mood = partner?.optString("mood").orEmpty().ifBlank { null },
            moodNote = partner?.optString("moodNote").orEmpty(),
            lastCheckInAt = parseIso(partner?.optString("lastCheckInAt").orEmpty()),
        ),
        startedOn = body.optString("startedOn"),
        daysTogether = if (body.isNull("daysTogether")) null else body.optInt("daysTogether"),
        mine = checkInOf(checkIn?.optJSONObject("mine")),
        theirs = checkInOf(checkIn?.optJSONObject("theirs")),
        streak = checkIn?.optInt("streak") ?: 0,
        checkedInToday = checkIn?.optBoolean("checkedInToday") ?: false,
        nextMeeting = pointOf(body.optJSONObject("nextMeeting")),
        occasion = pointOf(body.optJSONObject("occasion")),
        tasks = body.optJSONArray("tasks").rows().map { row ->
            TogetherTaskView(
                id = row.optInt("id"),
                title = row.optString("title"),
                done = row.optBoolean("done"),
                mine = row.optBoolean("mine"),
            )
        },
        question = TogetherQuestionView(
            day = question?.optString("day").orEmpty(),
            prompt = question?.optString("prompt").orEmpty(),
            mine = question?.optString("mine").orEmpty().ifBlank { null },
            theirs = question?.optString("theirs").orEmpty().ifBlank { null },
        ),
        memories = body.optJSONArray("memories").rows().map { row ->
            TogetherMemoryView(
                id = row.optInt("id"),
                caption = row.optString("caption"),
                thumb = row.optString("thumb").orEmpty().ifBlank { null },
                at = parseIso(row.optString("createdAt")),
            )
        },
        unread = body.optInt("unreadMessages"),
    )
}

/* ── UI ─────────────────────────────────────────────────────────────────── */

private fun friendlyDate(iso: String): String {
    val day = iso.take(10)
    if (day.length != 10) return iso
    return try {
        val parts = day.split("-")
        val month = listOf(
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        )[(parts[1].toInt() - 1).coerceIn(0, 11)]
        "$month ${parts[2].toInt()}, ${parts[0]}"
    } catch (_: Exception) {
        day
    }
}

@Composable
fun TogetherSection(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val haptics = LocalHapticFeedback.current
    val state by vm.store.together.collectAsState()
    val busy by vm.store.togetherBusy.collectAsState()
    val issue by vm.store.togetherIssue.collectAsState()
    val retryScope = rememberCoroutineScope()

    if (!model.pair.active) return

    LaunchedEffect(model.pair.linkId, model.pair.direction) {
        vm.store.refreshTogether()
    }

    val current = state
    if (current == null) {
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.card)
                .padding(16.dp),
        ) {
            Text("Your shared space", color = palette.fg, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
            Spacer(Modifier.height(10.dp))
            listOf(72.dp, 56.dp, 120.dp).forEach { h ->
                Box(
                    Modifier.fillMaxWidth().height(h).padding(vertical = 4.dp)
                        .clip(RoundedCornerShape(12.dp)).background(palette.line),
                )
            }
            if (issue != null) {
                Spacer(Modifier.height(8.dp))
                Text(issue!!, color = palette.fg, fontSize = 13.sp)
                TextButton(onClick = { retryScope.launch { vm.store.refreshTogether() } }) { Text("Try again", color = Sun) }
            }
        }
        return
    }

    val firstName = current.partner.name.split(" ").firstOrNull()?.ifBlank { null } ?: "Your person"
    var mood by remember(current.mine?.mood) { mutableStateOf(current.mine?.mood ?: "") }
    var note by remember(current.mine?.note) { mutableStateOf(current.mine?.note ?: "") }
    var draft by remember { mutableStateOf("") }
    var answer by remember(current.question.mine) { mutableStateOf(current.question.mine ?: "") }
    var editing by remember { mutableStateOf<String?>(null) }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Presence
        Box(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.card)
                .padding(16.dp),
        ) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        Modifier.size(52.dp).clip(CircleShape).background(Mint),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            current.partner.name.take(1).uppercase(),
                            color = Ink,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 20.sp,
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            "YOUR PERSON",
                            color = Mint,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            letterSpacing = 1.4.sp,
                        )
                        Text(
                            firstName,
                            color = palette.fg,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                        Text(
                            buildString {
                                append(
                                    if (current.partner.lastCheckInAt > 0) {
                                        "Checked in ${ago(current.partner.lastCheckInAt)}"
                                    } else {
                                        "Hasn't checked in yet"
                                    },
                                )
                                current.daysTogether?.let { append(" · $it days together") }
                            },
                            color = palette.muted,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (current.unread > 0) {
                        Box(
                            Modifier.clip(CircleShape).background(Sun).padding(horizontal = 8.dp, vertical = 4.dp),
                        ) { Text("${current.unread}", color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                    }
                }
                Spacer(Modifier.height(12.dp))
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                        .background(palette.bg.copy(alpha = 0.45f)).padding(12.dp),
                ) {
                    Text("HOW ${firstName.uppercase()} FEELS", color = palette.muted, fontSize = 10.sp, letterSpacing = 1.2.sp)
                    Text(
                        "${current.theirs?.let { togetherMoodLabel(it.mood) } ?: "No check-in yet today"}",
                        color = palette.fg,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 16.sp,
                    )
                    if (current.theirs?.note?.isNotBlank() == true) {
                        Text("“${current.theirs?.note}”", color = palette.fg.copy(alpha = 0.8f), fontSize = 13.sp)
                    }
                    if (current.streak > 0) {
                        Text(
                            "${current.streak} day${if (current.streak == 1) "" else "s"} checking in together",
                            color = palette.muted,
                            fontSize = 11.sp,
                        )
                    }
                }

                Spacer(Modifier.height(12.dp))
                Text(
                    if (current.checkedInToday) "Today's check-in" else "How are you today?",
                    color = palette.fg,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 14.sp,
                )
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TOGETHER_MOODS.forEach { (key, meta) ->
                        val label = meta.first
                        val selected = mood == key
                        Box(
                            Modifier.weight(1f).height(44.dp).clip(CircleShape)
                                .background(if (selected) Sun else palette.bg.copy(alpha = 0.45f))
                                .border(1.dp, if (selected) Sun else palette.line, CircleShape)
                                .clickable {
                                    mood = key
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                },
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                label,
                                color = if (selected) Ink else palette.fg,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                            )
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                FieldBox(palette) {
                    BasicTextField(
                        value = note,
                        onValueChange = { if (it.length <= 140) note = it },
                        textStyle = TextStyle(color = palette.fg, fontSize = 14.sp),
                        cursorBrush = SolidColor(Sun),
                        modifier = Modifier.fillMaxWidth(),
                        decorationBox = { inner ->
                            if (note.isEmpty()) {
                                Text("A line for $firstName (optional)", color = palette.muted, fontSize = 14.sp)
                            }
                            inner()
                        },
                    )
                }
                Spacer(Modifier.height(8.dp))
                CreamAction(
                    label = when {
                        busy == "checkin" -> "Sending…"
                        current.checkedInToday -> "Update check-in"
                        else -> "Send check-in"
                    },
                    enabled = busy == null && mood.isNotEmpty(),
                ) {
                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    vm.store.checkIn(mood, note)
                }
            }
        }

        // Dates
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            DateTile(
                title = current.nextMeeting?.title?.ifBlank { "Next reunion" } ?: "Next reunion",
                point = current.nextMeeting,
                empty = "Set the day you next see each other",
                modifier = Modifier.weight(1f),
                palette = palette,
                onClick = { editing = "meeting" },
            )
            DateTile(
                title = current.occasion?.title?.ifBlank { "Special occasion" } ?: "Special occasion",
                point = current.occasion,
                empty = "Birthdays, anniversaries, the day you met",
                modifier = Modifier.weight(1f),
                palette = palette,
                onClick = { editing = "occasion" },
            )
        }

        // To-dos
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.card).padding(16.dp)) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "Shared to-dos",
                        color = palette.fg,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 18.sp,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        "${current.tasks.count { !it.done }} open",
                        color = palette.muted,
                        fontSize = 12.sp,
                    )
                }
                Spacer(Modifier.height(8.dp))
                if (current.tasks.isEmpty()) {
                    Text(
                        "Nothing here yet. Add the first small thing you want to do together.",
                        color = palette.fg.copy(alpha = 0.75f),
                        fontSize = 13.sp,
                    )
                }
                current.tasks.forEach { task ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier.size(44.dp).clip(CircleShape)
                                .background(if (task.done) Mint else Color.Transparent)
                                .border(1.dp, if (task.done) Mint else palette.line, CircleShape)
                                .clickable(enabled = busy == null) {
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    vm.store.setTogetherTask(task.id, !task.done)
                                },
                            contentAlignment = Alignment.Center,
                        ) {
                            if (task.done) {
                                Icon(Icons.Filled.Check, contentDescription = null, tint = Ink, modifier = Modifier.size(18.dp))
                            }
                        }
                        Spacer(Modifier.width(6.dp))
                        Text(
                            task.title,
                            color = if (task.done) palette.muted else palette.fg,
                            fontSize = 14.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                        Box(
                            Modifier.size(44.dp).clip(CircleShape).clickable(enabled = busy == null) {
                                vm.store.removeTogetherTask(task.id)
                            },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Filled.Close, contentDescription = "Delete ${task.title}", tint = palette.muted, modifier = Modifier.size(16.dp))
                        }
                    }
                }
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FieldBox(palette, modifier = Modifier.weight(1f)) {
                        BasicTextField(
                            value = draft,
                            onValueChange = { if (it.length <= 80) draft = it },
                            textStyle = TextStyle(color = palette.fg, fontSize = 14.sp),
                            cursorBrush = SolidColor(Sun),
                            modifier = Modifier.fillMaxWidth(),
                            decorationBox = { inner ->
                                if (draft.isEmpty()) {
                                    Text("Cook the same dinner on Friday", color = palette.muted, fontSize = 14.sp)
                                }
                                inner()
                            },
                        )
                    }
                    Box(
                        Modifier.size(48.dp).clip(CircleShape).background(Sun)
                            .clickable(enabled = busy == null && draft.trim().length >= 2) {
                                val clean = draft
                                draft = ""
                                vm.store.addTogetherTask(clean)
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = "Add to-do", tint = Ink, modifier = Modifier.size(22.dp))
                    }
                }
            }
        }

        // Daily question
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.card).padding(16.dp)) {
            Column {
                Text("TODAY'S QUESTION", color = Mint, fontSize = 10.sp, letterSpacing = 1.4.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(4.dp))
                Text(current.question.prompt, color = palette.fg, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.height(8.dp))
                if (current.question.theirs != null) {
                    Text("${firstName} wrote", color = palette.muted, fontSize = 11.sp)
                    Text("“${current.question.theirs}”", color = palette.fg, fontSize = 14.sp)
                } else {
                    Text(
                        if (current.question.mine != null) {
                            "Waiting for $firstName to answer."
                        } else {
                            "Answer first — $firstName sees yours once they answer theirs."
                        },
                        color = palette.fg.copy(alpha = 0.75f),
                        fontSize = 13.sp,
                    )
                }
                Spacer(Modifier.height(8.dp))
                FieldBox(palette) {
                    BasicTextField(
                        value = answer,
                        onValueChange = { if (it.length <= 280) answer = it },
                        textStyle = TextStyle(color = palette.fg, fontSize = 14.sp),
                        cursorBrush = SolidColor(Sun),
                        modifier = Modifier.fillMaxWidth().height(56.dp),
                        decorationBox = { inner ->
                            if (answer.isEmpty()) {
                                Text("A sentence is enough", color = palette.muted, fontSize = 14.sp)
                            }
                            inner()
                        },
                    )
                }
                Spacer(Modifier.height(8.dp))
                CreamAction(
                    label = if (current.question.mine != null) "Update my answer" else "Save my answer",
                    enabled = busy == null && answer.trim().isNotEmpty(),
                ) { vm.store.answerTogether(answer) }
            }
        }

        // Memories
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.card).padding(16.dp)) {
            Column {
                Text("Recent memories", color = palette.fg, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.height(8.dp))
                if (current.memories.isEmpty()) {
                    Text(
                        "Photos you send each other land here, private to the two of you.",
                        color = palette.fg.copy(alpha = 0.75f),
                        fontSize = 13.sp,
                    )
                } else {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        current.memories.forEach { memory ->
                            Column(Modifier.width(92.dp)) {
                                MemoryThumb(memory.thumb, palette)
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    ago(memory.at),
                                    color = palette.muted,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }
        }

        if (issue != null) {
            Text(issue!!, color = Blush, fontSize = 13.sp)
        }
    }

    val editingValue = editing
    if (editingValue != null) {
        val isMeeting = editingValue == "meeting"
        val point = if (isMeeting) current.nextMeeting else current.occasion
        var dateText by remember(editingValue) { mutableStateOf(point?.at?.take(10) ?: "") }
        var titleText by remember(editingValue) { mutableStateOf(point?.title ?: "") }
        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text(if (isMeeting) "Next reunion" else "Special occasion") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Date (YYYY-MM-DD)", fontSize = 12.sp)
                    BasicTextField(
                        value = dateText,
                        onValueChange = { if (it.length <= 10) dateText = it },
                        textStyle = TextStyle(color = palette.fg, fontSize = 16.sp),
                        cursorBrush = SolidColor(Sun),
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp))
                            .background(palette.bg.copy(alpha = 0.5f)).padding(12.dp),
                    )
                    Text("Name it (optional)", fontSize = 12.sp)
                    BasicTextField(
                        value = titleText,
                        onValueChange = { if (it.length <= 60) titleText = it },
                        textStyle = TextStyle(color = palette.fg, fontSize = 16.sp),
                        cursorBrush = SolidColor(Sun),
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp))
                            .background(palette.bg.copy(alpha = 0.5f)).padding(12.dp),
                    )
                    Spacer(Modifier.height(4.dp))
                    TextButton(onClick = {
                        if (isMeeting) {
                            vm.store.saveTogetherDates(
                                meetingAt = null,
                                meetingTitle = "",
                                occasionAt = current.occasion?.at,
                                occasionTitle = current.occasion?.title ?: "",
                            )
                        } else {
                            vm.store.saveTogetherDates(
                                meetingAt = current.nextMeeting?.at,
                                meetingTitle = current.nextMeeting?.title ?: "",
                                occasionAt = null,
                                occasionTitle = "",
                            )
                        }
                        editing = null
                    }) { Text("Clear this date") }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    val iso = if (dateText.length == 10) "${dateText}T00:00:00.000Z" else null
                    if (isMeeting) {
                        vm.store.saveTogetherDates(
                            meetingAt = iso,
                            meetingTitle = titleText,
                            occasionAt = current.occasion?.at,
                            occasionTitle = current.occasion?.title ?: "",
                        )
                    } else {
                        vm.store.saveTogetherDates(
                            meetingAt = current.nextMeeting?.at,
                            meetingTitle = current.nextMeeting?.title ?: "",
                            occasionAt = iso,
                            occasionTitle = titleText,
                        )
                    }
                    editing = null
                }) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun DateTile(
    title: String,
    point: TogetherPoint?,
    empty: String,
    modifier: Modifier = Modifier,
    palette: Palette,
    onClick: () -> Unit,
) {
    Column(
        modifier.clip(RoundedCornerShape(16.dp)).background(palette.card).padding(14.dp)
            .clickable(onClick = onClick),
    ) {
        Text(title.uppercase(), color = Mint, fontSize = 9.sp, letterSpacing = 1.2.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (point != null) {
            val days = point.days
            Row(verticalAlignment = Alignment.Bottom) {
                Text("${abs(days)}", color = palette.fg, fontSize = 32.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.width(4.dp))
                Text(
                    "day${if (abs(days) == 1) "" else "s"} ${if (days >= 0) "to go" else "ago"}",
                    color = palette.muted,
                    fontSize = 11.sp,
                    modifier = Modifier.padding(bottom = 6.dp),
                )
            }
            Text(friendlyDate(point.at), color = palette.fg.copy(alpha = 0.75f), fontSize = 12.sp)
        } else {
            Text(empty, color = palette.fg.copy(alpha = 0.75f), fontSize = 12.sp)
        }
        Spacer(Modifier.height(6.dp))
        Text(if (point != null) "Change date" else "Add a date", color = Sun, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun FieldBox(
    palette: Palette,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Box(
        modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
            .background(palette.bg.copy(alpha = 0.45f)).padding(horizontal = 12.dp, vertical = 14.dp),
    ) { content() }
}

@Composable
private fun CreamAction(label: String, enabled: Boolean, onClick: () -> Unit) {
    val palette = LocalPalette.current
    Box(
        Modifier.fillMaxWidth().height(48.dp).clip(CircleShape)
            .background(if (enabled) palette.cream else palette.cream.copy(alpha = 0.5f))
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = palette.creamFg, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}

@Composable
private fun MemoryThumb(data: String?, palette: Palette) {
    val bitmap = remember(data) { decodeThumb(data) }
    Box(
        Modifier.fillMaxWidth().height(110.dp).clip(RoundedCornerShape(12.dp))
            .background(palette.line),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(bitmap, contentDescription = null, modifier = Modifier.fillMaxWidth().height(110.dp), contentScale = ContentScale.Crop)
        } else {
            Icon(Icons.Filled.Favorite, contentDescription = null, tint = palette.muted, modifier = Modifier.size(20.dp))
        }
    }
}

private fun decodeThumb(data: String?): androidx.compose.ui.graphics.ImageBitmap? {
    if (data.isNullOrBlank()) return null
    return try {
        val raw = if (data.startsWith("data:")) data.substringAfter(',') else data
        val bytes = Base64.decode(raw, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    } catch (_: Exception) {
        null
    }
}

private fun ago(at: Long): String {
    if (at <= 0) return "recently"
    val minutes = (System.currentTimeMillis() - at) / 60_000
    return when {
        minutes < 1 -> "just now"
        minutes < 60 -> "${minutes}m ago"
        minutes < 60 * 24 -> "${minutes / 60}h ago"
        else -> "${minutes / (60 * 24)}d ago"
    }
}
