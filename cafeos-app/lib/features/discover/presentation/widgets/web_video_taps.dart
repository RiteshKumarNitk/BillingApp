// On the web, video_player shows each video as an HTML <video> element above the app's canvas,
// and that element takes the taps (so tap-to-pause and double-tap-to-like did nothing over a
// video). Phones draw video inside the app and need nothing.
export 'web_video_taps_stub.dart' if (dart.library.js_interop) 'web_video_taps_web.dart';
