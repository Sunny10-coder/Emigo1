package app.emigo

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class WidgetConfigureActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val widgetId = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
            ?: AppWidgetManager.INVALID_APPWIDGET_ID
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }
        setResult(Activity.RESULT_CANCELED)
        val store = (application as EmigoApp).store
        setContent {
            val model by store.state.collectAsState()
            Column(
                Modifier
                    .fillMaxSize()
                    .background(Color.Black)
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
            ) {
                Text("Emigo widget", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp)
                Text(
                    "Whose photo should this one show?",
                    color = Color(0xFF929292),
                    modifier = Modifier.padding(top = 8.dp, bottom = 18.dp),
                )
                ChoiceRow("Latest from anyone") {
                    store.setWidgetFriend(widgetId, null)
                    finishOk(widgetId)
                }
                model.friends.forEach { friend ->
                    Spacer(Modifier.height(8.dp))
                    ChoiceRow(friend.name) {
                        store.setWidgetFriend(widgetId, friend.id)
                        finishOk(widgetId)
                    }
                }
                if (model.friends.isEmpty()) {
                    Text("Add a friend in Emigo first. You can still place the widget.", color = Color(0xFF929292), modifier = Modifier.padding(top = 12.dp))
                }
            }
        }
    }

    private fun finishOk(widgetId: Int) {
        Widgets.update(this, AppWidgetManager.getInstance(this), widgetId)
        setResult(Activity.RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId))
        finish()
    }
}

@androidx.compose.runtime.Composable
private fun ChoiceRow(label: String, click: () -> Unit) {
    Text(
        label,
        color = Color(0xFF161616),
        fontWeight = FontWeight.Bold,
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFFFCFAF5), androidx.compose.foundation.shape.RoundedCornerShape(100))
            .clickable(onClick = click)
            .padding(vertical = 16.dp),
        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
    )
}
