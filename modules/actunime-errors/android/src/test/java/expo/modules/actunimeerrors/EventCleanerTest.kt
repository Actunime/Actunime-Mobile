package expo.modules.actunimeerrors

import io.sentry.Breadcrumb
import io.sentry.SentryEvent
import io.sentry.protocol.Device
import io.sentry.protocol.SentryException
import io.sentry.protocol.User
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class EventCleanerTest {
  @Test
  fun `les adresses, courriels et titres sont masqués`() {
    assertEquals(
      "Échec sur [adresse] pour [courriel], « … »",
      EventCleaner.scrub("Échec sur https://site.example/chapitre-3?x=1 pour a@b.fr, « Mon titre »"),
    )
    assertEquals("[adresse] refusé", EventCleaner.scrub("intent://lecture/12 refusé"))
  }

  @Test
  fun `ni compte, ni identifiant d'appareil, ni parcours`() {
    val event = SentryEvent().apply {
      user = User().apply { id = "installation" }
      breadcrumbs = listOf(Breadcrumb("clic"))
      setExtra("saisie", "texte")
      exceptions = listOf(SentryException().apply { value = "lecture de https://site.example/x" })
      contexts.setDevice(Device().apply { id = "installation"; name = "Téléphone de Léa"; model = "Pixel 7" })
    }
    val sent = EventCleaner.clean(event)
    assertNull(sent.user)
    assertNull(sent.breadcrumbs)
    assertNull(sent.getExtra("saisie"))
    assertNull(sent.contexts.device!!.id)
    assertNull(sent.contexts.device!!.name)
    assertEquals("Pixel 7", sent.contexts.device!!.model)
    assertEquals("lecture de [adresse]", sent.exceptions!![0].value)
    assertEquals("mobile", sent.getTag("app"))
  }
}
