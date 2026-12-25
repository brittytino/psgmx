import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import 'package:permission_handler/permission_handler.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/notification.dart';
import '../core/logical_identity.dart';

/// Shows the notifications the server has sent to this member, and schedules
/// reminders on this device.
///
/// Notifications for other people are only ever created by the server or by an
/// administrator publishing an announcement. Nothing here writes them.
class NotificationService extends ChangeNotifier {
  // Android lists these under the app's own name in system settings.
  static const _generalChannel = AndroidNotificationChannel(
    'general',
    'Announcements and updates',
    description: 'News from your placement team',
    importance: Importance.high,
  );
  static const _leetcodeChannel = AndroidNotificationChannel(
    'leetcode',
    'LeetCode reminders',
    description: 'Daily LeetCode problem reminders',
  );
  static const _birthdayChannel = AndroidNotificationChannel(
    'birthday',
    'Birthdays',
    description: 'Birthday wishes for you and your batchmates',
    importance: Importance.high,
  );

  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _notifications =
      FlutterLocalNotificationsPlugin();
  bool _isInitialized = false;

  // Real-time subscription
  RealtimeChannel? _notificationChannel;
  RealtimeChannel? _notificationReadsChannel;

  // Cached notifications from database
  List<AppNotification> _cachedNotifications = [];
  bool _isLoading = false;

  // Stream for notification taps
  final _selectNotificationStream = StreamController<String?>.broadcast();
  Stream<String?> get onNotificationTap => _selectNotificationStream.stream;

  // Public getter for cached notifications
  List<AppNotification> get notifications =>
      List.unmodifiable(_cachedNotifications);
  bool get isLoading => _isLoading;

  // Stream for new notifications (for in-app toasts)
  final _streamController = StreamController<AppNotification>.broadcast();
  Stream<AppNotification> get notificationStream => _streamController.stream;

  SupabaseClient get _supabase => Supabase.instance.client;

  Future<void> init() async {
    if (_isInitialized) return;

    // Listen to auth state changes to setup/teardown subscription
    _supabase.auth.onAuthStateChange.listen((data) {
      if (data.session != null) {
        _setupRealtimeSubscription();
      } else {
        _notificationChannel?.unsubscribe();
        _notificationChannel = null;
        _notificationReadsChannel?.unsubscribe();
        _notificationReadsChannel = null;
        // The next person to sign in on this device must not see them.
        _cachedNotifications = [];
        notifyListeners();
      }
    });

    // Skip native notification setup on web
    if (kIsWeb) {
      debugPrint(
          '[Notification] Running on Web - skipping native notifications');
      _isInitialized = true;
      _setupRealtimeSubscription();
      return;
    }

    tz.initializeTimeZones();

    final androidPlugin = _notifications.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    for (final channel in const [
      _generalChannel,
      _leetcodeChannel,
      _birthdayChannel,
    ]) {
      await androidPlugin?.createNotificationChannel(channel);
    }

    // Initialize settings
    const androidSettings =
        AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosSettings = DarwinInitializationSettings(
      requestAlertPermission: false,
      requestBadgePermission: false,
      requestSoundPermission: false,
    );

    const settings =
        InitializationSettings(android: androidSettings, iOS: iosSettings);

    await _notifications.initialize(
      settings: settings,
      onDidReceiveNotificationResponse: (details) {
        debugPrint('[Notification] Tapped: ${details.payload}');
        if (details.payload != null) {
          _selectNotificationStream.add(details.payload);
        }
      },
    );

    _isInitialized = true;

    // Setup real-time subscription after user is authenticated
    _setupRealtimeSubscription();
  }

  /// Setup real-time subscription to notifications table
  void _setupRealtimeSubscription() {
    final user = _supabase.auth.currentUser;
    if (user == null) return;

    _notificationChannel?.unsubscribe();

    _notificationChannel = _supabase
        .channel('notifications_channel')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'notifications',
          callback: (payload) {
            _handleNewNotification(payload.newRecord);
          },
        )
        .subscribe();

    // Read-state is written on whichever device the user acts on (mobile or
    // web); this channel keeps the *other* device's unread badge/list live
    // instead of only catching up on the next manual fetch.
    _notificationReadsChannel?.unsubscribe();
    _notificationReadsChannel = _supabase
        .channel('notification_reads_channel')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'notification_reads',
          callback: (payload) => _handleReadStateChange(payload.newRecord),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'notification_reads',
          callback: (payload) => _handleReadStateChange(payload.newRecord),
        )
        .subscribe();

    debugPrint('[Notification] Real-time subscription active');
  }

  /// Applies a `notification_reads` row (from realtime) onto the matching
  /// cached notification so read/dismiss state stays live across devices.
  Future<void> _handleReadStateChange(Map<String, dynamic> data) async {
    try {
      final profileId = await LogicalIdentity.currentUserId(_supabase);
      if (profileId == null || data['user_id'] != profileId) return;

      final notificationId = data['notification_id'];
      final index =
          _cachedNotifications.indexWhere((n) => n.id == notificationId);
      if (index == -1) return;

      if (data['dismissed_at'] != null) {
        _cachedNotifications.removeAt(index);
      } else {
        _cachedNotifications[index] = _cachedNotifications[index].copyWith(
          isRead: true,
          readAt: data['read_at'] != null
              ? DateTime.tryParse(data['read_at'])
              : DateTime.now(),
        );
      }
      notifyListeners();
    } catch (e) {
      debugPrint('[Notification] Error applying read-state change: $e');
    }
  }

  /// Handle new notification from real-time subscription
  void _handleNewNotification(Map<String, dynamic> data) async {
    try {
      final user = _supabase.auth.currentUser;
      if (user == null) return;
      final profileId = await LogicalIdentity.currentUserId(_supabase);
      if (profileId == null) return;

      final notification = AppNotification.fromMap(data);

      // The database only delivers notifications this member may read, role
      // audiences included. Drop one only if it names somebody else.
      final recipient = notification.targetUserId;
      if (recipient != null && recipient != profileId) return;

      // Deduplication: Skip if already in cache
      if (_cachedNotifications.any((n) => n.id == notification.id)) {
        return;
      }

      // Add to cache
      _cachedNotifications.insert(0, notification);

      // Notify listeners for UI updates
      notifyListeners();

      // Add to stream for toasts
      _streamController.add(notification);

      // Avoid showing push notification if the sender is current user
      // (Sender already saw/triggered the local notification)
      if (notification.createdBy == profileId) {
        return;
      }

      // Show push notification
      await _showPushNotification(notification);
    } catch (e) {
      debugPrint('[Notification] Error handling new notification: $e');
    }
  }

  /// Show push notification on device
  Future<void> _showPushNotification(AppNotification notification) async {
    // Skip on web
    if (kIsWeb) {
      debugPrint('[Notification] Web: In-app notification displayed instead');
      return;
    }

    // Never disturb students between 10 PM and 7 AM.
    // The notification still lands in-app (already added to the cache and
    // stream by the caller) — only the OS-level push/vibration is suppressed.
    final hour = DateTime.now().hour;
    if (hour >= 22 || hour < 7) {
      debugPrint(
          '[Notification] Quiet hours — suppressing OS push, in-app delivery only');
      return;
    }

    final isBirthday =
        notification.notificationType == NotificationType.birthday;
    final isUrgentOrImportant =
        notification.notificationType == NotificationType.announcement ||
            notification.notificationType == NotificationType.alert ||
            notification.category == 'action_required' ||
            notification.category == 'announcement' ||
            notification.category == 'system';

    // Routine background types (motivation only) are quieted to prevent notification spam
    if (!isBirthday &&
        !isUrgentOrImportant &&
        notification.notificationType == NotificationType.motivation) {
      debugPrint(
          '[Notification] Routine motivation — in-app delivery only, no individual push');
      return;
    }

    final channel = isBirthday ? _birthdayChannel : _generalChannel;
    final accentColor =
        isBirthday ? const Color(0xFF9333EA) : const Color(0xFFFF6600);

    final androidDetails = AndroidNotificationDetails(
      channel.id,
      channel.name,
      channelDescription: channel.description,
      importance: Importance.max,
      priority: Priority.high,
      color: accentColor,
      playSound: true,
      enableVibration: true,
      styleInformation: BigTextStyleInformation(
        notification.message,
        htmlFormatBigText: true,
        contentTitle: notification.title,
        htmlFormatContentTitle: true,
        summaryText: _getNotificationTypeName(notification.notificationType),
      ),
      icon: '@mipmap/ic_launcher',
    );

    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
      badgeNumber: 1,
    );

    final details =
        NotificationDetails(android: androidDetails, iOS: iosDetails);

    await _notifications.show(
      id: notification.id.hashCode,
      title: notification.title,
      body: notification.message,
      notificationDetails: details,
      payload: notification.id,
    );
  }

  /// Get notifications from database (real data, not mock)
  Future<List<AppNotification>> getNotifications() async {
    try {
      final user = _supabase.auth.currentUser;
      if (user == null) return [];

      _isLoading = true;
      // Only notify if there's no data yet to show loading spinner initially
      // If we have data, we might want to keep showing it while refreshing silently
      if (_cachedNotifications.isEmpty) notifyListeners();

      // Fetch notifications from database
      final response = await _supabase
          .from('notifications')
          .select('''
            *,
            notification_reads!left(read_at, dismissed_at)
          ''')
          .eq('is_active', true)
          .order('generated_at', ascending: false)
          .limit(50);

      final notifications = <AppNotification>[];

      for (var data in response as List) {
        final reads = data['notification_reads'] as List?;
        final hasRead = reads?.isNotEmpty == true;
        final isDismissed =
            reads?.any((r) => r['dismissed_at'] != null) == true;
        if (isDismissed) continue;

        final notification =
            AppNotification.fromMap(Map<String, dynamic>.from(data as Map))
                .copyWith(
          isRead: hasRead,
          readAt:
              hasRead ? DateTime.tryParse(reads!.first['read_at'] ?? '') : null,
        );
        // An expired notification is never shown, read or not.
        if (notification.isExpired) continue;
        notifications.add(notification);
      }

      // Filter duplicates: Ensure only one LeetCode POTD per day
      final seenLeetCodeDates = <String>{};
      final uniqueNotifications = <AppNotification>[];

      for (var n in notifications) {
        if (n.title.contains('LeetCode POTD') ||
            n.notificationType == NotificationType.leetcode) {
          // Use local date for daily comparison
          final localDate = n.generatedAt.toLocal();
          final dateKey =
              "${localDate.year}-${localDate.month}-${localDate.day}";
          if (!seenLeetCodeDates.contains(dateKey)) {
            seenLeetCodeDates.add(dateKey);
            uniqueNotifications.add(n);
          }
        } else {
          uniqueNotifications.add(n);
        }
      }

      // Merge: Check if any new realtime notifications arrived (active subscription) while we were fetching
      // This prevents overwriting valid live data with slightly older fetched data
      if (_cachedNotifications.isNotEmpty && uniqueNotifications.isNotEmpty) {
        final fetchedIds = uniqueNotifications.map((n) => n.id).toSet();
        // Identify items in cache that are NOT in the fetch result and are NEWER than the newest fetched item
        // This usually means they arrived via realtime during the fetch delay
        final newestFetched = uniqueNotifications.first.generatedAt;
        final newRealtimeItems = _cachedNotifications.where((n) {
          return !fetchedIds.contains(n.id) &&
              n.generatedAt.isAfter(newestFetched);
        }).toList();

        if (newRealtimeItems.isNotEmpty) {
          debugPrint(
              '[Notification] Merging ${newRealtimeItems.length} active realtime items into fetch result');
          uniqueNotifications.insertAll(0, newRealtimeItems);
        }
      } else if (_cachedNotifications.isNotEmpty &&
          uniqueNotifications.isEmpty) {
        // If fetch returned empty but cache has items (maybe just arrived), keep them
        uniqueNotifications.addAll(_cachedNotifications);
      }

      _cachedNotifications = uniqueNotifications;
      _isLoading = false;
      notifyListeners();
      return uniqueNotifications;
    } catch (e) {
      debugPrint('[Notification] Error fetching notifications: $e');
      _isLoading = false;
      notifyListeners();
      return _cachedNotifications;
    }
  }

  /// Notifications created on this device have no server record to update.
  static const _localIdPrefix = 'local_';
  static bool _isLocal(String id) => id.startsWith(_localIdPrefix);

  /// Mark notification as read in database
  Future<void> markAsRead(String notificationId) async {
    try {
      if (!_isLocal(notificationId)) {
        final profileId = await LogicalIdentity.currentUserId(_supabase);
        if (profileId == null) return;

        await _supabase.from('notification_reads').upsert({
          'notification_id': notificationId,
          'user_id': profileId,
          'read_at': DateTime.now().toUtc().toIso8601String(),
        }, onConflict: 'notification_id,user_id');
      }

      // Update cache
      final index =
          _cachedNotifications.indexWhere((n) => n.id == notificationId);
      if (index != -1) {
        _cachedNotifications[index] = _cachedNotifications[index].copyWith(
          isRead: true,
          readAt: DateTime.now(),
        );
        notifyListeners();
      }
    } catch (e) {
      debugPrint('[Notification] Error marking as read: $e');
    }
  }

  /// Mark all notifications as read
  Future<void> markAllAsRead() async {
    try {
      final profileId = await LogicalIdentity.currentUserId(_supabase);
      if (profileId == null) return;

      final nowStr = DateTime.now().toUtc().toIso8601String();

      final unreadNotifications =
          _cachedNotifications.where((n) => n.isRead != true).toList();

      if (unreadNotifications.isEmpty) return;

      final List<Map<String, dynamic>> upsertData = unreadNotifications
          .where((n) => !_isLocal(n.id))
          .map((n) => {
                'notification_id': n.id,
                'user_id': profileId,
                'read_at': nowStr,
              })
          .toList();

      if (upsertData.isNotEmpty) {
        await _supabase
            .from('notification_reads')
            .upsert(upsertData, onConflict: 'notification_id,user_id');
      }

      // Update cache
      for (int i = 0; i < _cachedNotifications.length; i++) {
        if (_cachedNotifications[i].isRead != true) {
          _cachedNotifications[i] = _cachedNotifications[i].copyWith(
            isRead: true,
            readAt: DateTime.now(),
          );
        }
      }
      notifyListeners();
    } catch (e) {
      debugPrint('[Notification] Error marking all as read: $e');
    }
  }

  /// Delete/dismiss notification
  Future<void> deleteNotification(String notificationId) async {
    try {
      if (!_isLocal(notificationId)) {
        final profileId = await LogicalIdentity.currentUserId(_supabase);
        if (profileId == null) return;

        await _supabase.from('notification_reads').upsert({
          'notification_id': notificationId,
          'user_id': profileId,
          'dismissed_at': DateTime.now().toUtc().toIso8601String(),
        }, onConflict: 'notification_id,user_id');
      }

      _cachedNotifications.removeWhere((n) => n.id == notificationId);
      notifyListeners();
    } catch (e) {
      debugPrint('[Notification] Error deleting notification: $e');
    }
  }

  /// Schedule LeetCode reminders
  Future<void> scheduleLeetCodeReminders() async {
    // Daily POTD reminder at 6:00 PM
    await _scheduleDaily(
      id: 100,
      title: '💻 LeetCode Daily Challenge',
      body: 'Keep your streak alive! Solve today\'s problem.',
      hour: 18,
      minute: 0,
      channel: _leetcodeChannel,
    );

    // Remove the retired peer-leaderboard reminder from existing installs.
    if (!kIsWeb) await _notifications.cancel(id: 101);
  }

  Future<void> cancelLeetCodeReminders() async {
    if (kIsWeb) return;
    await _notifications.cancel(id: 100);
    await _notifications.cancel(id: 101);
  }

  /// Schedule personal birthday notification
  Future<bool> scheduleBirthdayNotification({
    required DateTime dob,
    required String userName,
    required bool enabled,
  }) async {
    if (!enabled) {
      await cancelBirthdayNotification();
      return false;
    }

    if (kIsWeb) {
      debugPrint('[Notification] Web: Scheduled notifications not available');
      return false;
    }

    final now = tz.TZDateTime.now(tz.local);
    final firstName = userName.split(' ').first;

    var birthdayDate =
        tz.TZDateTime(tz.local, now.year, dob.month, dob.day, 9, 0);

    if (birthdayDate.isBefore(now)) {
      birthdayDate =
          tz.TZDateTime(tz.local, now.year + 1, dob.month, dob.day, 9, 0);
    }

    try {
      await _notifications.zonedSchedule(
        id: 200,
        title: '🎂 Happy Birthday, $firstName!',
        body:
            'Wishing you a fantastic year ahead filled with success and happiness! 🎉',
        scheduledDate: birthdayDate,
        notificationDetails: NotificationDetails(
          android: AndroidNotificationDetails(
            _birthdayChannel.id,
            _birthdayChannel.name,
            importance: Importance.high,
            priority: Priority.high,
            color: const Color(0xFFFF6B6B),
            playSound: true,
          ),
          iOS: const DarwinNotificationDetails(
            presentSound: true,
            presentAlert: true,
            presentBadge: true,
          ),
        ),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        matchDateTimeComponents: DateTimeComponents.dateAndTime,
      );
      return true;
    } catch (e) {
      debugPrint('[Notification] Failed to schedule birthday notification: $e');
      return false;
    }
  }

  Future<void> cancelBirthdayNotification() async {
    if (kIsWeb) return;
    await _notifications.cancel(id: 200);
  }

  Future<void> _scheduleDaily({
    required int id,
    required String title,
    required String body,
    required int hour,
    required int minute,
    required AndroidNotificationChannel channel,
  }) async {
    if (kIsWeb) return;

    final now = tz.TZDateTime.now(tz.local);
    var scheduledDate =
        tz.TZDateTime(tz.local, now.year, now.month, now.day, hour, minute);
    if (scheduledDate.isBefore(now)) {
      scheduledDate = scheduledDate.add(const Duration(days: 1));
    }

    await _notifications.zonedSchedule(
      id: id,
      title: title,
      body: body,
      scheduledDate: scheduledDate,
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          channel.id,
          channel.name,
          importance: Importance.high,
          priority: Priority.high,
        ),
        iOS: const DarwinNotificationDetails(),
      ),
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      matchDateTimeComponents: DateTimeComponents.time,
    );
  }

  Future<bool> requestPermissions() async {
    if (kIsWeb) {
      debugPrint('[Notification] Web: Permissions not required');
      return true;
    }

    if (await Permission.notification.isGranted) return true;

    final status = await Permission.notification.request();

    final iosImpl = _notifications.resolvePlatformSpecificImplementation<
        IOSFlutterLocalNotificationsPlugin>();
    if (iosImpl != null) {
      final bool? result = await iosImpl.requestPermissions(
        alert: true,
        badge: true,
        sound: true,
      );
      return result ?? false;
    }

    return status.isGranted;
  }

  /// Shows a notification on this device and in its in-app list. It is not
  /// stored on the server.
  Future<void> showNotification({
    required int id,
    required String title,
    required String body,
    String? payload,
    NotificationType type = NotificationType.announcement,
  }) async {
    _cachedNotifications.insert(
      0,
      AppNotification(
        id: '$_localIdPrefix${DateTime.now().millisecondsSinceEpoch}',
        title: title,
        message: body,
        notificationType: type,
        tone: NotificationTone.friendly,
        targetAudience: 'user',
        generatedAt: DateTime.now(),
        isActive: true,
        isRead: false,
      ),
    );
    notifyListeners();

    if (kIsWeb) {
      debugPrint('[Notification] Web: $title - $body');
      return;
    }

    final androidDetails = AndroidNotificationDetails(
      _generalChannel.id,
      _generalChannel.name,
      channelDescription: _generalChannel.description,
      importance: Importance.max,
      priority: Priority.high,
      color: const Color(0xFFFF6600),
      playSound: true,
      enableVibration: true,
      enableLights: true,
      ledColor: const Color(0xFFFF6600),
      ledOnMs: 1000,
      ledOffMs: 500,
      styleInformation: BigTextStyleInformation(
        body,
        htmlFormatBigText: true,
        contentTitle: title,
        htmlFormatContentTitle: true,
        summaryText: _getNotificationTypeName(type),
      ),
      icon: '@mipmap/ic_launcher',
    );

    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
      badgeNumber: 1,
    );

    final details =
        NotificationDetails(android: androidDetails, iOS: iosDetails);
    await _notifications.show(
        id: id,
        title: title,
        body: body,
        notificationDetails: details,
        payload: payload);
  }

  String _getNotificationTypeName(NotificationType type) {
    switch (type) {
      case NotificationType.alert:
        return '⚠️ Alert';
      case NotificationType.motivation:
        return '✨ Motivation';
      case NotificationType.reminder:
        return '⏰ Reminder';
      case NotificationType.announcement:
        return '📢 Announcement';
      case NotificationType.leetcode:
        return '💻 LeetCode';
      case NotificationType.birthday:
        return '🎂 Birthday';
      case NotificationType.attendance:
        return '📋 Attendance';
    }
  }

  Future<void> cancelAll() async {
    if (kIsWeb) return;
    await _notifications.cancelAll();
  }

  int getUnreadCount(List<AppNotification> notifications) {
    return notifications.where((n) => n.isRead != true).length;
  }

  // ========================================
  // A2: RESPECT NOTIFICATION PREFERENCES
  // ========================================

  /// Check if a notification type should be sent based on user preferences
  Future<bool> shouldSendNotification(String notificationType) async {
    try {
      final profileId = await LogicalIdentity.currentUserId(_supabase);
      if (profileId == null) return false;

      final response = await _supabase.from('users').select('''
            task_reminders_enabled,
            attendance_alerts_enabled,
            announcements_enabled,
            leetcode_notifications_enabled,
            birthday_notifications_enabled
          ''').eq('id', profileId).maybeSingle();

      if (response == null) return true; // Default to enabled

      switch (notificationType) {
        case 'task_reminder':
          return response['task_reminders_enabled'] ?? true;
        case 'attendance':
          return response['attendance_alerts_enabled'] ?? true;
        case 'announcement':
          return response['announcements_enabled'] ?? true;
        case 'leetcode':
          return response['leetcode_notifications_enabled'] ?? true;
        case 'birthday':
          return response['birthday_notifications_enabled'] ?? true;
        default:
          return true;
      }
    } catch (e) {
      debugPrint('[Notification] Error checking preferences: $e');
      return true; // Default to enabled on error
    }
  }

  // ── Practice reminder ─────────────────────────────────────────────────────

  /// One low-pressure reminder in the evening.
  Future<void> scheduleTaskReminder() => _scheduleDaily(
        id: 400,
        title: 'Preparation check-in',
        body: 'If you practised today, submit the attempt so it counts.',
        hour: 21,
        minute: 0,
        channel: _generalChannel,
      );

  Future<void> cancelTaskReminder() async {
    if (kIsWeb) return;
    await _notifications.cancel(id: 400);
  }

  /// Cleanup subscriptions
  @override
  void dispose() {
    _notificationChannel?.unsubscribe();
    _notificationReadsChannel?.unsubscribe();
    _streamController.close();
    _selectNotificationStream.close();
    super.dispose();
  }
}
