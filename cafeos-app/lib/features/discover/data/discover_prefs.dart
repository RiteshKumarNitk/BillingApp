import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Discover's own on-device settings: cafes the customer chose to hide from their reels, and the
/// sound on/off choice. Not sensitive, so plain shared preferences.
class DiscoverPrefs {
  static const _hiddenKey = 'cafeos_discover_hidden_cafes';
  static const _soundKey = 'cafeos_discover_sound_on';
  static const maxHidden = 50; // the feed accepts up to 50 cafe ids to skip

  final SharedPreferences _prefs;
  DiscoverPrefs(this._prefs);

  static Future<DiscoverPrefs> create() async => DiscoverPrefs(await SharedPreferences.getInstance());

  List<String> get hiddenCafeIds => _prefs.getStringList(_hiddenKey) ?? const [];

  Future<void> hideCafe(String tenantId) {
    final ids = [...hiddenCafeIds.where((id) => id != tenantId), tenantId];
    return _prefs.setStringList(_hiddenKey, ids.length > maxHidden ? ids.sublist(ids.length - maxHidden) : ids);
  }

  Future<void> showAllCafes() => _prefs.remove(_hiddenKey);

  /// Browsers block autoplay with sound, so the web build starts muted; phones start with sound.
  bool get soundOn => _prefs.getBool(_soundKey) ?? !kIsWeb;
  Future<void> setSoundOn(bool on) => _prefs.setBool(_soundKey, on);
}
