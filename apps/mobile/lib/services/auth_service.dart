import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/supabase_config.dart';
import 'supabase_service.dart';
import '../models/app_user.dart';
import '../core/logical_identity.dart';
import 'trusted_api_response.dart';

/// AuthService: Secure OTP-based authentication using Supabase Auth
///
/// FLOW:
/// 1. The member enters an email address that is on the roster
/// 2. The web app checks the roster and emails a one-time code
/// 3. The member enters the code and a session is created
/// 4. On first sign-in the profile is created from the roster entry
class AuthService {
  final SupabaseService _supabaseService;

  AuthService(this._supabaseService);

  /// Get current authenticated user
  User? get currentUser => _supabaseService.currentUser;

  /// Stream of auth state changes
  Stream<AuthState> get authStateChanges => _supabaseService.authStateChanges;

  /// Check if user is authenticated
  bool get isAuthenticated => currentUser != null;

  /// Get current session
  Session? get currentSession => _supabaseService.auth.currentSession;

  /// Step 1: check the address and ask the web app to email a code.
  Future<bool> sendOtpToEmail(String email) async {
    try {
      email = email.trim().toLowerCase();
      if (!_looksLikeEmail(email)) {
        throw Exception('Enter a valid email address.');
      }

      var targetUrl =
          Uri.parse('${SupabaseConfig.webAppUrl}/api/auth/request-otp');
      var response = await http
          .post(
            targetUrl,
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({'email': email}),
          )
          .timeout(const Duration(seconds: 15));

      // Handle HTTP Redirects (301, 302, 307, 308)
      if (response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers['location'] != null) {
        final redirectUrl = Uri.parse(response.headers['location']!);
        debugPrint('[AuthService] Following redirect to: $redirectUrl');
        response = await http
            .post(
              redirectUrl,
              headers: const {'Content-Type': 'application/json'},
              body: jsonEncode({'email': email}),
            )
            .timeout(const Duration(seconds: 15));
      }

      decodeTrustedJson(
        response,
        fallbackMessage: 'Could not reach the login service. Please try again.',
      );
      debugPrint('[AuthService] Sign-in code requested');
      return true;
    } on AuthException catch (e) {
      if (e.message.contains('rate limit')) {
        throw Exception('Too many requests. Please wait a moment.');
      }
      throw Exception(e.message);
    } catch (e) {
      debugPrint('[AuthService] Sign-in code request failed: $e');
      final errStr = e.toString().toLowerCase();
      if (errStr.contains('load failed') || errStr.contains('xmlhttprequest')) {
        throw Exception(
            'Network connection failed. Please check your internet connection or try again.');
      }
      if (e is Exception) rethrow;
      throw Exception(
          'Could not send the verification code. Please try again.');
    }
  }

  bool _looksLikeEmail(String email) {
    return RegExp(
          r"^[A-Za-z0-9.!#$%&'*+/=?^_{}|~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$",
        ).hasMatch(email) &&
        email.length <= 254;
  }

  /// Step 2: verify the code through the web app so lockout policy is
  /// shared across devices and cannot be bypassed by restarting the app.
  Future<void> verifyOtp({
    required String email,
    required String otp,
  }) async {
    try {
      email = email.trim().toLowerCase();

      if (!RegExp(r'^\d{6}$').hasMatch(otp)) {
        throw 'OTP must be 6 digits';
      }

      debugPrint('[AuthService] Verifying OTP');

      final response = await http
          .post(
            Uri.parse('${SupabaseConfig.webAppUrl}/api/auth/verify'),
            headers: const {
              'Content-Type': 'application/json',
              'x-psgmx-client': 'mobile',
            },
            body: jsonEncode({'email': email, 'token': otp}),
          )
          .timeout(const Duration(seconds: 20));
      final payload = decodeTrustedJson(
        response,
        fallbackMessage: 'Verification failed. Please try again.',
      );
      final session = payload['session'];
      if (session is! Map ||
          session['refresh_token'] is! String ||
          session['access_token'] is! String) {
        throw Exception(
            'The secure session could not be established. Please try again.');
      }
      final authResponse = await _supabaseService.auth.setSession(
        session['refresh_token'] as String,
        accessToken: session['access_token'] as String,
      );
      if (authResponse.session == null || authResponse.user == null) {
        throw Exception('Verification failed. Please try again.');
      }

      debugPrint('[AuthService] Code verified');
    } catch (e) {
      debugPrint('[AuthService] Unexpected error: $e');
      throw trustedApiErrorMessage(
        e,
        fallbackMessage:
            e is String ? e : 'Verification failed. Please request a new code.',
      );
    }
  }

  /// Loads the signed-in member's profile, creating it from the roster on
  /// first sign-in. Personal and college logins resolve to the same profile.
  Future<AppUser?> getUserProfile() async {
    try {
      final client = _supabaseService.client;
      final rows = await client.rpc('get_my_profile');
      if (rows is! List || rows.isEmpty) {
        debugPrint('[AuthService] No profile exists for this account');
        return null;
      }
      final profile = Map<String, dynamic>.from(rows.first as Map);
      if (profile['batch_id'] != null) {
        profile['batches'] = await client
            .from('batches')
            .select('batch_code, status')
            .eq('id', profile['batch_id'])
            .maybeSingle();
      }
      return AppUser.fromMap(profile);
    } catch (e) {
      debugPrint('[AuthService] Error fetching profile: $e');
      return null;
    }
  }

  Future<void> signOut() async {
    LogicalIdentity.clear();
    await _supabaseService.auth.signOut();
  }
}
