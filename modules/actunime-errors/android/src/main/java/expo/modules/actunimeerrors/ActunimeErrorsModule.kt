package expo.modules.actunimeerrors

import com.facebook.react.common.JavascriptException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid

/**
 * Démarre le suivi natif des plantages à la place de @sentry/react-native, qui n'y laisse brancher aucun nettoyage.
 * Appelé seulement une fois l'accord du membre donné ; `Sentry.close()` côté JavaScript l'arrête.
 */
class ActunimeErrorsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ActunimeErrors")

    Function("start") { dsn: String, release: String, environment: String ->
      val context = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
      SentryAndroid.init(context) { options ->
        options.dsn = dsn
        options.release = release
        options.environment = environment
        options.isSendDefaultPii = false
        options.isAttachScreenshot = false
        options.isAttachViewHierarchy = false
        options.isEnableAutoSessionTracking = false
        options.isSendClientReports = false
        // Le JavaScript envoie déjà ses propres erreurs : React Native les relance ici une seconde fois.
        options.addIgnoredExceptionForType(JavascriptException::class.java)
        options.beforeBreadcrumb = SentryOptions.BeforeBreadcrumbCallback { _, _ -> null }
        options.beforeSend = SentryOptions.BeforeSendCallback { event, _ -> EventCleaner.clean(event) }
      }
    }
  }
}
