import AudioToolbox
import AVFoundation
import ExpoModulesCore

public final class DaariAlarmModule: Module, @unchecked Sendable {
  private let queue = DispatchQueue(label: "com.daari.alarm")
  private var player: AVAudioPlayer?

  private func play(loop: Bool) {
    queue.async {
      AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playback, options: [.duckOthers])
      try? session.setActive(true)
      guard let url = Bundle.main.url(forResource: "daari_alarm", withExtension: "wav") else {
        return
      }
      if loop, let existing = self.player, existing.isPlaying {
        return
      }
      self.player?.stop()
      guard let next = try? AVAudioPlayer(contentsOf: url) else { return }
      next.numberOfLoops = loop ? -1 : 0
      next.volume = 1.0
      next.prepareToPlay()
      next.play()
      self.player = next
    }
  }

  public func definition() -> ModuleDefinition {
    Name("DaariAlarm")

    AsyncFunction("playTestAlarm") { () -> [String: Any] in
      self.play(loop: false)
      return [
        "alarmVolume": Int(round(Double(AVAudioSession.sharedInstance().outputVolume) * 100.0)),
        "alarmMaxVolume": 100,
        "hasVibrator": true
      ]
    }

    AsyncFunction("startLoopAlarm") { () -> Bool in
      self.play(loop: true)
      return true
    }

    AsyncFunction("stopAlarm") { () -> Bool in
      self.queue.async {
        self.player?.stop()
        self.player = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
      }
      return true
    }

    AsyncFunction("getAudioStatus") { () -> [String: Any] in
      return [
        "alarmVolume": Int(round(Double(AVAudioSession.sharedInstance().outputVolume) * 100.0)),
        "alarmMaxVolume": 100,
        "hasVibrator": true
      ]
    }
  }
}
