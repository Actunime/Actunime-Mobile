package expo.modules.actunimeerrors

import io.sentry.SentryEvent
import io.sentry.protocol.App
import io.sentry.protocol.Device

/** Rapport technique seul : ni compte, ni identifiant d'appareil, ni adresse lue. Mêmes règles que `src/lib/error-event.ts`. */
object EventCleaner {
  private val url = Regex("""\b[a-z][a-z\d+.-]*://[^\s"'<>)]+""", RegexOption.IGNORE_CASE)
  private val email = Regex("""[\w.+-]+@[\w-]+\.[\w.-]+""")
  private val quoted = Regex("«[^»]*»")

  fun scrub(text: String): String =
    text.replace(url, "[adresse]").replace(email, "[courriel]").replace(quoted, "« … »")

  fun clean(event: SentryEvent): SentryEvent {
    event.user = null
    event.request = null
    event.serverName = null
    event.breadcrumbs = null
    event.setExtras(null)
    event.message?.let {
      it.message = it.message?.let(::scrub)
      it.formatted = it.formatted?.let(::scrub)
      it.params = null
    }
    event.exceptions?.forEach { it.value = it.value?.let(::scrub) }

    val device = event.contexts.device
    val app = event.contexts.app
    val os = event.contexts.operatingSystem
    event.contexts.keys().toList().forEach { event.contexts.remove(it) }
    os?.let { event.contexts.setOperatingSystem(it) }
    device?.let {
      event.contexts.setDevice(
        Device().apply {
          manufacturer = it.manufacturer
          brand = it.brand
          model = it.model
          archs = it.archs
          memorySize = it.memorySize
          isLowMemory = it.isLowMemory
        },
      )
    }
    app?.let {
      event.contexts.setApp(
        App().apply {
          appVersion = it.appVersion
          appBuild = it.appBuild
          inForeground = it.inForeground
        },
      )
    }
    event.setTag("app", "mobile")
    return event
  }
}
