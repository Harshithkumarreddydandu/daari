package com.daari.journey.tests;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.os.VibratorManager;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Map;

/** Native playback acceptance probe. Runs as the app UID without opening an Activity. */
public final class AlarmPlaybackInstrumentation extends Instrumentation {
  private Bundle names;
  @Override public void onCreate(Bundle arguments) { super.onCreate(arguments); names = arguments == null ? new Bundle() : arguments; start(); }

  @Override public void onStart() {
    Bundle result = new Bundle();
    Object module = null;
    Method release = null;
    Context context = getTargetContext();
    try {
      require(context.getResources().getIdentifier("daari_alarm", "raw", context.getPackageName()) != 0,
        "Bundled wake-up WAV is missing");
      ClassLoader loader = context.getClassLoader();
      Class<?> type = loader.loadClass(names.getString("module", "expo.modules.daarialarm.DaariAlarmModule"));
      module = type.getDeclaredConstructor().newInstance();
      Context reactContext = (Context)loader.loadClass("com.facebook.react.bridge.BridgeReactContext").getConstructor(Context.class).newInstance(context);
      Method startAudio = find(type, names.getString("start", "startAudio"), boolean.class);
      Method vibrate = find(type, names.getString("vibrate", "triggerVibration"), boolean.class);
      Method status = find(type, names.getString("status", "audioStatusMap"), Map.class);
      release = find(type, names.getString("release", "releaseLocked"), void.class);
      Field playerField = type.getDeclaredField(names.getString("player", "player"));
      playerField.setAccessible(true);
      require(Boolean.TRUE.equals(call(startAudio, module, reactContext, false)), "Test audio did not start");
      MediaPlayer player = (MediaPlayer) playerField.get(module);
      require(player != null && player.isPlaying(), "No active MediaPlayer after the sound test");
      require(Boolean.TRUE.equals(call(vibrate, module, reactContext, false)), "Alarm vibration was rejected");
      Map<?, ?> diagnostics = (Map<?, ?>) call(status, module, reactContext, false);
      require(Boolean.TRUE.equals(diagnostics.get("hasVibrator")), "Emulator has no vibration motor");
      android.os.SystemClock.sleep(750);
      require(Boolean.TRUE.equals(call(startAudio, module, reactContext, true)), "Looping alarm did not start");
      MediaPlayer looping = (MediaPlayer) playerField.get(module);
      require(looping != null && looping.isLooping(), "Arrival audio is not looping");
      require(Boolean.TRUE.equals(call(startAudio, module, reactContext, false)), "Notification/test request failed");
      require(playerField.get(module) == looping && looping.isLooping() && looping.isPlaying(),
        "A short notification/test replaced the continuous arrival alarm");
      call(release, module, reactContext, false);
      require(playerField.get(module) == null, "Stop did not release the player");
      result.putString("stream", "PASS: bundled WAV; native MediaPlayer playback; accepted vibration; loop survives test/notification; stop releases player. Physical audibility/vibration remains unverified.\n");
      result.putString("alarmVolume", String.valueOf(diagnostics.get("alarmVolume")));
      result.putString("audioFocusGranted", String.valueOf(diagnostics.get("audioFocusGranted")));
      result.putBoolean("passed", true);
      finish(Activity.RESULT_OK, result);
    } catch (Throwable error) {
      result.putString("stream", "FAIL: " + error + "\n");
      result.putBoolean("passed", false);
      finish(Activity.RESULT_CANCELED, result);
    } finally {
      if (module != null && release != null) try { call(release, module, context, false); } catch (Exception ignored) {}
      Vibrator vibrator = Build.VERSION.SDK_INT >= 31
        ? ((VibratorManager)context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator()
        : (Vibrator)context.getSystemService(Context.VIBRATOR_SERVICE);
      if (vibrator != null) vibrator.cancel();
    }
  }

  private static void require(boolean condition, String message) {
    if (!condition) throw new AssertionError(message);
  }

  private static Method find(Class<?> type, String name, Class<?> result) throws Exception {
    for (Method method : type.getDeclaredMethods()) {
      if (method.getName().equals(name) && method.getReturnType() == result) {
        method.setAccessible(true); return method;
      }
    }
    throw new NoSuchMethodException(name);
  }

  // R8 can turn Kotlin accessors into static methods and narrow Context to ReactApplicationContext.
  private static Object call(Method method, Object module, Context context, boolean loop) throws Exception {
    Class<?>[] parameters = method.getParameterTypes();
    Object[] arguments = new Object[parameters.length];
    for (int i = 0; i < parameters.length; i++) {
      if (parameters[i].isInstance(module)) arguments[i] = module;
      else if (Context.class.isAssignableFrom(parameters[i])) arguments[i] = context;
      else if (parameters[i] == boolean.class) arguments[i] = loop;
      else throw new IllegalArgumentException("Unexpected native parameter: " + parameters[i]);
    }
    return method.invoke(Modifier.isStatic(method.getModifiers()) ? null : module, arguments);
  }
}
