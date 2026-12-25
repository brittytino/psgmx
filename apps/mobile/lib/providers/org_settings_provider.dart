import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/safe_change_notifier.dart';
import '../models/org_settings.dart';

/// Holds the institution's settings. Starts from neutral defaults, then the
/// copy cached on this device, then the live values from the server.
class OrgSettingsProvider with ChangeNotifier, SafeChangeNotifier {
  OrgSettingsProvider({Future<Object?> Function()? fetch})
      : _fetch = fetch ??
            (() => Supabase.instance.client.rpc('get_public_settings'));

  static const _cacheKey = 'org_settings';
  static const _refreshInterval = Duration(minutes: 10);

  final Future<Object?> Function() _fetch;
  OrgSettings _settings = const OrgSettings();
  DateTime? _refreshedAt;

  OrgSettings get settings => _settings;

  bool isEnabled(OrgFeature feature) => _settings.isEnabled(feature);

  /// Reads the copy cached by an earlier run, so branding is right from the
  /// first frame and while offline.
  Future<void> loadCached() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final cached = prefs.getString(_cacheKey);
      if (cached != null) _apply(jsonDecode(cached));
    } catch (error) {
      debugPrint('[OrgSettings] Cached copy could not be read: $error');
    }
  }

  /// Fetches the live settings. A failure keeps the values already in use.
  /// Repeated calls within ten minutes are skipped unless [force] is set.
  Future<void> refresh({bool force = false}) async {
    final last = _refreshedAt;
    if (!force &&
        last != null &&
        DateTime.now().difference(last) < _refreshInterval) {
      return;
    }
    try {
      final data = await _fetch();
      if (!_apply(data)) return;
      _refreshedAt = DateTime.now();
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_cacheKey, jsonEncode(data));
    } catch (error) {
      debugPrint('[OrgSettings] Live settings unavailable: $error');
    }
  }

  bool _apply(Object? data) {
    if (data is! Map) return false;
    _settings = OrgSettings.fromMap(Map<String, dynamic>.from(data));
    notifyListeners();
    return true;
  }
}
