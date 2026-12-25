/// Connection settings, supplied at build time:
///
///     flutter run --dart-define-from-file=.env.flutter
///
/// There is deliberately no fallback. If a value is missing the app shows a
/// setup screen that names it, instead of connecting to somebody else's server.
class SupabaseConfig {
  static const String _supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const String _supabaseAnonKey =
      String.fromEnvironment('SUPABASE_ANON_KEY');
  static const String _webAppUrl = String.fromEnvironment('WEB_APP_URL');

  /// Former name of [_webAppUrl]. Still read so existing build pipelines work.
  static const String _legacyWebAppUrl = String.fromEnvironment('APP_API_URL');

  static String get supabaseUrl => normalizeOrigin(_supabaseUrl);

  static String get supabaseAnonKey => _supabaseAnonKey.trim();

  /// Origin of the web app. Sign-in, AI and other privileged calls go through
  /// its `/api` routes, so no server secret is ever compiled into this app.
  static String get webAppUrl =>
      normalizeOrigin(_webAppUrl.isNotEmpty ? _webAppUrl : _legacyWebAppUrl);

  /// Trims [value] and drops trailing slashes. Returns an empty string when it
  /// is not an http(s) address, so a typo is reported like a missing value.
  static String normalizeOrigin(String value) {
    final trimmed = value.trim().replaceAll(RegExp(r'/+$'), '');
    final uri = Uri.tryParse(trimmed);
    final isWebAddress = uri != null &&
        (uri.scheme == 'https' || uri.scheme == 'http') &&
        uri.host.isNotEmpty;
    return isWebAddress ? trimmed : '';
  }

  /// Names of the build settings that are missing or not usable.
  static List<String> get missingKeys => missingFrom(
        supabaseUrl: supabaseUrl,
        supabaseAnonKey: supabaseAnonKey,
        webAppUrl: webAppUrl,
      );

  static List<String> missingFrom({
    required String supabaseUrl,
    required String supabaseAnonKey,
    required String webAppUrl,
  }) =>
      [
        if (supabaseUrl.isEmpty) 'SUPABASE_URL',
        if (supabaseAnonKey.isEmpty) 'SUPABASE_ANON_KEY',
        if (webAppUrl.isEmpty) 'WEB_APP_URL',
      ];

  static bool get isConfigured => missingKeys.isEmpty;
}
