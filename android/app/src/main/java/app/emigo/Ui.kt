@file:OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)

package app.emigo

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import java.io.File
import java.util.Calendar

internal val Sun = Color(0xFFFFDF00)
internal val Ink = Color(0xFF141414)
private val Peach = Color(0xFFF3C3A4)
private val Lilac = Color(0xFFD4C2F3)
internal val Mint = Color(0xFFB7E3C6)
private val Sky = Color(0xFFB9D6F6)
internal val Blush = Color(0xFFF3B7C6)

internal data class Palette(
    val bg: Color,
    val fg: Color,
    val muted: Color,
    val card: Color,
    val nav: Color,
    val line: Color,
    val cream: Color,
    val creamFg: Color,
)

private val DarkPalette = Palette(Color.Black, Color.White, Color(0xFF929292), Color(0xFF353535), Color(0xFF151515), Color(0xFF2C2C2C), Color(0xFFFCFAF5), Ink)
private val LightPalette = Palette(Color(0xFFF4F1EA), Ink, Color(0xFF6D6A64), Color(0xFFE6E1D6), Color(0xFFFFFDF8), Color(0xFFDDD6C8), Ink, Color(0xFFFCFAF5))
internal val LocalPalette = staticCompositionLocalOf { DarkPalette }

internal val Outfit = FontFamily(
    Font(R.font.outfit, FontWeight.Normal, FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))),
    Font(R.font.outfit, FontWeight.Medium, FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(500))),
    Font(R.font.outfit, FontWeight.SemiBold, FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(600))),
    Font(R.font.outfit, FontWeight.Bold, FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(700))),
    Font(R.font.outfit, FontWeight.ExtraBold, FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(800))),
)

private fun type() = Typography(
    bodyLarge = TextStyle(fontFamily = Outfit, fontSize = 16.sp),
    bodyMedium = TextStyle(fontFamily = Outfit, fontSize = 14.sp),
    titleLarge = TextStyle(fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 22.sp),
    labelLarge = TextStyle(fontFamily = Outfit, fontWeight = FontWeight.SemiBold, fontSize = 14.sp),
)

@Composable
fun EmigoRoot(vm: AppVm) {
    val model by vm.store.state.collectAsState()
    val palette = if (model.profile?.light == true) LightPalette else DarkPalette
    val view = LocalView.current
    androidx.compose.runtime.SideEffect {
        val window = (view.context as Activity).window
        val controller = WindowCompat.getInsetsController(window, view)
        val light = model.profile?.light == true
        controller.isAppearanceLightStatusBars = light
        controller.isAppearanceLightNavigationBars = light
    }
    CompositionLocalProvider(LocalPalette provides palette) {
        MaterialTheme(
            colorScheme = darkColorScheme(
                background = palette.bg,
                onBackground = palette.fg,
                surface = palette.nav,
                onSurface = palette.fg,
                primary = palette.cream,
                onPrimary = palette.creamFg,
            ),
            typography = type(),
        ) {
            if (!vm.authed) {
                AuthPage(vm)
            } else if (model.profile == null) {
                SetupPage(vm)
            } else {
                Shell(vm, model)
            }
        }
    }
}

@Composable
private fun Shell(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    val screen = vm.stack.last()
    val notif = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) {
            notif.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
    BackHandler {
        if (vm.stack.size > 1) vm.back() else (context as Activity).finish()
    }
    Box(Modifier.fillMaxSize().background(palette.bg)) {
        Column(
            Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .imePadding(),
        ) {
            if (screen == Screen.Main && (vm.tab == Tab.Home || vm.tab == Tab.Moments)) {
                HomeHeader(vm, model)
            } else if (screen != Screen.Main || vm.tab != Tab.Home) {
                val title = titleFor(screen, vm.tab)
                if (title != null) SubHeader(title) { if (vm.stack.size > 1) vm.back() else vm.root(Tab.Home) }
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                when (screen) {
                    Screen.Main -> when (vm.tab) {
                        Tab.Home -> HomePage(vm, model)
                        Tab.Moments -> MomentsPage(vm, model)
                        Tab.Memories -> MemoriesPage(vm, model)
                        Tab.Chat -> ChatPage(vm, model)
                        Tab.Settings -> SettingsPage(vm, model)
                    }
                    Screen.Share -> SharePage(vm, model)
                    is Screen.Camera -> CameraPage(vm, model, screen)
                    Screen.Friends -> FriendsPage(vm, model)
                    Screen.Widgets -> WidgetsPage(vm, model)
                    Screen.Doodle -> DoodlePage(vm, model)
                    is Screen.Ask -> AskPage(vm, model, screen.id)
                    Screen.Ping -> PingPage(vm, model)
                    Screen.Mood -> MoodPage(vm, model)
                    Screen.Pulses -> PulsesPage(vm, model)
                    Screen.Pair -> PairPage(vm, model)
                    is Screen.Poll -> PollPage(vm, model, screen.id)
                    is Screen.Together -> TogetherPage(vm, model, screen.id)
                    is Screen.Moment -> MomentPage(vm, model, screen.id)
                    is Screen.Album -> AlbumPage(vm, model, screen.friendId)
                    is Screen.Thread -> ThreadPage(vm, model, screen.friendId)
                    Screen.Edit -> EditPage(vm, model)
                    Screen.Blocked -> BlockedPage(vm, model)
                    Screen.Policy -> PolicyPage()
                    Screen.Help -> HelpPage(model)
                    Screen.Feedback -> FeedbackPage(vm)
                    Screen.Gold -> GoldPage()
                    Screen.Notes -> NotesPage(vm, model)
                }
            }
            if (screen == Screen.Main) BottomNav(vm, model)
        }
        if (vm.banner.isNotEmpty()) {
            Text(
                vm.banner,
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 12.dp)
                    .clip(RoundedCornerShape(100))
                    .background(palette.cream)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                color = palette.creamFg,
                fontFamily = Outfit,
                fontWeight = FontWeight.Medium,
                fontSize = 14.sp,
            )
        }
    }
}

private fun titleFor(screen: Screen, tab: Tab): String? = when (screen) {
    Screen.Main -> when (tab) {
        Tab.Memories -> "Memories"
        Tab.Chat -> "Chat"
        Tab.Settings -> "Settings"
        else -> null
    }
    Screen.Share -> "Share a moment"
    is Screen.Camera -> null
    Screen.Friends -> "Friends"
    Screen.Widgets -> "Widgets"
    Screen.Doodle -> "Doodle"
    is Screen.Ask -> "Ask for a moment"
    Screen.Ping -> "Ping"
    Screen.Mood -> "Mood"
    Screen.Pulses -> "Pulses"
    Screen.Pair -> "Your person"
    is Screen.Poll -> "This or That"
    is Screen.Together -> "Together"
    is Screen.Moment -> "Photo"
    is Screen.Album -> "Friend"
    is Screen.Thread -> "Chat"
    Screen.Edit -> "Edit profile"
    Screen.Blocked -> "Blocked"
    Screen.Policy -> "Privacy"
    Screen.Help -> "Help"
    Screen.Feedback -> "Feedback"
    Screen.Gold -> "Emigo Gold"
    Screen.Notes -> "Notifications"
}

@Composable
private fun HomeHeader(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    Column(Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Emigo", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
            Spacer(Modifier.weight(1f))
            Box {
                IconTap(Icons.Filled.Notifications, "Notifications") { vm.go(Screen.Notes) }
                if (model.notes.any { !it.read }) {
                    Box(Modifier.align(Alignment.TopEnd).padding(10.dp).size(8.dp).clip(CircleShape).background(Sun))
                }
            }
            IconTap(Icons.Filled.Add, "Share a moment") { vm.go(Screen.Share) }
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(22.dp)) {
            TabLabel("Home", vm.tab == Tab.Home) { vm.root(Tab.Home) }
            TabLabel("Moments", vm.tab == Tab.Moments) { vm.root(Tab.Moments) }
        }
        MoodStrip(vm, model)
    }
}

@Composable
private fun TabLabel(text: String, on: Boolean, click: () -> Unit) {
    val palette = LocalPalette.current
    Column(Modifier.clickable(onClick = click).padding(bottom = 4.dp)) {
        Text(text, color = if (on) palette.fg else palette.muted, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 18.sp)
        Box(Modifier.padding(top = 6.dp).height(2.dp).width(if (on) 36.dp else 0.dp).background(if (on) Sun else Color.Transparent))
    }
}

@Composable
private fun SubHeader(title: String, back: () -> Unit) {
    val palette = LocalPalette.current
    Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        IconTap(Icons.Filled.ArrowBack, "Back", back)
        Text(title, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 20.sp)
    }
}

@Composable
private fun IconTap(image: androidx.compose.ui.graphics.vector.ImageVector, label: String, click: () -> Unit) {
    val palette = LocalPalette.current
    Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = click), contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Image(
            imageVector = image,
            contentDescription = label,
            modifier = Modifier.size(24.dp),
            colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(palette.fg),
        )
    }
}

@Composable
private fun BottomNav(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    Row(
        Modifier
            .fillMaxWidth()
            .background(palette.nav)
            .border(width = 1.dp, color = palette.line)
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        NavIcon(Icons.Filled.CalendarMonth, "Memories", vm.tab == Tab.Memories, Modifier.weight(1f)) { vm.root(Tab.Memories) }
        NavIcon(Icons.Filled.Layers, "Moments", vm.tab == Tab.Moments, Modifier.weight(1f)) { vm.root(Tab.Moments) }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Box(
                Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(Sun)
                    .clickable { vm.go(Screen.Camera("share")) },
                contentAlignment = Alignment.Center,
            ) {
                androidx.compose.foundation.Image(
                    Icons.Filled.PhotoCamera,
                    "Camera",
                    modifier = Modifier.size(28.dp),
                    colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(Ink),
                )
            }
        }
        Box(Modifier.weight(1f)) {
            NavIcon(Icons.Filled.ChatBubbleOutline, "Chat", vm.tab == Tab.Chat, Modifier.fillMaxWidth()) { vm.root(Tab.Chat) }
            if (model.messages.any { !it.mine && !it.read }) {
                Box(Modifier.align(Alignment.TopEnd).padding(top = 6.dp, end = 18.dp).size(8.dp).clip(CircleShape).background(Sun))
            }
        }
        NavIcon(Icons.Filled.Person, "Profile", vm.tab == Tab.Settings, Modifier.weight(1f)) { vm.root(Tab.Settings) }
    }
}

@Composable
private fun NavIcon(
    image: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    on: Boolean,
    modifier: Modifier,
    click: () -> Unit,
) {
    val palette = LocalPalette.current
    Box(modifier.height(48.dp).clickable(onClick = click), contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Image(
            image,
            label,
            modifier = Modifier.size(26.dp),
            colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(if (on) palette.fg else palette.muted),
        )
    }
}

@Composable
private fun SetupPage(vm: AppVm) {
    val palette = LocalPalette.current
    var name by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    Column(
        Modifier
            .fillMaxSize()
            .background(palette.bg)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
    ) {
        Spacer(Modifier.height(36.dp))
        Text("Emigo", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 40.sp)
        Text(
            "Private photos from people you know, including a real Android home-screen widget.",
            color = palette.muted,
            fontFamily = Outfit,
            fontSize = 16.sp,
            modifier = Modifier.padding(top = 10.dp, bottom = 28.dp),
        )
        Field(name, { name = it }, "Name")
        Spacer(Modifier.height(12.dp))
        Field(username, { username = it }, "Username")
        Spacer(Modifier.height(22.dp))
        CreamButton("Continue") {
            try {
                vm.store.createProfile(name, username, "")
            } catch (error: IllegalArgumentException) {
                vm.say(error.message ?: "Check that and try again.")
            }
        }
    }
}

@Composable
private fun HomePage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val feed = model.incoming()
    if (model.friends.isEmpty()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(0.82f)
                    .clip(RoundedCornerShape(32.dp))
                    .background(palette.card),
            ) {
                Column(Modifier.fillMaxSize().padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        SoftTile(Modifier.weight(1f), Color(0xFF3A332C))
                        SoftTile(Modifier.weight(1f), Color(0xFF2A3140))
                    }
                    Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        SoftTile(Modifier.weight(1f), Color(0xFF243028))
                        SoftTile(Modifier.weight(1f), Color(0xFF3A2E28))
                    }
                }
                Column(Modifier.align(Alignment.BottomStart).padding(22.dp)) {
                    Text("Add friends to start sharing moments", color = Color.White, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
                }
            }
            PairCard(model.pair) { vm.go(Screen.Pair) }
            Spacer(Modifier.height(16.dp))
            TogetherSection(vm, model)
            Spacer(Modifier.height(16.dp))
            CreamButton("Find friends") { vm.go(Screen.Friends) }
            Text(
                "When a friend shares a photo, it shows up here and on the Emigo widget on your home screen.",
                color = palette.muted,
                fontFamily = Outfit,
                modifier = Modifier.padding(top = 14.dp),
            )
        }
        return
    }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        PairCard(model.pair) { vm.go(Screen.Pair) }
        TogetherSection(vm, model)
        feed.forEach { moment ->
            val friend = model.friend(moment.authorId)
            Column(Modifier.clickable { vm.go(Screen.Moment(moment.id)) }) {
                Box(Modifier.fillMaxWidth().aspectRatio(0.8f).clip(RoundedCornerShape(32.dp))) {
                    Photo(moment.path, Modifier.fillMaxSize(), 32.dp)
                    Row(
                        Modifier.align(Alignment.BottomStart).fillMaxWidth().background(Color(0x66000000)).padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(friend?.name ?: "Friend", color = Color.White, fontFamily = Outfit, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        Text(relTime(moment.at), color = Color.White, fontFamily = Outfit, fontSize = 13.sp)
                    }
                }
                if (moment.caption.isNotBlank()) {
                    Text(moment.caption, color = palette.muted, fontFamily = Outfit, modifier = Modifier.padding(top = 8.dp, start = 6.dp))
                }
            }
        }
    }
}

@Composable
private fun SoftTile(modifier: Modifier, color: Color) {
    Box(modifier.clip(RoundedCornerShape(24.dp)).background(color))
}

@Composable
private fun MomentsPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    if (model.friends.isEmpty()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
            Text("A card for every friend", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
            Text(
                "Once your friends start sharing, their newest photo shows up here.",
                color = palette.muted,
                fontFamily = Outfit,
                modifier = Modifier.padding(top = 8.dp, bottom = 16.dp),
            )
            LazyVerticalGrid(columns = GridCells.Fixed(2), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.height(360.dp)) {
                items(4) {
                    Box(Modifier.aspectRatio(0.75f).clip(RoundedCornerShape(28.dp)).background(palette.card))
                }
            }
            CreamButton("Find friends") { vm.go(Screen.Friends) }
        }
        return
    }
    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        contentPadding = PaddingValues(20.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        items(model.friends, key = { it.id }) { friend ->
            val moment = model.latestFrom(friend.id)
            Box(Modifier.aspectRatio(0.72f).clip(RoundedCornerShape(28.dp)).clickable {
                vm.store.markFriendRead(friend.id)
                vm.go(Screen.Album(friend.id))
            }) {
                if (moment != null) Photo(moment.path, Modifier.fillMaxSize(), 28.dp) else Box(Modifier.fillMaxSize().background(palette.card))
                if (friend.unread) Box(Modifier.align(Alignment.TopEnd).padding(10.dp).size(10.dp).clip(CircleShape).background(Sun))
                Text(
                    friend.name,
                    color = Color.White,
                    fontFamily = Outfit,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.align(Alignment.BottomStart).padding(12.dp),
                )
            }
        }
    }
}

@Composable
private fun MemoriesPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    if (model.memories.isEmpty()) {
        Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Text("No memories yet", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp, textAlign = TextAlign.Center)
            Text("Save a photo from the camera to see it here.", color = palette.muted, fontFamily = Outfit, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp, bottom = 18.dp))
            CreamButton("Open camera") { vm.go(Screen.Camera("memory")) }
        }
        return
    }
    val groups = model.memories.sortedByDescending { it.at }.groupBy { dayLabel(it.at) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        groups.forEach { (day, items) ->
            Text(day, color = palette.muted, fontFamily = Outfit, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 8.dp, top = 8.dp))
            items.chunked(2).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(bottom = 10.dp)) {
                    row.forEach { memory ->
                        Photo(memory.path, Modifier.weight(1f).aspectRatio(1f).clickable { vm.go(Screen.Moment("memory:${memory.id}")) }, 22.dp)
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun ChatPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    if (model.friends.isEmpty()) {
        Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center) {
            Text("No friends yet", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 32.sp)
            Text("Chat opens once someone is in your circle.", color = palette.muted, fontFamily = Outfit, modifier = Modifier.padding(top = 8.dp, bottom = 16.dp))
            CreamButton("Find friends") { vm.go(Screen.Friends) }
        }
        return
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        model.friends.forEach { friend ->
            val last = model.messages.filter { it.friendId == friend.id }.maxByOrNull { it.at }
            val unread = model.messages.any { it.friendId == friend.id && !it.mine && !it.read }
            Row(
                Modifier.fillMaxWidth().clickable { vm.go(Screen.Thread(friend.id)) }.padding(horizontal = 20.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(48.dp).clip(CircleShape).background(palette.card), contentAlignment = Alignment.Center) {
                    Text(friend.name.take(1), color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold)
                }
                Column(Modifier.padding(start = 12.dp).weight(1f)) {
                    Text(friend.name, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold)
                    Text(last?.text?.ifBlank { "Photo" } ?: "Say something", color = palette.muted, fontFamily = Outfit, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                if (unread) Box(Modifier.size(8.dp).clip(CircleShape).background(Sun))
            }
        }
    }
}

@Composable
private fun SettingsPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val me = model.profile ?: return
    var confirm by remember { mutableStateOf(false) }
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp)) {
        SectionLabel("Account")
        Row(Modifier.fillMaxWidth().clickable { vm.go(Screen.Edit) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(me.avatar, me.name)
            Column(Modifier.padding(start = 12.dp)) {
                Text(me.name, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.SemiBold)
                Text("@${me.username}", color = palette.muted, fontFamily = Outfit)
            }
        }
        SettingRow("Edit profile") { vm.go(Screen.Edit) }
        SectionLabel("Membership")
        SettingRow("Emigo Gold", "Free") { vm.go(Screen.Gold) }
        SectionLabel("Connection")
        SettingRow("Your person", pairLine(model.pair)) { vm.go(Screen.Pair) }
        SectionLabel("Stay close")
        SettingRow("Your mood", moodLabel(model.mood)) { vm.go(Screen.Mood) }
        SettingRow("Pulses", if (model.pulses.isEmpty()) "Send a hug" else "${model.pulses.size} received") { vm.go(Screen.Pulses) }
        SectionLabel("Preferences")
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Notifications", color = palette.fg, fontFamily = Outfit, modifier = Modifier.weight(1f))
            Switch(
                checked = me.notifications,
                onCheckedChange = { vm.store.setNotifications(it) },
                colors = SwitchDefaults.colors(checkedTrackColor = Sun, checkedThumbColor = Ink),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 8.dp)) {
            Choice("Ember", !me.light, Modifier.weight(1f)) { vm.store.setLight(false) }
            Choice("Light", me.light, Modifier.weight(1f)) { vm.store.setLight(true) }
        }
        SettingRow("Widgets", "Home screen photo") { vm.go(Screen.Widgets) }
        SectionLabel("Privacy")
        SettingRow("Blocked accounts") { vm.go(Screen.Blocked) }
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Discoverable", color = palette.fg, fontFamily = Outfit, modifier = Modifier.weight(1f))
            Switch(checked = me.discoverable, onCheckedChange = { vm.store.setDiscoverable(it) }, colors = SwitchDefaults.colors(checkedTrackColor = Sun, checkedThumbColor = Ink))
        }
        SettingRow("Who can be added", if (me.requestsOpen) "Anyone with a name" else "Code only") {
            vm.store.setRequestsOpen(!me.requestsOpen)
        }
        SettingRow("Privacy policy") { vm.go(Screen.Policy) }
        SettingRow("Export my data") {
            val file = File(context.cacheDir, "emigo-export.json")
            file.writeText(vm.store.exportJson())
            val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
            val send = Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            context.startActivity(Intent.createChooser(send, "Export"))
        }
        SettingRow("Sign out") { vm.signOut() }
        SettingRow("Delete this phone's copy") { confirm = true }
        SectionLabel("Support")
        SettingRow("Help") { vm.go(Screen.Help) }
        SettingRow("Send feedback") { vm.go(Screen.Feedback) }
        Spacer(Modifier.height(12.dp))
    }
    if (confirm) {
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text("Delete everything on this phone?", fontFamily = Outfit) },
            text = { Text("Photos, chats, and the widget picture are removed.", fontFamily = Outfit) },
            confirmButton = {
                Text("Delete", color = Color(0xFFFF5C5C), fontFamily = Outfit, modifier = Modifier.clickable {
                    confirm = false
                    vm.store.reset()
                }.padding(8.dp))
            },
            dismissButton = {
                Text("Cancel", color = palette.fg, fontFamily = Outfit, modifier = Modifier.clickable { confirm = false }.padding(8.dp))
            },
        )
    }
}

@Composable
private fun SharePage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("A small thing, just for one friend.", color = palette.muted, fontFamily = Outfit)
        PastelCard(Peach, "Ask for a Moment", "Ask them to send a photo of lunch, a view, or right now.", Modifier.fillMaxWidth()) { vm.go(Screen.Ask()) }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            PastelCard(Lilac, "Doodle", "Draw something and send it.", Modifier.weight(1f).height(150.dp)) { vm.go(Screen.Doodle) }
            PastelCard(Mint, "Ping", "A nudge, nothing heavy.", Modifier.weight(1f).height(150.dp)) { vm.go(Screen.Ping) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            PastelCard(Sky, "This or That", "Two choices. One answer.", Modifier.weight(1f).height(150.dp)) { vm.go(Screen.Poll()) }
            PastelCard(Blush, "Together", "You each add a photo.", Modifier.weight(1f).height(150.dp)) { vm.go(Screen.Together()) }
        }
        if (model.friends.isEmpty()) Text("Add a friend before sending one of these.", color = palette.muted, fontFamily = Outfit)
    }
}

@Composable
private fun PastelCard(color: Color, title: String, body: String, modifier: Modifier, click: () -> Unit) {
    Column(modifier.clip(RoundedCornerShape(28.dp)).background(color).clickable(onClick = click).padding(16.dp)) {
        Text(title, color = Ink, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
        if (body.isNotBlank()) Text(body, color = Ink.copy(alpha = 0.75f), fontFamily = Outfit, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
    }
}

@Composable
private fun AskPage(vm: AppVm, model: Model, id: String?) {
    val existing = id?.let { wanted -> model.asks.find { it.id == wanted } }
    var prompt by remember { mutableStateOf(existing?.prompt ?: "What are you looking at right now?") }
    var friendId by remember { mutableStateOf(existing?.friendId ?: model.friends.firstOrNull()?.id.orEmpty()) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        if (existing?.photo != null) {
            Photo(existing.photo, Modifier.fillMaxWidth().aspectRatio(0.85f), 28.dp)
            Text(existing.prompt, color = LocalPalette.current.fg, fontFamily = Outfit, modifier = Modifier.padding(top = 12.dp))
            return
        }
        listOf("What are you looking at right now?", "Show me lunch.", "Send the view from your window.").forEach { option ->
            Choice(option, option == prompt, Modifier.padding(bottom = 8.dp)) { prompt = option }
        }
        Field(prompt, { prompt = it }, "Ask")
        Spacer(Modifier.height(12.dp))
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(16.dp))
        CreamButton("Send ask") {
            if (friendId.isBlank()) {
                vm.say("Pick a friend.")
                return@CreamButton
            }
            vm.store.sendAsk(friendId, prompt)
            vm.say("Asked. They'll see it when accounts connect.")
            vm.back()
        }
    }
}

@Composable
private fun PingPage(vm: AppVm, model: Model) {
    var friendId by remember { mutableStateOf(model.friends.firstOrNull()?.id.orEmpty()) }
    Column(Modifier.fillMaxSize().padding(20.dp)) {
        Text("Send a small nudge. No essay.", color = LocalPalette.current.muted, fontFamily = Outfit)
        Spacer(Modifier.height(16.dp))
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(16.dp))
        CreamButton("Ping") {
            if (friendId.isBlank()) {
                vm.say("Pick a friend.")
                return@CreamButton
            }
            vm.store.sendPing(friendId)
            vm.say("Pinged.")
            vm.back()
        }
    }
}

@Composable
private fun MoodStrip(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    Row(
        Modifier
            .fillMaxWidth()
            .padding(top = 10.dp)
            .clip(RoundedCornerShape(100))
            .background(palette.card)
            .clickable { vm.go(Screen.Mood) }
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(moodEmoji(model.mood), fontSize = 18.sp)
        Text(
            if (model.mood == null) "Set your mood" else moodLabel(model.mood),
            color = palette.fg,
            fontFamily = Outfit,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(start = 8.dp).weight(1f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        val partner = model.friendMoods.firstOrNull()
        if (partner != null) {
            Text(
                "${partner.name} · ${moodLabel(partner.mood)}",
                color = palette.muted,
                fontFamily = Outfit,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/**
 * Mood: publishes this account's mood to the shared backend and shows the
 * moods friends have published. Backed entirely by /api/v1/moods.
 */
@Composable
private fun MoodPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    var picked by remember { mutableStateOf(model.mood) }
    var noteText by remember { mutableStateOf(model.moodNote) }
    var minutes by remember { mutableIntStateOf(480) }
    LaunchedEffect(Unit) { vm.store.refreshMoods() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text("How is today?", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp)
        Text(
            "Only your friends can see this, and it clears on its own.",
            color = palette.muted,
            fontFamily = Outfit,
            fontSize = 14.sp,
            modifier = Modifier.padding(top = 6.dp, bottom = 14.dp),
        )
        MOODS.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { option ->
                    MoodChip(option, picked == option.key, Modifier.weight(1f)) { picked = option.key }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        Spacer(Modifier.height(8.dp))
        Field(noteText, { noteText = it.take(120) }, "Add a note (optional)")
        Spacer(Modifier.height(12.dp))
        Text("For how long", color = palette.muted, fontFamily = Outfit, fontSize = 13.sp, modifier = Modifier.padding(bottom = 6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(60 to "1 hour", 480 to "8 hours", 1440 to "1 day").forEach { (value, label) ->
                Choice(label, minutes == value, Modifier.weight(1f)) { minutes = value }
            }
        }
        Spacer(Modifier.height(16.dp))
        CreamButton("Share mood") {
            val choice = picked
            if (choice == null) {
                vm.say("Pick a mood first.")
                return@CreamButton
            }
            vm.say(vm.store.publishMood(choice, noteText, minutes))
        }
        if (model.mood != null) {
            Spacer(Modifier.height(8.dp))
            Choice("Clear my mood", false, Modifier.fillMaxWidth()) {
                picked = null
                noteText = ""
                vm.store.clearMood()
                vm.say("Mood cleared.")
            }
        }
        SectionLabel("Your circle right now")
        if (model.friendMoods.isEmpty()) {
            Text(
                "Nobody has shared a mood yet. Theirs will appear here as soon as they set one.",
                color = palette.muted,
                fontFamily = Outfit,
                modifier = Modifier.padding(vertical = 8.dp),
            )
        } else {
            model.friendMoods.forEach { friendMood ->
                Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(moodEmoji(friendMood.mood), fontSize = 26.sp)
                    Column(Modifier.padding(start = 12.dp).weight(1f)) {
                        Text(friendMood.name, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.SemiBold)
                        Text(
                            moodLabel(friendMood.mood) + if (friendMood.note.isNotBlank()) " · ${friendMood.note}" else "",
                            color = palette.muted,
                            fontFamily = Outfit,
                            fontSize = 13.sp,
                        )
                    }
                    Text(relTime(friendMood.at), color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Choice("Refresh", false, Modifier.fillMaxWidth()) { vm.store.refreshMoods() }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun MoodChip(option: MoodOption, on: Boolean, modifier: Modifier, click: () -> Unit) {
    val palette = LocalPalette.current
    Column(
        modifier
            .height(78.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(if (on) palette.cream else palette.card)
            .clickable(onClick = click)
            .padding(horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(option.emoji, fontSize = 22.sp)
        Text(
            option.label,
            color = if (on) palette.creamFg else palette.fg,
            fontFamily = Outfit,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 4.dp),
        )
    }
}

/**
 * Pulses: send a hug/heartbeat to a friend and read the ones received. Both
 * directions use /api/v1/pulses, so the other phone sees them too.
 */
@Composable
private fun PulsesPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    var friendId by remember { mutableStateOf(model.friends.firstOrNull()?.id.orEmpty()) }
    var picked by remember { mutableStateOf(PULSES.first().key) }
    var noteText by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { vm.store.refreshPulses() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text("Send a little something", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp)
        Text(
            "It arrives on their phone with a notification.",
            color = palette.muted,
            fontFamily = Outfit,
            fontSize = 14.sp,
            modifier = Modifier.padding(top = 6.dp, bottom = 14.dp),
        )
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(14.dp))
        PULSES.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { option ->
                    PulseChip(option, picked == option.key, Modifier.weight(1f)) { picked = option.key }
                }
                repeat(2 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        Spacer(Modifier.height(8.dp))
        Field(noteText, { noteText = it.take(80) }, "Add a few words (optional)")
        Spacer(Modifier.height(14.dp))
        CreamButton("Send") {
            if (friendId.isBlank()) {
                vm.say("Pick a friend first.")
                return@CreamButton
            }
            val name = model.friend(friendId)?.name ?: "them"
            vm.store.sendPulse(friendId, picked, noteText)
            noteText = ""
            vm.say("${pulseLabel(picked)} sent to $name.")
        }
        SectionLabel("Received")
        if (model.pulses.isEmpty()) {
            Text(
                "Nothing yet. Pulses from your circle show up here.",
                color = palette.muted,
                fontFamily = Outfit,
                modifier = Modifier.padding(vertical = 8.dp),
            )
        } else {
            model.pulses.take(40).forEach { pulse ->
                Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(pulseEmoji(pulse.kind), fontSize = 26.sp)
                    Column(Modifier.padding(start = 12.dp).weight(1f)) {
                        Text(pulse.fromName.ifBlank { "Friend" }, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.SemiBold)
                        Text(
                            pulseLabel(pulse.kind) + if (pulse.note.isNotBlank()) " · ${pulse.note}" else "",
                            color = palette.muted,
                            fontFamily = Outfit,
                            fontSize = 13.sp,
                        )
                    }
                    Text(relTime(pulse.at), color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Choice("Refresh", false, Modifier.fillMaxWidth()) { vm.store.refreshPulses() }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun PulseChip(option: MoodOption, on: Boolean, modifier: Modifier, click: () -> Unit) {
    val palette = LocalPalette.current
    Row(
        modifier
            .height(52.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(if (on) palette.cream else palette.card)
            .clickable(onClick = click)
            .padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(option.emoji, fontSize = 20.sp)
        Text(
            option.label,
            color = if (on) palette.creamFg else palette.fg,
            fontFamily = Outfit,
            fontWeight = FontWeight.SemiBold,
            fontSize = 13.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(start = 8.dp),
        )
    }
}

@Composable
private fun PollPage(vm: AppVm, model: Model, id: String?) {
    val existing = id?.let { wanted -> model.polls.find { it.id == wanted } }
    var a by remember { mutableStateOf("Coffee") }
    var b by remember { mutableStateOf("Tea") }
    var friendId by remember { mutableStateOf(model.friends.firstOrNull()?.id.orEmpty()) }
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        if (existing != null) {
            val friend = model.friend(existing.friendId)
            Text("${friend?.name ?: "They"} · ${existing.a} or ${existing.b}", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            Text(
                if (existing.theirs == null) "Waiting for an answer." else "${friend?.name ?: "They"} picked ${if (existing.theirs == "a") existing.a else existing.b}.",
                color = palette.muted,
                fontFamily = Outfit,
                modifier = Modifier.padding(top = 8.dp),
            )
            return
        }
        Field(a, { a = it }, "Option A")
        Spacer(Modifier.height(10.dp))
        Field(b, { b = it }, "Option B")
        Spacer(Modifier.height(12.dp))
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(16.dp))
        CreamButton("Send") {
            if (friendId.isBlank() || a.isBlank() || b.isBlank()) {
                vm.say("Add both options and a friend.")
                return@CreamButton
            }
            vm.store.sendPoll(friendId, a, b)
            vm.say("Sent.")
            vm.back()
        }
    }
}

@Composable
private fun TogetherPage(vm: AppVm, model: Model, id: String?) {
    val existing = id?.let { wanted -> model.togethers.find { it.id == wanted } }
    var friendId by remember { mutableStateOf(model.friends.firstOrNull()?.id.orEmpty()) }
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        if (existing != null) {
            val friend = model.friend(existing.friendId)
            if (existing.mine == null) {
                Text("Waiting for your photo. ${friend?.name ?: "They"} won't see a pair until you add yours.", color = palette.fg, fontFamily = Outfit)
                Spacer(Modifier.height(12.dp))
                CreamButton("Take yours") { vm.go(Screen.Camera("together", existing.id)) }
                Spacer(Modifier.height(8.dp))
                Choice("Cancel", false, Modifier.fillMaxWidth()) { vm.store.cancelTogether(existing.id); vm.back() }
            } else {
                Text("Together with ${friend?.name ?: "them"}", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp)
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Photo(existing.mine, Modifier.weight(1f).aspectRatio(0.75f), 24.dp)
                    Photo(existing.theirs, Modifier.weight(1f).aspectRatio(0.75f), 24.dp)
                }
            }
            return
        }
        Text("You each add one photo. Theirs stays hidden until yours is in.", color = palette.muted, fontFamily = Outfit)
        Spacer(Modifier.height(12.dp))
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(16.dp))
        CreamButton("Start") {
            if (friendId.isBlank()) {
                vm.say("Pick a friend.")
                return@CreamButton
            }
            val togetherId = vm.store.startTogether(friendId)
            if (togetherId.isBlank()) vm.say("Couldn't start that.") else vm.go(Screen.Camera("together", togetherId))
        }
    }
}

@Composable
private fun CameraPage(vm: AppVm, model: Model, screen: Screen.Camera) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    var shot by remember { mutableStateOf<String?>(null) }
    var caption by remember { mutableStateOf("") }
    var picked by remember { mutableStateOf(setOf<String>()) }
    val file = remember {
        File(context.cacheDir, "capture.jpg").apply { createNewFile() }
    }
    val uri = remember { FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file) }
    fun keep(bytes: ByteArray) {
        try {
            val path = vm.store.importBytes(bytes)
            shot?.let { vm.store.release(it) }
            shot = path
        } catch (error: Exception) {
            vm.say(error.message ?: "Couldn't open that photo.")
        }
    }
    val take = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        if (ok) keep(file.readBytes())
    }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { pickedUri: Uri? ->
        if (pickedUri == null) return@rememberLauncherForActivityResult
        val bytes = context.contentResolver.openInputStream(pickedUri)?.use { it.readBytes() } ?: return@rememberLauncherForActivityResult
        keep(bytes)
    }
    val permit = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) take.launch(uri) else vm.say("Camera is off. You can still choose a photo.")
    }
    fun shoot() {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED
        if (granted) take.launch(uri) else permit.launch(Manifest.permission.CAMERA)
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text(
            when (screen.mode) {
                "memory" -> "This stays private. It is not shared."
                "together" -> "Your half of the pair."
                else -> "They'll receive this photo."
            },
            color = palette.muted,
            fontFamily = Outfit,
        )
        Spacer(Modifier.height(12.dp))
        if (shot == null) {
            Box(Modifier.fillMaxWidth().aspectRatio(0.8f).clip(RoundedCornerShape(32.dp)).background(palette.card), contentAlignment = Alignment.Center) {
                Text("No photo yet", color = palette.muted, fontFamily = Outfit)
            }
        } else {
            Photo(shot, Modifier.fillMaxWidth().aspectRatio(0.8f), 32.dp)
        }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Choice("Take photo", false, Modifier.weight(1f)) { shoot() }
            Choice("Gallery", false, Modifier.weight(1f)) {
                gallery.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }
        }
        if (shot != null) {
            Spacer(Modifier.height(12.dp))
            Field(caption, { caption = it }, "Caption")
            if (screen.mode == "share") {
                Spacer(Modifier.height(12.dp))
                FriendPick(model, picked, false) { id ->
                    picked = if (id in picked) picked - id else picked + id
                }
            }
            Spacer(Modifier.height(16.dp))
            CreamButton(
                when (screen.mode) {
                    "memory" -> "Save memory"
                    "together" -> "Add my photo"
                    else -> "Share"
                },
            ) {
                val path = shot ?: return@CreamButton
                when (screen.mode) {
                    "memory" -> {
                        vm.store.saveMemory(path, caption)
                        vm.say("Saved. Only you can see it.")
                        vm.back()
                    }
                    "together" -> {
                        val id = screen.togetherId
                        if (id == null) vm.say("That pair expired.") else {
                            vm.store.completeTogether(id, path)
                            vm.say("Both photos are in.")
                            vm.back()
                        }
                    }
                    else -> {
                        if (picked.isEmpty()) {
                            vm.say("Pick who will receive it.")
                            return@CreamButton
                        }
                        vm.store.sendPhoto(path, picked.toList(), caption)
                        vm.say("Sent. Your widget updates when a photo comes back.")
                        vm.back()
                    }
                }
            }
            if (screen.mode == "share") {
                Spacer(Modifier.height(8.dp))
                Choice("Share to Drive", false, Modifier.fillMaxWidth()) {
                    val path = shot ?: return@Choice
                    shareOut(context, path, caption)
                }
                Text(
                    "Opens Google Drive, Messages, or any app. You choose who can open the photo.",
                    color = palette.muted,
                    fontFamily = Outfit,
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 8.dp),
                )
            }
            if (screen.mode == "share" && picked.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Choice("Show this photo on my widget", false, Modifier.fillMaxWidth()) {
                    val path = shot ?: return@Choice
                    vm.store.shareIncoming(path, picked.first(), caption.ifBlank { "From you" })
                    vm.say("It's on the home-screen widget.")
                }
            }
        }
    }
}

@Composable
private fun FriendsPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val me = model.profile
    var code by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text("Your code", color = palette.muted, fontFamily = Outfit)
        Text(me?.code ?: "", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
        Text("Sample codes on this phone: MAYA, OMAR, LINA.", color = palette.muted, fontFamily = Outfit, fontSize = 13.sp, modifier = Modifier.padding(bottom = 12.dp))

        Spacer(Modifier.height(16.dp))
        Field(code, { code = it }, "Add with a code")
        Spacer(Modifier.height(8.dp))
        CreamButton("Add code") {
            vm.say(vm.store.addByCode(code))
            code = ""
        }
        Spacer(Modifier.height(16.dp))
        Field(name, { name = it }, "Name")
        Spacer(Modifier.height(8.dp))
        Field(username, { username = it }, "Username")
        Spacer(Modifier.height(8.dp))
        CreamButton("Add friend") {
            vm.say(vm.store.addCustom(name, username))
            name = ""
            username = ""
        }
        model.friends.forEach { friend ->
            Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f).clickable { vm.go(Screen.Album(friend.id)) }) {
                    Text(friend.name, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold)
                    Text("@${friend.username}", color = palette.muted, fontFamily = Outfit, fontSize = 13.sp)
                }
                Text("Remove", color = palette.fg, fontFamily = Outfit, modifier = Modifier.clickable { vm.store.unfriend(friend.id) }.padding(8.dp))
            }
        }
    }
}

@Composable
private fun WidgetsPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    val preview = model.incoming().firstOrNull()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text("This is a real Android widget. Add it from here, or long-press your home screen and choose Widgets, then Emigo.", color = palette.muted, fontFamily = Outfit)
        Spacer(Modifier.height(12.dp))
        Box(Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(28.dp)).background(Color.Black)) {
            if (preview != null) Photo(preview.path, Modifier.fillMaxSize(), 28.dp)
            val friend = preview?.let { model.friend(it.authorId) }
            Text(
                if (friend != null && model.widgetNames) "${friend.name} · ${relTime(preview.at)}" else if (preview == null) "Waiting for a photo" else "",
                color = Color.White,
                fontFamily = Outfit,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.align(Alignment.BottomStart).padding(14.dp),
            )
        }
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Show name and time", color = palette.fg, fontFamily = Outfit, modifier = Modifier.weight(1f))
            Switch(checked = model.widgetNames, onCheckedChange = { vm.store.setWidgetChrome(it, model.widgetFit) }, colors = SwitchDefaults.colors(checkedTrackColor = Sun, checkedThumbColor = Ink))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Choice("Fill", !model.widgetFit, Modifier.weight(1f)) { vm.store.setWidgetChrome(model.widgetNames, false) }
            Choice("Fit", model.widgetFit, Modifier.weight(1f)) { vm.store.setWidgetChrome(model.widgetNames, true) }
        }
        Spacer(Modifier.height(12.dp))
        CreamButton("Add widget to home screen") {
            val manager = android.appwidget.AppWidgetManager.getInstance(context)
            val component = android.content.ComponentName(context, PhotoWidget::class.java)
            if (Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported) {
                manager.requestPinAppWidget(component, null, null)
            } else {
                Toast.makeText(context, "Long-press the home screen, then Widgets, then Emigo.", Toast.LENGTH_LONG).show()
            }
        }
        Spacer(Modifier.height(8.dp))

        Text("Sample friends reply on this phone so you can watch the widget change. A photo stays until the next one, or until you remove that friend.", color = palette.muted, fontFamily = Outfit, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
    }
}

@Composable
private fun DoodlePage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val bitmap = remember {
        Bitmap.createBitmap(800, 1000, Bitmap.Config.ARGB_8888).also { Canvas(it).drawColor(0xFFD4C2F3.toInt()) }
    }
    var tick by remember { mutableIntStateOf(0) }
    var color by remember { mutableStateOf(Ink) }
    var erase by remember { mutableStateOf(false) }
    var size by remember { mutableStateOf(IntSize(800, 1000)) }
    var friendId by remember { mutableStateOf(model.friends.firstOrNull()?.id.orEmpty()) }
    val paint = remember { Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND } }
    var last by remember { mutableStateOf(androidx.compose.ui.geometry.Offset.Zero) }
    Column(Modifier.fillMaxSize().padding(20.dp)) {
        Box(
            Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(28.dp))
                .background(Lilac)
                .onSizeChanged { size = it }
                .pointerInput(erase, color) {
                    detectDragGestures(
                        onDragStart = { last = it },
                        onDrag = { change, _ ->
                            val curr = change.position
                            val canvas = Canvas(bitmap)
                            paint.color = if (erase) 0xFFD4C2F3.toInt() else color.toArgb()
                            paint.strokeWidth = if (erase) 48f else 14f
                            val sx = bitmap.width / size.width.toFloat()
                            val sy = bitmap.height / size.height.toFloat()
                            canvas.drawLine(last.x * sx, last.y * sy, curr.x * sx, curr.y * sy, paint)
                            last = curr
                            tick += 1
                        },
                    )
                },
        ) {
            val image = remember(tick) { bitmap.asImageBitmap() }
            Image(image, "Doodle", Modifier.fillMaxSize())
        }
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(Ink, Color.White, Peach, Sun, Sky).forEach { swatch ->
                Box(Modifier.size(36.dp).clip(CircleShape).background(swatch).border(2.dp, if (color == swatch && !erase) palette.fg else Color.Transparent, CircleShape).clickable { color = swatch; erase = false })
            }
            Choice("Erase", erase, Modifier.height(36.dp)) { erase = !erase }
        }
        Spacer(Modifier.height(8.dp))
        FriendPick(model, setOf(friendId), true) { friendId = it }
        Spacer(Modifier.height(8.dp))
        CreamButton("Send doodle") {
            if (friendId.isBlank()) {
                vm.say("Pick a friend.")
                return@CreamButton
            }
            val copy = bitmap.copy(Bitmap.Config.ARGB_8888, false)
            vm.store.saveDoodle(copy, friendId)
            vm.say("Sent. It can show on your widget.")
            vm.back()
        }
    }
}

@Composable
private fun MomentPage(vm: AppVm, model: Model, id: String) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    if (id.startsWith("memory:")) {
        val memory = model.memories.find { it.id == id.removePrefix("memory:") }
        if (memory == null) {
            Missing("That memory is gone.")
            return
        }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
            Photo(memory.path, Modifier.fillMaxWidth().aspectRatio(0.8f), 28.dp)
            Text(memory.caption.ifBlank { "Private memory" }, color = palette.fg, fontFamily = Outfit, modifier = Modifier.padding(top = 12.dp))
            Text(relTime(memory.at), color = palette.muted, fontFamily = Outfit)
            Spacer(Modifier.height(12.dp))
            Choice("Delete", false, Modifier.fillMaxWidth()) {
                vm.store.deleteMemory(memory.id)
                vm.back()
            }
        }
        return
    }
    val moment = model.moments.find { it.id == id }
    if (moment == null) {
        Missing("That photo is no longer available.")
        return
    }
    val friend = model.friend(moment.authorId)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Photo(moment.path, Modifier.fillMaxWidth().aspectRatio(0.8f), 28.dp)
        Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(if (moment.authorId == "me") "You" else friend?.name ?: "Friend", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 20.sp, modifier = Modifier.weight(1f))
            Text(relTime(moment.at), color = palette.muted, fontFamily = Outfit)
        }
        if (moment.caption.isNotBlank()) Text(moment.caption, color = palette.fg, fontFamily = Outfit, modifier = Modifier.padding(top = 6.dp))
        Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Choice(if (moment.reaction.isBlank()) "Like" else "Liked", moment.reaction.isNotBlank(), Modifier.weight(1f)) { vm.store.react(moment.id) }
            if (moment.authorId == "me") {
                Choice("Share to Drive", false, Modifier.weight(1f)) { shareOut(context, moment.path, moment.caption) }
            }
            if (moment.authorId == "me" || friend != null) {
                Choice("Remove", false, Modifier.weight(1f)) {
                    vm.store.deleteMoment(moment.id)
                    vm.back()
                }
            }
        }
    }
}

@Composable
private fun AlbumPage(vm: AppVm, model: Model, friendId: String) {
    val friend = model.friend(friendId)
    val palette = LocalPalette.current
    LaunchedEffect(friendId) { vm.store.markFriendRead(friendId) }
    if (friend == null) {
        Missing("This person isn't in your circle.")
        return
    }
    val photos = model.moments.filter { it.authorId == friendId }.sortedByDescending { it.at }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text(friend.name, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
        Text("@${friend.username}", color = palette.muted, fontFamily = Outfit)
        Spacer(Modifier.height(12.dp))
        photos.forEach { moment ->
            Photo(moment.path, Modifier.fillMaxWidth().aspectRatio(0.9f).padding(bottom = 10.dp).clickable { vm.go(Screen.Moment(moment.id)) }, 28.dp)
        }
        if (photos.isEmpty()) Text("No photo yet.", color = palette.muted, fontFamily = Outfit)
        Spacer(Modifier.height(8.dp))
        Choice("Open chat", false, Modifier.fillMaxWidth()) { vm.go(Screen.Thread(friendId)) }
        Spacer(Modifier.height(8.dp))
        Choice("Block", false, Modifier.fillMaxWidth()) {
            vm.store.block(friendId)
            vm.say("Blocked. Their photos left the widget.")
            vm.back()
        }
    }
}

@Composable
private fun ThreadPage(vm: AppVm, model: Model, friendId: String) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    val friend = model.friend(friendId)
    var text by remember { mutableStateOf("") }
    LaunchedEffect(friendId) { vm.store.markThreadRead(friendId) }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@rememberLauncherForActivityResult
        val path = vm.store.importBytes(bytes)
        vm.store.sendChatImage(friendId, path)
    }
    if (friend == null) {
        Missing("That chat is closed.")
        return
    }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
            model.messages.filter { it.friendId == friendId }.sortedBy { it.at }.forEach { message ->
                val mine = message.mine
                Column(
                    Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
                ) {
                    Column(
                        Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(if (mine) palette.cream else palette.card)
                            .padding(10.dp),
                    ) {
                        if (message.image != null) Photo(message.image, Modifier.size(180.dp), 16.dp)
                        if (message.text.isNotBlank()) {
                            Text(message.text, color = if (mine) palette.creamFg else palette.fg, fontFamily = Outfit)
                        }
                    }
                    Text(
                        if (mine) "Delivered · ${relTime(message.at)}" else relTime(message.at),
                        color = palette.muted,
                        fontFamily = Outfit,
                        fontSize = 11.sp,
                    )
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 8.dp)) {
            Choice("Photo", false, Modifier) {
                gallery.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }
            Box(Modifier.weight(1f).padding(horizontal = 8.dp)) {
                Field(text, { text = it }, "Message")
            }
            Choice("Send", true, Modifier) {
                val outgoing = text
                vm.store.sendChat(friendId, outgoing)
                text = ""
            }
        }
    }
}

@Composable
private fun EditPage(vm: AppVm, model: Model) {
    val me = model.profile ?: return
    val context = LocalContext.current
    var name by remember { mutableStateOf(me.name) }
    var username by remember { mutableStateOf(me.username) }
    var bio by remember { mutableStateOf(me.bio) }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@rememberLauncherForActivityResult
        vm.store.setAvatar(vm.store.importBytes(bytes))
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Box(Modifier.clickable {
            gallery.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        }) { Avatar(model.profile?.avatar, name) }
        Spacer(Modifier.height(12.dp))
        Field(name, { name = it }, "Name")
        Spacer(Modifier.height(8.dp))
        Field(username, { username = it }, "Username")
        Spacer(Modifier.height(8.dp))
        Field(bio, { bio = it }, "Bio")
        Spacer(Modifier.height(16.dp))
        CreamButton("Save") {
            try {
                vm.store.saveProfile(name, username, bio)
                vm.say("Saved.")
                vm.back()
            } catch (error: IllegalArgumentException) {
                vm.say(error.message ?: "Check that.")
            }
        }
    }
}

@Composable
private fun BlockedPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        if (model.blocked.isEmpty()) Text("No blocked accounts.", color = palette.muted, fontFamily = Outfit)
        model.blocked.forEach { person ->
            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${person.name} · @${person.username}", color = palette.fg, fontFamily = Outfit, modifier = Modifier.weight(1f))
                Text("Unblock", color = palette.fg, fontFamily = Outfit, modifier = Modifier.clickable { vm.store.unblock(person.id) }.padding(8.dp))
            }
        }
    }
}

@Composable
private fun NotesPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    LaunchedEffect(Unit) { vm.store.readNotes() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        if (model.notes.isEmpty()) Text("Nothing new.", color = palette.muted, fontFamily = Outfit)
        model.notes.forEach { note ->
            Column(Modifier.fillMaxWidth().clickable { vm.openHref(note.href) }.padding(vertical = 12.dp)) {
                Text(note.title, color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold)
                Text(note.body, color = palette.muted, fontFamily = Outfit)
                Text(relTime(note.at), color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
            }
        }
    }
}

@Composable
private fun PolicyPage() {
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp)) {
        Text(
            "Emigo on this phone keeps photos in the app's private storage. They are not uploaded. The home-screen widget reads that same private cache and drops a photo if you remove the friend, block them, or delete the account on this phone. Sample friends exist only on this device so you can try the widget. This build does not ask for location, contacts, or the microphone.",
            color = palette.fg,
            fontFamily = Outfit,
            lineHeight = 22.sp,
        )
    }
}

@Composable
private fun HelpPage(model: Model) {
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Add the widget", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp)
        Text("1. Open Widgets in settings, or long-press the home screen.\n2. Choose Emigo and pick a size.\n3. Choose anyone, or one friend.\n4. When a new photo arrives, the widget swaps to it. It keeps the last photo if you are offline.", color = palette.fg, fontFamily = Outfit)
        Text("Your code is ${model.profile?.code ?: ""}. On this phone, MAYA, OMAR, and LINA add a sample circle. Photos you take with Save memory stay private.", color = palette.muted, fontFamily = Outfit)
    }
}

@Composable
private fun FeedbackPage(vm: AppVm) {
    var text by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().padding(20.dp)) {
        Field(text, { text = it }, "What should change?")
        Spacer(Modifier.height(12.dp))
        CreamButton("Save feedback") {
            vm.store.addFeedback(text)
            vm.say("Saved on this phone.")
            vm.back()
        }
    }
}

@Composable
private fun GoldPage() {
    val palette = LocalPalette.current
    Column(Modifier.fillMaxSize().padding(20.dp)) {
        Text("You're on Free.", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
        Text("Emigo Gold isn't for sale in this build. Nothing here will charge you.", color = palette.muted, fontFamily = Outfit, modifier = Modifier.padding(top = 8.dp))
    }
}

@Composable
private fun Missing(text: String) {
    Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
        Text(text, color = LocalPalette.current.muted, fontFamily = Outfit, textAlign = TextAlign.Center)
    }
}

@Composable
private fun Photo(path: String?, modifier: Modifier, radius: androidx.compose.ui.unit.Dp) {
    val palette = LocalPalette.current
    val bitmap = remember(path) {
        if (path.isNullOrBlank() || !File(path).exists()) null else BitmapFactory.decodeFile(path)?.asImageBitmap()
    }
    Box(modifier.clip(RoundedCornerShape(radius)).background(palette.card)) {
        if (bitmap != null) Image(bitmap, contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
    }
}

@Composable
private fun Avatar(path: String?, name: String) {
    val palette = LocalPalette.current
    Box(Modifier.size(56.dp).clip(CircleShape).background(palette.card), contentAlignment = Alignment.Center) {
        val bitmap = remember(path) { if (path != null && File(path).exists()) BitmapFactory.decodeFile(path)?.asImageBitmap() else null }
        if (bitmap != null) Image(bitmap, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        else Text(name.take(1).uppercase(), color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.Bold)
    }
}

/** One line for Settings: who the pairing is with, or what is waiting. */
private fun pairLine(pair: Pairing): String = when {
    pair.active -> pair.partner?.let { "${it.nickname.ifBlank { it.name }} · ${pair.days} days" } ?: "Connected"
    pair.direction == "incoming" -> "A request is waiting"
    pair.direction == "outgoing" -> "Waiting for an answer"
    else -> "Pair with one person"
}

/** The partner presence card at the top of Home. */
@Composable
private fun PairCard(pair: Pairing, click: () -> Unit) {
    val palette = LocalPalette.current
    val partner = pair.partner
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(palette.card)
            .clickable(onClick = click)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (partner != null) {
            Avatar(null, partner.name)
        } else {
            Text("\uD83D\uDC9E", fontSize = 22.sp, modifier = Modifier.padding(horizontal = 10.dp))
        }
        Column(Modifier.padding(start = 12.dp).weight(1f)) {
            Text(
                partner?.let { it.nickname.ifBlank { it.name } } ?: "Emigo is for two",
                color = palette.fg,
                fontFamily = Outfit,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 17.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                when {
                    pair.active -> listOfNotNull(
                        pair.relationship.ifBlank { null },
                        "${pair.days} ${if (pair.days == 1) "day" else "days"} together",
                        partner?.mood?.let { moodLabel(it) },
                    ).joinToString(" · ")
                    pair.direction == "incoming" -> "${partner?.name ?: "Someone"} wants to be your person"
                    pair.direction == "outgoing" -> "Waiting for ${partner?.name ?: "them"}"
                    else -> "Pair with your person — both of you have to agree"
                },
                color = palette.muted,
                fontFamily = Outfit,
                fontSize = 13.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/**
 * The two-person connection, backed entirely by /api/v1/pair: a single-use
 * invite code, mutual acceptance, nicknames, relationship name, and voluntary
 * disconnection that explains what happens to shared data.
 */
@Composable
private fun PairPage(vm: AppVm, model: Model) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    val pair = model.pair
    val partner = pair.partner
    var entered by remember { mutableStateOf("") }
    var nickname by remember(pair.linkId) { mutableStateOf(partner?.nickname.orEmpty()) }
    var relationship by remember(pair.linkId) { mutableStateOf(pair.relationship) }
    var confirmEnd by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { vm.store.refreshPair() }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        when {
            pair.active && partner != null -> {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Avatar(null, partner.name)
                    Column(Modifier.padding(start = 12.dp)) {
                        Text(
                            pair.relationship.ifBlank { "Your person" },
                            color = palette.muted,
                            fontFamily = Outfit,
                            fontSize = 12.sp,
                        )
                        Text(
                            partner.nickname.ifBlank { partner.name },
                            color = palette.fg,
                            fontFamily = Outfit,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 24.sp,
                        )
                        if (partner.nicknameForMe.isNotBlank()) {
                            Text(
                                "They call you ${partner.nicknameForMe}",
                                color = palette.muted,
                                fontFamily = Outfit,
                                fontSize = 13.sp,
                            )
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(20.dp)).background(palette.card).padding(14.dp),
                    ) {
                        Text("Days together", color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
                        Text("${pair.days}", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp)
                    }
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(20.dp)).background(palette.card).padding(14.dp),
                    ) {
                        Text("Right now", color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
                        Text(
                            partner.mood?.let { moodLabel(it) } ?: "No mood shared",
                            color = palette.fg,
                            fontFamily = Outfit,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (partner.moodNote.isNotBlank()) {
                            Text(
                                partner.moodNote,
                                color = palette.muted,
                                fontFamily = Outfit,
                                fontSize = 12.sp,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
                if (pair.since.isNotBlank()) {
                    Text("Together since ${pair.since}", color = palette.muted, fontFamily = Outfit, fontSize = 13.sp)
                }
                SectionLabel("Just for the two of you")
                Field(nickname, { nickname = it.take(40) }, "Your name for them")
                Field(relationship, { relationship = it.take(60) }, "What you call this")
                CreamButton("Save") { vm.store.savePair(nickname, relationship) }
                SectionLabel("Disconnect")
                Text(pair.policy, color = palette.muted, fontFamily = Outfit, fontSize = 13.sp)
                Choice("Disconnect from ${partner.name}", false, Modifier.fillMaxWidth()) { confirmEnd = true }
            }

            pair.direction == "incoming" && partner != null -> {
                Text(
                    "${partner.name} wants to be your person",
                    color = palette.fg,
                    fontFamily = Outfit,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 24.sp,
                )
                Text(
                    "Accepting opens a private space only the two of you can see.",
                    color = palette.muted,
                    fontFamily = Outfit,
                )
                CreamButton("Accept") { vm.store.answerPair(pair.linkId, true) }
                Choice("Not now", false, Modifier.fillMaxWidth()) { vm.store.answerPair(pair.linkId, false) }
            }

            pair.direction == "outgoing" && partner != null -> {
                Text(
                    "Waiting for ${partner.name}",
                    color = palette.fg,
                    fontFamily = Outfit,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 24.sp,
                )
                Text(
                    "They have your request. Nothing is shared until they accept it.",
                    color = palette.muted,
                    fontFamily = Outfit,
                )
                Choice("Cancel request", false, Modifier.fillMaxWidth()) { vm.store.cancelPair(pair.linkId) }
            }

            else -> {
                Text(
                    "One person, one private world",
                    color = palette.fg,
                    fontFamily = Outfit,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 26.sp,
                )
                Text(
                    "Emigo is built for two. Pair with a single-use code — either of you can create it, and both of you have to agree before anything is shared.",
                    color = palette.muted,
                    fontFamily = Outfit,
                    fontSize = 14.sp,
                )
                if (pair.inviteCode.isNotBlank()) {
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(palette.card).padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text("Your code", color = palette.muted, fontFamily = Outfit, fontSize = 12.sp)
                        Text(
                            pair.inviteCode,
                            color = palette.fg,
                            fontFamily = Outfit,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 30.sp,
                            letterSpacing = 4.sp,
                        )
                        val days = ((pair.inviteUntil - System.currentTimeMillis()) / 86_400_000L).coerceAtLeast(0L)
                        Text(
                            "Single use · ${if (days <= 0L) "expires today" else "${days + 1} days left"}",
                            color = palette.muted,
                            fontFamily = Outfit,
                            fontSize = 12.sp,
                        )
                        Choice("Copy code", false, Modifier.fillMaxWidth().padding(top = 8.dp)) {
                            val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as? android.content.ClipboardManager
                            clipboard?.setPrimaryClip(ClipData.newPlainText("Emigo pairing code", pair.inviteCode))
                            vm.say("Code copied.")
                        }
                    }
                }
                CreamButton(if (pair.inviteCode.isBlank()) "Create a pairing code" else "Make a new code") {
                    vm.store.createPairInvite()
                }
                SectionLabel("Have their code?")
                Field(entered, { entered = it.uppercase().take(16) }, "Pairing code")
                CreamButton("Send request") { vm.store.requestPair(entered) }
                Text(
                    "Sending a request does not connect you. They see it and accept or decline it themselves.",
                    color = palette.muted,
                    fontFamily = Outfit,
                    fontSize = 12.sp,
                )
            }
        }
    }

    if (confirmEnd) {
        AlertDialog(
            onDismissRequest = { confirmEnd = false },
            title = { Text("Disconnect?", fontFamily = Outfit) },
            text = { Text(pair.policy, fontFamily = Outfit) },
            confirmButton = {
                Text(
                    "Disconnect",
                    color = Color(0xFFFF5C5C),
                    fontFamily = Outfit,
                    modifier = Modifier.clickable {
                        confirmEnd = false
                        vm.store.disconnectPair()
                    }.padding(8.dp),
                )
            },
            dismissButton = {
                Text(
                    "Keep it",
                    color = palette.fg,
                    fontFamily = Outfit,
                    modifier = Modifier.clickable { confirmEnd = false }.padding(8.dp),
                )
            },
        )
    }
}

@Composable
private fun CreamButton(label: String, click: () -> Unit) {
    val palette = LocalPalette.current
    Box(
        Modifier.fillMaxWidth().height(54.dp).clip(RoundedCornerShape(100)).background(palette.cream).clickable(onClick = click),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = palette.creamFg, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 16.sp)
    }
}

@Composable
private fun Choice(label: String, on: Boolean, modifier: Modifier, click: () -> Unit) {
    val palette = LocalPalette.current
    Box(
        modifier.height(44.dp).clip(RoundedCornerShape(100)).background(if (on) palette.cream else palette.card).clickable(onClick = click).padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = if (on) palette.creamFg else palette.fg, fontFamily = Outfit, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun Field(value: String, onChange: (String) -> Unit, hint: String) {
    val palette = LocalPalette.current
    BasicTextField(
        value = value,
        onValueChange = onChange,
        textStyle = TextStyle(color = palette.fg, fontFamily = Outfit, fontSize = 16.sp),
        cursorBrush = SolidColor(Sun),
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(palette.nav).border(1.dp, palette.line, RoundedCornerShape(18.dp)).padding(horizontal = 14.dp, vertical = 14.dp),
        decorationBox = { inner ->
            if (value.isEmpty()) Text(hint, color = palette.muted, fontFamily = Outfit)
            inner()
        },
    )
}

@Composable
private fun FriendPick(model: Model, selected: Set<String>, single: Boolean, onPick: (String) -> Unit) {
    val palette = LocalPalette.current
    if (model.friends.isEmpty()) {
        Text("No friends yet.", color = palette.muted, fontFamily = Outfit)
        return
    }
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        model.friends.forEach { friend ->
            Choice(friend.name, friend.id in selected, Modifier) {
                if (single) onPick(friend.id) else onPick(friend.id)
            }
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(text, color = LocalPalette.current.muted, fontFamily = Outfit, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.padding(top = 16.dp, bottom = 4.dp))
}

@Composable
private fun SettingRow(title: String, detail: String? = null, click: () -> Unit) {
    val palette = LocalPalette.current
    Row(Modifier.fillMaxWidth().clickable(onClick = click).padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, color = palette.fg, fontFamily = Outfit, modifier = Modifier.weight(1f))
        if (detail != null) Text(detail, color = palette.muted, fontFamily = Outfit, fontSize = 13.sp)
    }
}

private fun shareOut(context: android.content.Context, path: String, caption: String) {
    val file = java.io.File(path)
    val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "image/jpeg"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_TEXT, caption.ifBlank { "A photo from Emigo" })
        clipData = ClipData.newRawUri("Emigo photo", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    val targets = context.packageManager.queryIntentActivities(send, 0)
    for (target in targets) {
        context.grantUriPermission(target.activityInfo.packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(send, "Share photo").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

private fun dayLabel(at: Long): String {
    val day = Calendar.getInstance().apply { timeInMillis = at }
    val today = Calendar.getInstance()
    if (day.get(Calendar.YEAR) == today.get(Calendar.YEAR) && day.get(Calendar.DAY_OF_YEAR) == today.get(Calendar.DAY_OF_YEAR)) return "Today"
    return "${day.get(Calendar.MONTH) + 1}/${day.get(Calendar.DAY_OF_MONTH)}"
}

/**
 * Sign in to the shared Emigo backend. The account created here also works in
 * the web app — same backend, same data.
 */
@Composable
private fun AuthPage(vm: AppVm) {
    val palette = LocalPalette.current
    var register by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var server by remember { mutableStateOf(vm.store.session.baseUrl) }
    var serverError by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .imePadding()
            .padding(24.dp),
    ) {
        Spacer(Modifier.height(48.dp))
        Text("Emigo", color = palette.fg, fontFamily = Outfit, fontWeight = FontWeight.ExtraBold, fontSize = 40.sp)
        Text(
            "Stay close, wherever you are.",
            color = palette.muted,
            fontFamily = Outfit,
            fontSize = 16.sp,
            modifier = Modifier.padding(top = 6.dp, bottom = 28.dp),
        )
        if (register) {
            Field(name, { name = it }, "Your name")
            Spacer(Modifier.height(10.dp))
        }
        Field(email, { email = it }, "Email")
        Spacer(Modifier.height(10.dp))
        Field(password, { password = it }, "Password (8+ characters)")
        Spacer(Modifier.height(10.dp))
        Field(server, { server = it; serverError = false }, "Server address")
        if (serverError) {
            Text("Enter an HTTPS server address.", color = palette.fg, fontSize = 13.sp)
        }
        Spacer(Modifier.height(20.dp))
        CreamButton(if (busy) "Please wait…" else if (register) "Create account" else "Sign in") {
            if (busy) return@CreamButton
            if (!vm.store.session.selectServer(server)) {
                serverError = true
                return@CreamButton
            }
            busy = true
            vm.authenticate(email, password, name, register) { busy = false }
        }
        Spacer(Modifier.height(14.dp))
        Text(
            if (register) "I already have an account" else "Create an account",
            color = palette.cream,
            fontFamily = Outfit,
            modifier = Modifier.clickable { register = !register },
        )
        Spacer(Modifier.height(10.dp))
        Text(
            "This account is shared with the Emigo web app. The server defaults to the emulator's host address — change it when testing on a real phone.",
            color = palette.muted,
            fontFamily = Outfit,
            fontSize = 12.sp,
        )
    }
}
