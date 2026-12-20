package expo.modules.daarialarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DaariAlarmModule : Module() {
  private val lock = Any()
  private var player: MediaPlayer? = null
  private var tone: ToneGenerator? = null

  private fun getVibrator(context: Context): Vibrator? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
  }

  private fun alarmAudioAttributes(): AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  private fun triggerVibration(context: Context, loop: Boolean) {
    val vibrator = getVibrator(context) ?: return
    if (!vibrator.hasVibrator()) return
    val timings = if (loop) longArrayOf(0, 800, 400, 800) else longArrayOf(0, 600, 200, 600, 200, 900)
    val repeat = if (loop) 0 else -1
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val effect = VibrationEffect.createWaveform(timings, repeat)
        val attrs = VibrationAttributes.Builder().setUsage(VibrationAttributes.USAGE_ALARM).build()
        vibrator.vibrate(effect, attrs)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val effect = VibrationEffect.createWaveform(timings, repeat)
        @Suppress("DEPRECATION")
        vibrator.vibrate(effect, alarmAudioAttributes())
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(timings, repeat)
      }
    } catch (_: Throwable) {
    }
  }

  private fun releaseLocked() {
    try { player?.stop() } catch (_: Throwable) {}
    try { player?.release() } catch (_: Throwable) {}
    player = null
    try { tone?.release() } catch (_: Throwable) {}
    tone = null
  }

  private fun startAudio(context: Context, loop: Boolean) {
    synchronized(lock) {
      if (loop && player?.isPlaying == true) {
        return
      }
      releaseLocked()
      val attrs = alarmAudioAttributes()
      val rawId = context.resources.getIdentifier("daari_alarm", "raw", context.packageName)
      val uri: Uri? = if (rawId != 0) {
        Uri.parse("android.resource://${context.packageName}/$rawId")
      } else {
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
          ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      }
      if (uri != null) {
        try {
          val mp = MediaPlayer()
          mp.setAudioAttributes(attrs)
          mp.setDataSource(context, uri)
          mp.isLooping = loop
          mp.setVolume(1.0f, 1.0f)
          mp.setOnErrorListener { failed, _, _ ->
            synchronized(lock) {
              if (player === failed) releaseLocked()
            }
            true
          }
          if (!loop) {
            mp.setOnCompletionListener { finished ->
              synchronized(lock) {
                if (player === finished) releaseLocked()
              }
            }
          }
          mp.prepare()
          mp.start()
          player = mp
          return
        } catch (_: Throwable) {
          releaseLocked()
        }
      }
      try {
        val tg = ToneGenerator(AudioManager.STREAM_ALARM, 100)
        tg.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 1200)
        tone = tg
      } catch (_: Throwable) {
      }
    }
  }

  private fun audioStatusMap(context: Context): Map<String, Any> {
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    val vibrator = getVibrator(context)
    return mapOf(
      "alarmVolume" to (audio?.getStreamVolume(AudioManager.STREAM_ALARM) ?: -1),
      "alarmMaxVolume" to (audio?.getStreamMaxVolume(AudioManager.STREAM_ALARM) ?: -1),
      "notificationVolume" to (audio?.getStreamVolume(AudioManager.STREAM_NOTIFICATION) ?: -1),
      "notificationMaxVolume" to (audio?.getStreamMaxVolume(AudioManager.STREAM_NOTIFICATION) ?: -1),
      "ringerMode" to (audio?.ringerMode ?: -1),
      "hasVibrator" to (vibrator?.hasVibrator() == true)
    )
  }

  override fun definition() = ModuleDefinition {
    Name("DaariAlarm")

    AsyncFunction("playTestAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyMap<String, Any>()
      triggerVibration(context, false)
      startAudio(context, false)
      audioStatusMap(context)
    }

    AsyncFunction("startLoopAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      triggerVibration(context, true)
      startAudio(context, true)
      true
    }

    AsyncFunction("stopAlarm") {
      val context = appContext.reactContext
      synchronized(lock) { releaseLocked() }
      if (context != null) {
        try { getVibrator(context)?.cancel() } catch (_: Throwable) {}
      }
      true
    }

    AsyncFunction("getAudioStatus") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyMap<String, Any>()
      audioStatusMap(context)
    }
  }
}
