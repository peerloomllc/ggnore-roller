package expo.modules.knobbuzz

import android.content.Context
import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KnobBuzzModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KnobBuzz")

    Constant("testBuild") {
      ((appContext.reactContext?.applicationInfo?.flags ?: 0) and ApplicationInfo.FLAG_DEBUGGABLE) != 0
    }

    Function("buzz") { strength: Double ->
      @Suppress("DEPRECATION")
      val vibrator = appContext.reactContext?.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      // Phones that cannot vary the strength get a longer buzz instead.
      val longer = (12 + 36 * strength).toLong()
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        @Suppress("DEPRECATION")
        vibrator?.vibrate(longer)
      } else if (vibrator?.hasAmplitudeControl() == true) {
        vibrator.vibrate(VibrationEffect.createOneShot(30, (255 * strength).toInt().coerceIn(1, 255)))
      } else {
        vibrator?.vibrate(VibrationEffect.createOneShot(longer, VibrationEffect.DEFAULT_AMPLITUDE))
      }
    }
  }
}
