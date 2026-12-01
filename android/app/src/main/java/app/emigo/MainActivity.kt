package app.emigo

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

sealed interface Screen {
    data object Main : Screen
    data object Share : Screen
    data class Camera(val mode: String, val togetherId: String? = null) : Screen
    data object Friends : Screen
    data object Widgets : Screen
    data object Doodle : Screen
    data class Ask(val id: String? = null) : Screen
    data object Ping : Screen
    data object Mood : Screen
    data object Pulses : Screen
    data object Pair : Screen
    data class Poll(val id: String? = null) : Screen
    data class Together(val id: String? = null) : Screen
    data class Moment(val id: String) : Screen
    data class Album(val friendId: String) : Screen
    data class Thread(val friendId: String) : Screen
    data object Edit : Screen
    data object Blocked : Screen
    data object Policy : Screen
    data object Help : Screen
    data object Feedback : Screen
    data object Gold : Screen
    data object Notes : Screen
}

enum class Tab { Home, Moments, Memories, Chat, Settings }

class AppVm(app: android.app.Application) : AndroidViewModel(app) {
    val store = (app as EmigoApp).store
    val stack = mutableStateListOf<Screen>(Screen.Main)
    var tab by mutableStateOf(Tab.Home)
    var banner by mutableStateOf("")
    var authed by mutableStateOf(store.signedIn)

    /** Foreground sync: keeps chats, moments and widget photos fresh. */
    init {
        viewModelScope.launch {
            while (true) {
                if (authed) store.sync()
                delay(SYNC_INTERVAL_MS)
            }
        }
    }

    /**
     * Sign in (or create an account) against the shared Emigo backend, then pull
     * this account's data. Nothing is granted locally that the server did not
     * return.
     */
    fun authenticate(email: String, password: String, name: String, register: Boolean, done: () -> Unit) {
        viewModelScope.launch {
            if (email.isBlank() || password.length < 8) {
                say("Use a valid email and a password of 8+ characters.")
                done()
                return@launch
            }
            val reply = if (register) {
                store.api.signUp(name.ifBlank { "Friend" }, email, password)
            } else {
                store.api.signIn(email, password)
            }
            if (!reply.ok) {
                say(reply.message() ?: "Couldn't sign in.")
                done()
                return@launch
            }
            authed = true
            val issue = store.sync()
            if (issue != null) say(issue)
            store.api.registerDevice(null)
            done()
        }
    }

    fun signOut() {
        store.signOut()
        authed = false
    }

    fun go(screen: Screen) {
        stack.add(screen)
    }

    fun back() {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }

    fun root(next: Tab) {
        tab = next
        stack.clear()
        stack.add(Screen.Main)
    }

    fun say(message: String) {
        banner = message
        viewModelScope.launch {
            delay(2600)
            if (banner == message) banner = ""
        }
    }

    fun openHref(href: String) {
        when {
            href.startsWith("moment:") -> go(Screen.Moment(href.removePrefix("moment:")))
            href.startsWith("thread:") -> go(Screen.Thread(href.removePrefix("thread:")))
            href.startsWith("album:") -> go(Screen.Album(href.removePrefix("album:")))
            href.startsWith("poll:") -> go(Screen.Poll(href.removePrefix("poll:")))
            href.startsWith("together:") -> go(Screen.Together(href.removePrefix("together:")))
            href.startsWith("ask:") -> go(Screen.Ask(href.removePrefix("ask:")))
            href == "widgets" -> go(Screen.Widgets)
            href == "mood" -> go(Screen.Mood)
            href == "pulses" -> go(Screen.Pulses)
            href == "pair" -> go(Screen.Pair)
            href == "home" -> root(Tab.Home)
            else -> go(Screen.Notes)
        }
    }

    fun consume(intent: Intent?) {
        val open = intent?.getStringExtra("open") ?: return
        intent.removeExtra("open")
        when (open) {
            "moment" -> go(Screen.Moment(intent.getStringExtra("momentId") ?: return))
            "thread" -> go(Screen.Thread(intent.getStringExtra("friendId") ?: return))
            "poll" -> go(Screen.Poll(intent.getStringExtra("pollId")))
            "widgets" -> go(Screen.Widgets)
            else -> root(Tab.Home)
        }
    }

    fun later(block: () -> Unit) {
        viewModelScope.launch {
            delay(900)
            block()
        }
    }

    private companion object {
        const val SYNC_INTERVAL_MS = 20_000L
    }
}

class MainActivity : ComponentActivity() {
    private val vm by viewModels<AppVm>()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) vm.consume(intent)
        setContent { EmigoRoot(vm) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        vm.consume(intent)
    }
}
