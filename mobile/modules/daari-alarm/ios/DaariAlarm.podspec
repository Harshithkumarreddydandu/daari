Pod::Spec.new do |s|
  s.name           = 'DaariAlarm'
  s.version        = '0.1.0'
  s.summary        = 'Native alarm sound and vibration playback for Daari'
  s.description    = 'Plays wake-up chimes using playback audio attributes alongside device vibration.'
  s.license        = 'MIT'
  s.author         = 'Daari'
  s.homepage       = 'https://daari-cloud.onrender.com'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { :git => 'https://github.com/Harshithkumarreddydandu/daari.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
