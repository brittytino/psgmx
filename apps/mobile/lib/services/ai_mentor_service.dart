import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/supabase_config.dart';
import 'offline_companion.dart';
import 'trusted_api_response.dart';

/// Talks to the AI Senior through the web app, which holds the model key, the
/// prompts and the usage limits. Nothing about the model lives in this client.
///
/// When the web app cannot be reached, [OfflineCompanion] answers with general
/// guidance and says that it is offline.
class AiMentorService {
  String? _conversationId;

  void resetConversation() => _conversationId = null;

  Future<String> sendMessage(
    String message, {
    OfflineCompanionContext offlineContext = const OfflineCompanionContext(),
  }) async {
    final token = Supabase.instance.client.auth.currentSession?.accessToken;
    if (token != null) {
      try {
        final response = await http
            .post(
              Uri.parse('${SupabaseConfig.webAppUrl}/api/ai-senior'),
              headers: {
                'Authorization': 'Bearer $token',
                'Content-Type': 'application/json',
              },
              body: jsonEncode({
                'query': message,
                if (_conversationId != null) 'conversation_id': _conversationId,
              }),
            )
            .timeout(const Duration(seconds: 60));
        final data = decodeTrustedJson(response,
            fallbackMessage: 'AI Senior is temporarily unavailable.');
        final conversationId = data['conversation_id']?.toString().trim() ?? '';
        if (conversationId.isNotEmpty) _conversationId = conversationId;
        final answer = data['answer']?.toString().trim() ?? '';
        if (answer.isNotEmpty) return answer;
      } on TrustedApiException catch (error) {
        // The web app was reached and said why it cannot answer, for example
        // because no AI model is set up. Pretending to be offline would hide it.
        if (error.isServerAnswer) return error.message;
        debugPrint('[AiMentor] AI Senior unavailable: $error');
      } catch (error) {
        debugPrint('[AiMentor] AI Senior unavailable: $error');
      }
    }
    return OfflineCompanion.answer(message, context: offlineContext);
  }
}
