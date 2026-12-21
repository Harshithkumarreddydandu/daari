package expo.modules.daarialarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.app.NotificationManager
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
  private var looping = false
  private var audioManager: AudioManager? = null
  private var focusRequest: AudioFocusRequest? = null
  private var focusGranted = false
  private val cleanupHandler = Handler(Looper.getMainLooper())
  private val focusListener = AudioManager.OnAudioFocusChangeListener { }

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

  private fun triggerVibration(context: Context, loop: Boolean): Boolean {
    if (looping) return true
    val vibrator = getVibrator(context) ?: return false
    if (!vibrator.hasVibrator()) return false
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
      return true
    } catch (_: Throwable) { return false }
  }

  private fun releaseLocked() {
    cleanupHandler.removeCallbacksAndMessages(null)
    try { player?.stop() } catch (_: Throwable) {}
    try { player?.release() } catch (_: Throwable) {}
    player = null
    try { tone?.release() } catch (_: Throwable) {}
    tone = null
    looping = false
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        focusRequest?.let { audioManager?.abandonAudioFocusRequest(it) }
      } else {
        @Suppress("DEPRECATION")
        audioManager?.abandonAudioFocus(focusListener)
      }
    } catch (_: Exception) {}
    focusRequest = null
    focusGranted = false
  }

  private fun startAudio(context: Context, loop: Boolean): Boolean {
    synchronized(lock) {
      // A delivered notification/test must never replace a ringing arrival alarm.
      if (looping && (player?.isPlaying == true || tone != null)) {
        return true
      }
      releaseLocked()
      val attrs = alarmAudioAttributes()
      audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      try {
        val result = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(attrs).setOnAudioFocusChangeListener(focusListener).build()
          focusRequest = request
          audioManager?.requestAudioFocus(request)
        } else {
          @Suppress("DEPRECATION")
          audioManager?.requestAudioFocus(focusListener, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        }
        focusGranted = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
      } catch (_: Exception) {}
      val rawId = context.resources.getIdentifier("daari_alarm", "raw", context.packageName)
      val candidates = listOfNotNull(
        if (rawId != 0) Uri.parse("android.resource://${context.packageName}/$rawId") else null,
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      ).distinct()
      for (uri in candidates) {
        val mp = MediaPlayer()
        try {
          mp.setAudioAttributes(attrs)
          mp.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK)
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
          looping = loop
          return true
        } catch (_: Throwable) {
          try { mp.release() } catch (_: Exception) {}
        }
      }
      try {
        val tg = ToneGenerator(AudioManager.STREAM_ALARM, 100)
        val duration = if (loop) 60000 else 2500
        val started = tg.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, duration)
        tone = tg
        looping = loop
        if (!started) { releaseLocked(); return false }
        // ToneGenerator has no completion callback; release its audio focus explicitly.
        cleanupHandler.postDelayed({
          synchronized(lock) {
            if (tone === tg) {
              releaseLocked()
              if (loop) try { getVibrator(context)?.cancel() } catch (_: Exception) {}
            }
          }
        }, duration.toLong())
        return started
      } catch (_: Throwable) {
      }
      releaseLocked()
      return false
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
      "hasVibrator" to (vibrator?.hasVibrator() == true),
      "audioPlaying" to (player?.isPlaying == true),
      "audioFocusGranted" to focusGranted,
      "batteryUnrestricted" to ((context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isIgnoringBatteryOptimizations(context.packageName) == true),
      "interruptionFilter" to ((context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.currentInterruptionFilter ?: 0)
    )
  }

  override fun definition() = ModuleDefinition {
    Name("DaariAlarm")

    AsyncFunction("playTestAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyMap<String, Any>()
      val vibrationStarted = triggerVibration(context, false)
      val started = startAudio(context, false)
      audioStatusMap(context) + mapOf("audioStarted" to started, "vibrationStarted" to vibrationStarted)
    }

    AsyncFunction("startLoopAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      triggerVibration(context, true)
      startAudio(context, true)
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

    // Only called by an explicit volume-control tap. Never change volume automatically.
    AsyncFunction("adjustAlarmVolume") { step: Int ->
      require(step in -1..1) { "Invalid alarm volume adjustment" }
      val context = appContext.reactContext ?: return@AsyncFunction emptyMap<String, Any>()
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val direction = if (step > 0) AudioManager.ADJUST_RAISE else if (step < 0) AudioManager.ADJUST_LOWER else AudioManager.ADJUST_SAME
      audio.adjustStreamVolume(AudioManager.STREAM_ALARM, direction, AudioManager.FLAG_SHOW_UI)
      audioStatusMap(context)
    }
  }
}
