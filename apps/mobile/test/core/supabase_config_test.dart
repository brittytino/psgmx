import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/core/supabase_config.dart';

void main() {
  test('trims spaces and trailing slashes from an address', () {
    expect(SupabaseConfig.normalizeOrigin(' https://app.example.edu// '),
        'https://app.example.edu');
    expect(SupabaseConfig.normalizeOrigin('http://localhost:3000/'),
        'http://localhost:3000');
  });

  test('treats anything that is not a web address as missing', () {
    for (final value in [
      '',
      'app.example.edu',
      'ftp://example.edu',
      'https:'
    ]) {
      expect(SupabaseConfig.normalizeOrigin(value), isEmpty, reason: value);
    }
  });

  test('names every build setting that is missing', () {
    expect(
      SupabaseConfig.missingFrom(
          supabaseUrl: '', supabaseAnonKey: '', webAppUrl: ''),
      ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'WEB_APP_URL'],
    );
    expect(
      SupabaseConfig.missingFrom(
          supabaseUrl: 'https://db.example.edu',
          supabaseAnonKey: 'key',
          webAppUrl: ''),
      ['WEB_APP_URL'],
    );
  });
}
