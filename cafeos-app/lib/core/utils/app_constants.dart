/// API base URL — the one place it's defined; every Dio-based datasource and the derived
/// `websiteApiBaseUrl`/website deep-link below all flow from this. Defaults to the production
/// backend (https://billing-app-jade-beta.vercel.app) so a plain `flutter run`/release build talks
/// to real data; point it at a local dev server instead with
/// `--dart-define=API_BASE_URL=http://localhost:3000/api/mobile` when actually developing against
/// billing-web locally.
class AppConstants {
  AppConstants._();

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://billing-app-jade-beta.vercel.app/api/mobile',
  );

  /// The QR-table validator (`GET /api/website/table`) lives outside `/api/mobile/customer/*` —
  /// it's the same public endpoint the website itself uses to check a scanned table QR, so the
  /// app calls it directly rather than duplicating it under the mobile-customer prefix.
  static String get websiteApiBaseUrl => apiBaseUrl.replaceFirst(RegExp(r'/api/mobile$'), '/api/website');

  /// The public CafeOS website, derived the same way, so a build pointed at another backend links
  /// to that backend's own policy pages. Google Play requires the privacy policy and the
  /// account-deletion page to be reachable from inside the app.
  static String get websiteBaseUrl => apiBaseUrl.replaceFirst(RegExp(r'/api/mobile$'), '');
  static Uri get privacyPolicyUri => Uri.parse('$websiteBaseUrl/privacy');
  static Uri get termsUri => Uri.parse('$websiteBaseUrl/terms');
  static Uri get deleteAccountInfoUri => Uri.parse('$websiteBaseUrl/delete-account');

  /// Support contact, the same as on the website's policy and contact pages
  /// (billing-web/lib/legal/site.ts) and the Play Store listing.
  static const String supportEmail = 'info@innovatex-technology.com';
  static const String supportPhoneDisplay = '+91 96643 61738';
  static Uri get supportEmailUri => Uri(scheme: 'mailto', path: supportEmail, query: 'subject=CafeOS app support');
  static Uri get supportPhoneUri => Uri(scheme: 'tel', path: supportPhoneDisplay.replaceAll(RegExp(r'[^\d+]'), ''));

  static const String appName = 'CafeOS';
  static const String appTagline = 'Great cafes, right where you are.';
  static const String appVersion = '1.0.0';

  static const String secureStorageTokenKey = 'cafeos_customer_token';
  static const String prefsOnboardingSeenKey = 'cafeos_onboarding_seen';
  static const String prefsCartKey = 'cafeos_cart';
  static const String prefsRecentSearchesKey = 'cafeos_recent_searches';
  static const String prefsRecentlyViewedKey = 'cafeos_recently_viewed';
  static const String prefsThemeModeKey = 'cafeos_theme_mode';
  static const String prefsPushEnabledKey = 'cafeos_push_enabled';

  static const Duration networkTimeout = Duration(seconds: 20);
}
