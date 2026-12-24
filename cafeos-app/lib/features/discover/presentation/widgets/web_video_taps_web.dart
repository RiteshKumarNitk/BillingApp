import 'dart:js_interop';
import 'dart:js_interop_unsafe';

bool _added = false;

/// Adds one page style so taps over a video reach the app's own gesture handling.
void letTapsReachVideos() {
  if (_added) return;
  _added = true;
  final document = globalContext['document'] as JSObject;
  final style = document.callMethod<JSObject>('createElement'.toJS, 'style'.toJS);
  style['textContent'] = 'video { pointer-events: none; }'.toJS;
  (document['head'] as JSObject).callMethod<JSAny?>('appendChild'.toJS, style);
}
