import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/app_user.dart';
import '../models/user_access.dart';
import '../models/user_permission.dart';
import '../services/auth_service.dart';
import '../services/notification_service.dart';
import '../services/permission_service.dart';

import 'package:flutter_native_splash/flutter_native_splash.dart';

import '../core/safe_change_notifier.dart';
import '../core/leetcode_identity.dart';

class UserProvider with ChangeNotifier, SafeChangeNotifier {
  final AuthService _authService;
  late final PermissionService _permissionService;
  AppUser? _currentUser;
  bool _isLoading = true;
  bool _initComplete = false;
  bool _needsCalibration = false;
  bool _needsGraduationScreen = false;

  UserProvider({required AuthService authService})
      : _authService = authService {
    _permissionService = PermissionService(Supabase.instance.client);
    _init();
  }

  AppUser? get currentUser => _currentUser;
  bool get isLoading => _isLoading;
  bool get initComplete => _initComplete;
  bool get needsCalibration => _needsCalibration;
  bool get needsGraduationScreen => _needsGraduationScreen;

  /// What the signed-in member may do, as decided by the database.
  UserAccess get access => _currentUser?.access ?? UserAccess.none;

  /// Returns true if the current user holds [permission].
  bool hasPermission(UserPermission permission) => access.can(permission);

  AuthService get authService => _authService;

  void retryInit() {
    _init();
  }

  void _init() {
    debugPrint('[UserProvider] Initializing...');
    _checkAuthStateOnce();
  }

  Future<void> _checkAuthStateOnce() async {
    try {
      final supabaseUser = _authService.currentUser;
      // The PWA uses the Flutter /splash route; there is no generated
      // flutter_native_splash JavaScript bridge to remove on web.
      if (!kIsWeb) FlutterNativeSplash.remove();

      if (supabaseUser != null) {
        _currentUser = await _loadFullProfile();
        if (_currentUser != null) {
          await _checkSpecialStates();
          _scheduleBirthdayNotificationIfNeeded();
        }
      } else {
        _currentUser = null;
        _needsCalibration = false;
        _needsGraduationScreen = false;
      }
    } catch (e) {
      _currentUser = null;
    } finally {
      _isLoading = false;
      _initComplete = true;
      notifyListeners();
      _listenToAuthStateChanges();
    }
  }

  void _listenToAuthStateChanges() {
    _authService.authStateChanges.listen(
      (AuthState authState) async {
        debugPrint('[UserProvider] Auth state changed: ${authState.event}');
        final supabaseUser = authState.session?.user;

        if (supabaseUser != null) {
          try {
            _currentUser = await _loadFullProfile();
            if (_currentUser != null) {
              await _checkSpecialStates();
              _scheduleBirthdayNotificationIfNeeded();
            } else {
              debugPrint('[UserProvider] ⚠️ Profile is null after fetch');
              _needsCalibration = false;
              _needsGraduationScreen = false;
            }
          } catch (e) {
            debugPrint('[UserProvider] ❌ Error fetching profile: $e');
            _currentUser = null;
            _needsCalibration = false;
            _needsGraduationScreen = false;
          }
        } else {
          debugPrint('[UserProvider] User logged out');
          _currentUser = null;
          _needsCalibration = false;
          _needsGraduationScreen = false;
        }
        notifyListeners();
      },
      onError: (e) {
        debugPrint('[UserProvider] Auth stream error: $e');
      },
    );
  }

  /// Loads the profile together with what the member may do.
  Future<AppUser?> _loadFullProfile() async {
    final user = await _authService.getUserProfile();
    if (user == null) return null;
    return user.copyWith(access: await _permissionService.fetchMyAccess());
  }

  Future<void> _checkSpecialStates() async {
    if (_currentUser == null) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      final localCalibrated =
          prefs.getBool('calibrated_${_currentUser!.uid}') ?? false;
      _needsCalibration =
          !(_currentUser!.onboardingComplete || localCalibrated);

      if (_currentUser!.isAlumni && _currentUser!.isGraduatedBatch) {
        final prefs = await SharedPreferences.getInstance();
        final seenGraduation =
            prefs.getBool('seen_graduation_${_currentUser!.uid}') ?? false;
        _needsGraduationScreen = !seenGraduation;
      } else {
        _needsGraduationScreen = false;
      }
    } catch (e) {
      debugPrint('[UserProvider] Error checking special states: $e');
      _needsCalibration = false;
      _needsGraduationScreen = false;
    }
  }

  /// [calibration] is the map produced by the calibration wizard: confidence
  /// ratings per dimension, target role family, practice schedule, and an
  /// optional LeetCode username (see calibration_quiz_screen.dart /
  /// outcome_reveal_screen.dart).
  Future<void> completeCalibration(Map<String, dynamic> calibration) async {
    if (_currentUser == null) return;

    final leetcodeUsername =
        (calibration['leetcodeUsername'] as String?)?.trim();
    final hasLeetcode = leetcodeUsername != null && leetcodeUsername.isNotEmpty;

    // 1. Update local state immediately (optimistic update) so the user is never trapped in a routing loop
    _needsCalibration = false;
    _currentUser = _currentUser!.copyWith(onboardingComplete: true);
    notifyListeners();

    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('calibrated_${_currentUser!.uid}', true);

      final confidence = Map<String, dynamic>.from(
          calibration['confidence'] as Map? ?? const {});
      try {
        await Supabase.instance.client.from('users').update({
          'onboarding_complete': true,
          'target_role_family': calibration['roleFamily'],
          'confidence_aptitude': confidence['aptitude'],
          'confidence_coding': confidence['coding'],
          'confidence_core_cs': confidence['core_cs'],
          'confidence_communication': confidence['communication'],
          'practice_days_per_week': calibration['practiceDays'],
          'reminder_window': calibration['reminderWindow'],
        }).eq('id', _currentUser!.uid);
      } catch (e) {
        debugPrint(
            '[UserProvider] Error updating users table onboarding_complete: $e');
      }

      // The username has its own function: it checks that nobody else uses it
      // and keeps the roster and statistics in step.
      if (hasLeetcode) {
        try {
          await updateLeetCodeUsername(leetcodeUsername);
        } catch (e) {
          debugPrint('[UserProvider] LeetCode username was not saved: $e');
        }
      }

      // Call readiness compute RPC to populate actual scores
      try {
        await Supabase.instance.client.rpc('compute_readiness_score', params: {
          'p_user_id': _currentUser!.uid,
        });
      } catch (e) {
        debugPrint('[UserProvider] Error calling compute_readiness_score: $e');
      }
    } catch (e) {
      debugPrint('[UserProvider] Error saving calibration: $e');
    }
  }

  /// Request OTP
  Future<bool> requestOtp({required String email}) async {
    try {
      final success = await _authService.sendOtpToEmail(email);
      return success;
    } catch (e) {
      rethrow;
    }
  }

  /// Verify OTP
  Future<void> verifyOtp({
    required String email,
    required String otp,
  }) async {
    try {
      _isLoading = true;
      notifyListeners();

      await _authService.verifyOtp(email: email, otp: otp);
      final supabaseUser = _authService.currentUser;
      if (supabaseUser != null) {
        _currentUser = await _loadFullProfile();
        if (_currentUser != null) {
          await _checkSpecialStates();
          _scheduleBirthdayNotificationIfNeeded();
        } else {
          throw Exception(
              'Could not load your profile. Please check your connection and try again.');
        }
      } else {
        throw Exception('Authentication failed. Please try again.');
      }
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    try {
      await _authService.signOut();
      _currentUser = null;
      notifyListeners();
    } catch (e) {
      rethrow;
    }
  }

  Future<void> updateDob(DateTime newDob) async {
    if (_currentUser == null) return;
    try {
      final dobStr = newDob.toIso8601String().split('T')[0];
      await Supabase.instance.client
          .from('users')
          .update({'dob': dobStr}).eq('id', _currentUser!.uid);

      _currentUser = _currentUser!.copyWith(dob: newDob);
      notifyListeners();
      _scheduleBirthdayNotificationIfNeeded();
    } catch (e) {
      rethrow;
    }
  }

  /// Saves or clears the custom eCampus portal password for the current user.
  ///
  /// Pass a non-empty [password] to store it.  Pass `null` or an empty string
  /// to clear it (the backend will then fall back to the DOB-derived password).
  ///
  /// The password is stored encrypted, server-side only, via the
  /// `set_ecampus_password` RPC and is NEVER read back to the app.
  /// Only [ecampusPasswordSet] (a boolean flag) is updated in the local model.
  Future<void> updateEcampusPassword(String? password) async {
    if (_currentUser == null) return;
    final isSet = password != null && password.trim().isNotEmpty;
    await Supabase.instance.client.rpc('set_ecampus_password', params: {
      'p_password': isSet ? password.trim() : null,
    });
    _currentUser = _currentUser!.copyWith(ecampusPasswordSet: isSet);
    notifyListeners();
  }

  Future<void> updateBirthdayNotification(bool enabled) async {
    if (_currentUser == null) return;
    try {
      await Supabase.instance.client
          .from('users')
          .update({'birthday_notifications_enabled': enabled}).eq(
              'id', _currentUser!.uid);

      _currentUser =
          _currentUser!.copyWith(birthdayNotificationsEnabled: enabled);
      notifyListeners();
      _scheduleBirthdayNotificationIfNeeded();
    } catch (e) {
      rethrow;
    }
  }

  Future<void> updateLeetCodeUsername(String username) async {
    if (_currentUser == null) return;
    try {
      final normalizedUsername = LeetCodeIdentity.requireValid(username);
      await Supabase.instance.client.rpc(
        'update_leetcode_username_unified',
        params: {
          'p_user_id': _currentUser!.uid,
          'p_new_username': normalizedUsername,
        },
      );

      _currentUser =
          _currentUser!.copyWith(leetcodeUsername: normalizedUsername);
      notifyListeners();
    } catch (e) {
      debugPrint('[UserProvider] Error updating LeetCode username: $e');
      rethrow;
    }
  }

  Future<void> updateGitHubUrl(String value) async {
    if (_currentUser == null) return;
    final raw = value.trim();
    final username = raw
        .replaceFirst(RegExp(r'^https?://(www\.)?github\.com/'), '')
        .replaceAll(RegExp(r'^/+|/+$'), '');
    if (!RegExp(r'^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$')
        .hasMatch(username)) {
      throw const FormatException(
          'Enter a valid GitHub username or profile URL.');
    }
    final url = 'https://github.com/$username';
    await Supabase.instance.client
        .from('users')
        .update({'github_url': url}).eq('id', _currentUser!.uid);
    _currentUser = _currentUser!.copyWith(githubUrl: url);
    notifyListeners();
  }

  Future<void> updateLeetCodeNotification(bool enabled) async {
    if (_currentUser == null) return;
    try {
      await Supabase.instance.client
          .from('users')
          .update({'leetcode_notifications_enabled': enabled}).eq(
              'id', _currentUser!.uid);

      _currentUser =
          _currentUser!.copyWith(leetcodeNotificationsEnabled: enabled);
      notifyListeners();

      if (enabled) {
        await NotificationService().scheduleLeetCodeReminders();
      } else {
        await NotificationService().cancelLeetCodeReminders();
      }
    } catch (e) {
      rethrow;
    }
  }

  void _scheduleBirthdayNotificationIfNeeded() {
    if (_currentUser == null) return;
    try {
      if (_currentUser!.dob != null) {
        NotificationService().scheduleBirthdayNotification(
          dob: _currentUser!.dob!,
          userName: _currentUser!.name,
          enabled: _currentUser!.birthdayNotificationsEnabled,
        );
      }
    } catch (e) {
      debugPrint('[UserProvider] Error scheduling birthday notification: $e');
    }
  }

  // ========================================
  // A2: NOTIFICATION PREFERENCES PERSISTENCE
  // ========================================

  /// Update task reminders preference (persisted to DB)
  Future<void> updateTaskRemindersEnabled(bool enabled) async {
    if (_currentUser == null) return;
    try {
      await Supabase.instance.client.from('users').update(
          {'task_reminders_enabled': enabled}).eq('id', _currentUser!.uid);

      _currentUser = _currentUser!.copyWith(taskRemindersEnabled: enabled);
      notifyListeners();

      if (enabled) {
        await NotificationService().scheduleTaskReminder();
      } else {
        await NotificationService().cancelTaskReminder();
      }
    } catch (e) {
      rethrow;
    }
  }

  /// Update attendance alerts preference (persisted to DB)
  Future<void> updateAttendanceAlertsEnabled(bool enabled) async {
    if (_currentUser == null) return;
    try {
      await Supabase.instance.client.from('users').update(
          {'attendance_alerts_enabled': enabled}).eq('id', _currentUser!.uid);

      _currentUser = _currentUser!.copyWith(attendanceAlertsEnabled: enabled);
      notifyListeners();
    } catch (e) {
      rethrow;
    }
  }

  /// Update announcements preference (persisted to DB)
  Future<void> updateAnnouncementsEnabled(bool enabled) async {
    if (_currentUser == null) return;
    try {
      await Supabase.instance.client.from('users').update(
          {'announcements_enabled': enabled}).eq('id', _currentUser!.uid);

      _currentUser = _currentUser!.copyWith(announcementsEnabled: enabled);
      notifyListeners();
    } catch (e) {
      rethrow;
    }
  }

  /// Update all notification preferences at once
  Future<void> updateAllNotificationPreferences({
    bool? taskReminders,
    bool? attendanceAlerts,
    bool? announcements,
    bool? leetcodeNotifications,
    bool? birthdayNotifications,
  }) async {
    if (_currentUser == null) return;
    try {
      final updates = <String, dynamic>{};

      if (taskReminders != null) {
        updates['task_reminders_enabled'] = taskReminders;
      }
      if (attendanceAlerts != null) {
        updates['attendance_alerts_enabled'] = attendanceAlerts;
      }
      if (announcements != null) {
        updates['announcements_enabled'] = announcements;
      }
      if (leetcodeNotifications != null) {
        updates['leetcode_notifications_enabled'] = leetcodeNotifications;
      }
      if (birthdayNotifications != null) {
        updates['birthday_notifications_enabled'] = birthdayNotifications;
      }

      if (updates.isEmpty) return;

      await Supabase.instance.client
          .from('users')
          .update(updates)
          .eq('id', _currentUser!.uid);

      _currentUser = _currentUser!.copyWith(
        taskRemindersEnabled:
            taskReminders ?? _currentUser!.taskRemindersEnabled,
        attendanceAlertsEnabled:
            attendanceAlerts ?? _currentUser!.attendanceAlertsEnabled,
        announcementsEnabled:
            announcements ?? _currentUser!.announcementsEnabled,
        leetcodeNotificationsEnabled:
            leetcodeNotifications ?? _currentUser!.leetcodeNotificationsEnabled,
        birthdayNotificationsEnabled:
            birthdayNotifications ?? _currentUser!.birthdayNotificationsEnabled,
      );
      notifyListeners();

      // Handle notification service updates
      if (leetcodeNotifications != null) {
        if (leetcodeNotifications) {
          await NotificationService().scheduleLeetCodeReminders();
        } else {
          await NotificationService().cancelLeetCodeReminders();
        }
      }
    } catch (e) {
      rethrow;
    }
  }
}
