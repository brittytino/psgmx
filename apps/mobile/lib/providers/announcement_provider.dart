import 'package:flutter/widgets.dart';
import '../core/logical_identity.dart';
import '../models/announcement.dart';
import '../services/supabase_service.dart';

class AnnouncementProvider extends ChangeNotifier {
  final SupabaseService _supabaseService;

  List<Announcement> _announcements = [];
  List<Announcement> get announcements => _announcements;

  DateTime? _lastFetchTime;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  AnnouncementProvider(this._supabaseService);

  Future<void> fetchAnnouncements({bool forceRefresh = false}) async {
    // Cache Check: If data is fresh (< 30 mins) and not forced, return immediately.
    if (!forceRefresh &&
        _announcements.isNotEmpty &&
        _lastFetchTime != null &&
        DateTime.now().difference(_lastFetchTime!) <
            const Duration(minutes: 30)) {
      return;
    }

    _isLoading = true;
    _safeNotifyListeners();

    try {
      final response = await _supabaseService.client
          .from('announcements')
          .select()
          .order('is_priority', ascending: false)
          .order('created_at', ascending: false);

      _announcements = (response as List)
          .map((e) => Announcement.fromMap(e))
          .where((a) =>
              a.expiryDate == null || a.expiryDate!.isAfter(DateTime.now()))
          .toList();

      _lastFetchTime = DateTime.now();
    } catch (e) {
      debugPrint('Error fetching announcements: $e');
    } finally {
      _isLoading = false;
      _safeNotifyListeners();
    }
  }

  /// Publishes an announcement to one batch, or to everyone when [batchId] is
  /// null.
  Future<void> createAnnouncement({
    required String title,
    required String message,
    required bool isPriority,
    required String? batchId,
    DateTime? expiry,
  }) async {
    final user = _supabaseService.client.auth.currentUser;
    if (user == null) return;
    final profileId =
        await LogicalIdentity.currentUserId(_supabaseService.client);
    if (profileId == null) return;

    try {
      // 1. Insert into announcements table for home feed
      await _supabaseService.client.from('announcements').insert({
        'title': title,
        'message': message,
        'is_priority': isPriority,
        'expiry_date': expiry?.toUtc().toIso8601String(),
        'created_by': profileId,
        'batch_id': batchId,
      });

      // 2. If priority, trigger a system-wide notification
      if (isPriority) {
        final inserted = await _supabaseService.client
            .from('notifications')
            .insert({
              'title': title,
              'message': message,
              'notification_type': 'announcement',
              'tone': 'friendly',
              'target_audience': 'all',
              'created_by': profileId,
              'batch_id': batchId,
              'generated_at': DateTime.now().toUtc().toIso8601String(),
            })
            .select('id')
            .single();

        // Push is best effort: the notification above already reaches everyone
        // in the app, and push needs FCM to be configured on the server.
        try {
          await _supabaseService.client.functions
              .invoke('send-push', body: {'notification_id': inserted['id']});
        } catch (e) {
          debugPrint('[AnnouncementProvider] send-push failed: $e');
        }
      }

      // Refresh list
      await fetchAnnouncements(forceRefresh: true);
    } catch (e) {
      debugPrint('Error creating announcement: $e');
      rethrow;
    }
  }

  /// Deletes an announcement. The database allows it only to administrators who
  /// may publish announcements.
  Future<void> deleteAnnouncement(String announcementId) async {
    final user = _supabaseService.client.auth.currentUser;
    if (user == null) return;

    try {
      await _supabaseService.client
          .from('announcements')
          .delete()
          .eq('id', announcementId);

      // Remove from local list immediately
      _announcements.removeWhere((a) => a.id == announcementId);
      notifyListeners();

      debugPrint('Announcement deleted: $announcementId');
    } catch (e) {
      debugPrint('Error deleting announcement: $e');
      rethrow;
    }
  }

  /// Safely notify listeners (prevents setState during build)
  void _safeNotifyListeners() {
    // Use addPostFrameCallback to ensure we're not in the build phase
    WidgetsFlutterBinding.ensureInitialized();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      notifyListeners();
    });
  }
}
