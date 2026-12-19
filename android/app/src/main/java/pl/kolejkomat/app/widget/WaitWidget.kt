package pl.kolejkomat.app.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import pl.kolejkomat.app.MainActivity
import pl.kolejkomat.app.WidgetBridgePlugin

/** Snapshot written by the app (WidgetBridgePlugin) — the widget only reads it. */
data class WidgetData(
    val label: String,
    val where: String,
    val place: String,
    val days: Int?,
    val delta: Int?,
    val updatedAt: Long,
)

fun readWidgetData(context: Context): WidgetData? {
    val p = context.getSharedPreferences(WidgetBridgePlugin.PREFS, Context.MODE_PRIVATE)
    val label = p.getString("label", null) ?: return null
    if (label.isEmpty()) return null
    return WidgetData(
        label = label,
        where = p.getString("where", "") ?: "",
        place = p.getString("place", "") ?: "",
        days = if (p.contains("days")) p.getInt("days", 0) else null,
        delta = if (p.contains("delta")) p.getInt("delta", 0) else null,
        updatedAt = p.getLong("updatedAt", 0L),
    )
}

/** Colour bands from the spec (<30, 30–90, 90–180, >180). */
private fun waitColor(days: Int?): Color = when {
    days == null -> Color(0xFF5F6B70)
    days < 30 -> Color(0xFF2E7D4F)
    days <= 90 -> Color(0xFF8A6A00)
    days <= 180 -> Color(0xFFB5561A)
    else -> Color(0xFFB3261E)
}

private fun daysWord(days: Int): String = if (days == 1) "dzień" else "dni"

/**
 * Home-screen widget (Jetpack Glance): shortest wait for one watched search.
 * Tapping opens the app on the Obserwowane tab.
 */
class WaitWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val data = readWidgetData(context)
        provideContent {
            GlanceTheme {
                Content(context, data)
            }
        }
    }

    @Composable
    private fun Content(context: Context, data: WidgetData?) {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            setData(Uri.parse("kolejkomat://open/tabs/watches"))
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val bg = ColorProvider(Color(0xFFFBF8F4))
        val ink = ColorProvider(Color(0xFF1B2629))
        val muted = ColorProvider(Color(0xFF5F6B70))
        val description = if (data?.days != null) {
            "${data.label}, ${data.where}: około ${data.days} ${daysWord(data.days)}"
        } else {
            "Kolejkomat: brak obserwowanych wyszukiwań"
        }

        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(bg)
                .cornerRadius(20.dp)
                .padding(14.dp)
                .clickable(actionStartActivity(intent))
                .semantics { contentDescription = description },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (data == null) {
                Text("Kolejkomat", style = TextStyle(fontWeight = FontWeight.Bold, fontSize = 15.sp, color = ink))
                Text("Obserwuj wyszukiwanie, aby zobaczyć tu najkrótszy termin.", style = TextStyle(fontSize = 13.sp, color = muted))
                return@Column
            }
            Text(data.label, maxLines = 1, style = TextStyle(fontWeight = FontWeight.Bold, fontSize = 14.sp, color = ink))
            Text(data.where, maxLines = 1, style = TextStyle(fontSize = 12.sp, color = muted))
            Row(verticalAlignment = Alignment.Bottom, modifier = GlanceModifier.padding(top = 4.dp)) {
                Text(
                    data.days?.toString() ?: "—",
                    style = TextStyle(fontWeight = FontWeight.Bold, fontSize = 34.sp, color = ColorProvider(waitColor(data.days))),
                )
                Spacer(GlanceModifier.width(6.dp))
                Column {
                    Text(if (data.days != null) daysWord(data.days) else "brak prognozy", style = TextStyle(fontSize = 13.sp, color = ink))
                    data.delta?.takeIf { it != 0 }?.let {
                        Text(
                            if (it < 0) "↓ krócej o ${-it}" else "↑ dłużej o $it",
                            style = TextStyle(fontSize = 12.sp, color = ColorProvider(if (it < 0) Color(0xFF2E7D4F) else Color(0xFFB3261E))),
                        )
                    }
                }
            }
            if (data.place.isNotEmpty()) {
                Text(data.place, maxLines = 1, style = TextStyle(fontSize = 12.sp, color = muted))
            }
        }
    }
}

class WaitWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = WaitWidget()
}

object WaitWidgetUpdater {
    @JvmStatic
    fun updateAll(context: Context) {
        CoroutineScope(Dispatchers.Default).launch {
            if (GlanceAppWidgetManager(context).getGlanceIds(WaitWidget::class.java).isNotEmpty()) {
                WaitWidget().updateAll(context)
            }
        }
    }
}
