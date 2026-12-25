import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/supabase_config.dart';
import '../../core/theme/app_dimens.dart';
import '../../core/theme/app_theme.dart';
import '../../services/recorded_audio_bytes.dart';
import '../../services/trusted_api_response.dart';
import '../widgets/premium_card.dart';

class CommunicationPracticeScreen extends StatefulWidget {
  const CommunicationPracticeScreen({super.key});

  @override
  State<CommunicationPracticeScreen> createState() =>
      _CommunicationPracticeScreenState();
}

class _CommunicationPracticeScreenState
    extends State<CommunicationPracticeScreen> {
  final AudioRecorder _recorder = AudioRecorder();
  final List<Map<String, dynamic>> _prompts = [];
  Map<String, dynamic>? _selectedPrompt;
  Map<String, dynamic>? _result;
  Timer? _timer;
  String? _recordedPath;
  String? _error;
  int _seconds = 0;
  bool _loading = true;
  bool _recording = false;
  bool _evaluating = false;

  /// Whether the server can score answers. Null until it has said so.
  bool? _automaticScores;

  String? get _accessToken =>
      Supabase.instance.client.auth.currentSession?.accessToken;

  @override
  void initState() {
    super.initState();
    _loadPrompts();
  }

  @override
  void dispose() {
    _timer?.cancel();
    unawaited(_recorder.dispose());
    unawaited(deleteRecordedAudio(_recordedPath));
    super.dispose();
  }

  Future<void> _loadPrompts() async {
    final token = _accessToken;
    if (token == null) {
      setState(() {
        _loading = false;
        _error = 'Your session expired. Sign in again to practise.';
      });
      return;
    }

    List<Map<String, dynamic>> prompts = [];
    var failed = false;
    bool? automaticScores;

    try {
      final response = await http.get(
        Uri.parse('${SupabaseConfig.webAppUrl}/api/communication/evaluate'),
        headers: {'Authorization': 'Bearer $token'},
      ).timeout(const Duration(seconds: 8));

      final body = decodeTrustedJson(
        response,
        fallbackMessage: 'Unable to load practice prompts right now.',
      );
      automaticScores = body['automatic_scores'] as bool?;
      prompts = (body['prompts'] as List? ?? const [])
          .whereType<Map>()
          .map((item) => Map<String, dynamic>.from(item))
          .toList();
    } catch (e) {
      debugPrint(
          '[CommPractice] Web proxy load failed, trying Supabase directly: $e');
    }

    // The prompts are also readable from the database, for when the web app is
    // not reachable.
    if (prompts.isEmpty) {
      try {
        final dbData = await Supabase.instance.client
            .from('communication_prompt_bank')
            .select('id, prompt_text, category, difficulty, evaluation_focus')
            .eq('is_active', true)
            .order('difficulty');

        if (dbData.isNotEmpty) {
          prompts = dbData
              .whereType<Map>()
              .map((item) => Map<String, dynamic>.from(item))
              .toList();
        }
      } catch (dbError) {
        debugPrint(
            '[CommPractice] Supabase table direct load failed: $dbError');
        failed = true;
      }
    }

    if (!mounted) return;
    setState(() {
      _prompts
        ..clear()
        ..addAll(prompts);
      _selectedPrompt = prompts.isEmpty ? null : prompts.first;
      _automaticScores = automaticScores;
      _loading = false;
      _error = prompts.isNotEmpty
          ? null
          : failed
              ? 'Practice prompts could not be loaded. Pull down to try again.'
              : 'There are no practice prompts yet.';
    });
  }

  Future<void> _startRecording() async {
    if (_selectedPrompt == null || _recording || _evaluating) return;
    try {
      if (!await _recorder.hasPermission()) {
        setState(() => _error =
            'Microphone permission is required for communication practice.');
        return;
      }
      await deleteRecordedAudio(_recordedPath);
      final isSafariWeb = kIsWeb &&
          (defaultTargetPlatform == TargetPlatform.iOS ||
              defaultTargetPlatform == TargetPlatform.macOS);
      final webEncoder = isSafariWeb ? AudioEncoder.aacLc : AudioEncoder.opus;

      final path = kIsWeb
          ? ''
          : '${(await getTemporaryDirectory()).path}/practice_answer_${DateTime.now().millisecondsSinceEpoch}.m4a';
      await _recorder.start(
        kIsWeb
            ? RecordConfig(
                encoder: webEncoder,
                bitRate: 64000,
                sampleRate: 44100, // Safe cross-platform sample rate
                numChannels: 1,
                autoGain: true,
                echoCancel: true,
                noiseSuppress: true,
              )
            : const RecordConfig(
                encoder: AudioEncoder.aacLc,
                bitRate: 64000,
                sampleRate: 44100,
                numChannels: 1,
                autoGain: true,
                echoCancel: true,
                noiseSuppress: true,
              ),
        path: path,
      );
      if (!mounted) return;
      setState(() {
        _recordedPath = null;
        _result = null;
        _error = null;
        _seconds = 0;
        _recording = true;
      });
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted) return;
        if (_seconds >= 119) {
          unawaited(_stopRecording());
        } else {
          setState(() => _seconds++);
        }
      });
    } catch (_) {
      if (mounted) {
        setState(() => _error =
            'The microphone could not start. Check permission and try again.');
      }
    }
  }

  Future<void> _stopRecording() async {
    if (!_recording) return;
    _timer?.cancel();
    final path = await _recorder.stop();
    if (!mounted) return;
    setState(() {
      _recording = false;
      _recordedPath = path;
      if (_seconds < 1 || path == null) {
        _error = 'Record at least one second of clear speech.';
      }
    });
  }

  Future<void> _evaluateAudio() async {
    final token = _accessToken;
    final promptId = _selectedPrompt?['id']?.toString();
    final path = _recordedPath;
    if (token == null || promptId == null || path == null || _seconds < 1) {
      setState(() => _error = 'Record an answer before requesting feedback.');
      return;
    }
    setState(() {
      _evaluating = true;
      _error = null;
    });
    try {
      final bytes = await readRecordedAudio(path);
      final isSafariWeb = kIsWeb &&
          (defaultTargetPlatform == TargetPlatform.iOS ||
              defaultTargetPlatform == TargetPlatform.macOS);
      final isWebm = kIsWeb && !isSafariWeb;
      final request = http.MultipartRequest(
        'POST',
        Uri.parse('${SupabaseConfig.webAppUrl}/api/communication/evaluate'),
      )
        ..headers['Authorization'] = 'Bearer $token'
        ..fields['prompt_id'] = promptId
        ..fields['duration_seconds'] = _seconds.toString()
        ..files.add(http.MultipartFile.fromBytes(
          'audio',
          bytes,
          filename: isWebm ? 'answer.webm' : 'answer.m4a',
          contentType:
              isWebm ? MediaType('audio', 'webm') : MediaType('audio', 'mp4'),
        ));
      final streamed =
          await request.send().timeout(const Duration(seconds: 95));
      final response = await http.Response.fromStream(streamed);
      final body = decodeTrustedJson(
        response,
        fallbackMessage: 'The recording could not be sent. Please try again.',
      );
      if (!mounted) return;
      setState(() {
        _result = body;
        _evaluating = false;
      });
      await deleteRecordedAudio(path);
      _recordedPath = null;
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _evaluating = false;
        _error = error is TimeoutException
            ? 'This is taking too long. Your recording is still on this device, so you can send it again.'
            : trustedApiErrorMessage(error,
                fallbackMessage:
                    'The recording could not be sent. Please try again.');
      });
    }
  }

  String _formatTime(int totalSeconds) =>
      '${(totalSeconds ~/ 60).toString().padLeft(2, '0')}:${(totalSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.scaffoldBg,
      appBar: AppBar(
        title: Text('Communication Practice',
            style: GoogleFonts.sora(fontWeight: FontWeight.w900, fontSize: 18)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: RefreshIndicator(
        onRefresh: _loadPrompts,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            if (_loading)
              const Padding(
                padding: EdgeInsets.all(48),
                child: Center(child: CircularProgressIndicator()),
              )
            else ...[
              _promptCard(),
              const SizedBox(height: 20),
              _recorderCard(),
              if (_error != null) ...[
                const SizedBox(height: 14),
                _messageCard(_error!, Colors.red.shade700, Icons.info_outline),
              ],
              if (_result != null) ...[
                const SizedBox(height: 20),
                CommunicationResultCard(result: _result!, seconds: _seconds),
              ],
            ],
          ],
        ),
      ),
    );
  }

  Widget _promptCard() => PremiumCard(
        padding: const EdgeInsets.all(18),
        radius: AppRadius.card,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('YOUR PRACTICE PROMPT',
              style: GoogleFonts.inter(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.primaryPurple,
                  letterSpacing: .6)),
          const SizedBox(height: 10),
          if (_prompts.isNotEmpty)
            DropdownButtonFormField<Map<String, dynamic>>(
              initialValue: _selectedPrompt,
              isExpanded: true,
              decoration: const InputDecoration(border: OutlineInputBorder()),
              items: _prompts
                  .map((prompt) => DropdownMenuItem(
                        value: prompt,
                        child: Text(prompt['prompt_text']?.toString() ?? '',
                            maxLines: 2, overflow: TextOverflow.ellipsis),
                      ))
                  .toList(),
              onChanged: _recording
                  ? null
                  : (prompt) => setState(() {
                        _selectedPrompt = prompt;
                        _result = null;
                        _error = null;
                      }),
            ),
          if (_selectedPrompt != null) ...[
            const SizedBox(height: 10),
            Text(
              '${_selectedPrompt!['category'] ?? 'Interview'} · ${_selectedPrompt!['difficulty'] ?? 'adaptive'} · 2 minute maximum',
              style: GoogleFonts.inter(fontSize: 12, color: AppTheme.mutedText),
            ),
          ],
        ]),
      );

  Widget _recorderCard() => PremiumCard(
        padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 20),
        radius: AppRadius.card,
        child: Column(children: [
          Text(_formatTime(_seconds),
              // Intentionally plain monospace, not Sora/Inter — a countdown
              // needs fixed-width digits so they don't shift width each tick.
              style: TextStyle(
                  fontSize: 42,
                  fontWeight: FontWeight.w900,
                  fontFamily: 'monospace',
                  color: _recording ? Colors.red : AppTheme.headingText)),
          Text('/ 02:00',
              style:
                  GoogleFonts.inter(fontSize: 12, color: AppTheme.mutedText)),
          const SizedBox(height: 24),
          IconButton.filled(
            onPressed: _selectedPrompt == null || _evaluating
                ? null
                : (_recording ? _stopRecording : _startRecording),
            iconSize: 38,
            padding: const EdgeInsets.all(20),
            style: IconButton.styleFrom(
                backgroundColor:
                    _recording ? Colors.red : AppTheme.primaryPurple),
            icon: Icon(_recording ? Icons.stop_rounded : Icons.mic_rounded),
          ),
          const SizedBox(height: 12),
          Text(
            _recording
                ? 'Speak naturally, then tap stop'
                : _recordedPath != null
                    ? 'Recording ready to send'
                    : 'Tap to start recording',
            style: GoogleFonts.inter(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: AppTheme.mutedText),
          ),
          if (_recordedPath != null && _result == null) ...[
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _evaluating ? null : _evaluateAudio,
                child: _evaluating
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(_automaticScores == false
                        ? 'Save recording'
                        : 'Save and get feedback'),
              ),
            ),
            if (_automaticScores == false) ...[
              const SizedBox(height: 10),
              Text(
                  'Automatic scores are not set up, so this one is only saved.',
                  textAlign: TextAlign.center,
                  style: GoogleFonts.inter(
                      fontSize: 12, color: AppTheme.mutedText)),
            ],
          ],
        ]),
      );

  Widget _messageCard(String message, Color color, IconData icon) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: color.withValues(alpha: .08),
            borderRadius: BorderRadius.circular(14)),
        child: Row(children: [
          Icon(icon, color: color),
          const SizedBox(width: 10),
          Expanded(
              child: Text(message, style: GoogleFonts.inter(color: color))),
        ]),
      );
}

/// What the server returned for a saved recording. The scores and the
/// transcript are missing when no service could produce them; nothing is made
/// up in their place.
class CommunicationResultCard extends StatelessWidget {
  final Map<String, dynamic> result;
  final int seconds;

  const CommunicationResultCard({
    super.key,
    required this.result,
    required this.seconds,
  });

  @override
  Widget build(BuildContext context) {
    final rawScores = result['scores'];
    final scores = rawScores is Map ? rawScores : null;
    final transcript = _text(result['transcript']);
    final message = _text(result['message']);
    final feedback = _text(scores?['brief_feedback']);
    final improvement = _text(scores?['suggested_improvement']);
    final minutes = (seconds ~/ 60).toString().padLeft(2, '0');
    final rest = (seconds % 60).toString().padLeft(2, '0');

    return PremiumCard(
      padding: const EdgeInsets.all(20),
      radius: AppRadius.card,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(Icons.check_circle_rounded, color: Colors.green.shade700),
          const SizedBox(width: 10),
          Expanded(
            child: Text('Recording saved · $minutes:$rest',
                style: GoogleFonts.inter(
                    fontWeight: FontWeight.w800, fontSize: 14)),
          ),
        ]),
        if (scores == null) ...[
          const SizedBox(height: 10),
          Text(
              message.isEmpty
                  ? 'There are no automatic scores for this recording.'
                  : message,
              style: GoogleFonts.inter(height: 1.45)),
        ] else ...[
          const SizedBox(height: 14),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final (label, value, suffix) in [
              ('Clarity', scores['clarity_score'], '/10'),
              ('Structure', scores['structure_score'], '/10'),
              ('Relevance', scores['relevance_score'], '/10'),
              ('Fillers', scores['filler_word_count'], ''),
            ])
              if (value != null) Chip(label: Text('$label: $value$suffix')),
          ]),
          if (feedback.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(feedback, style: GoogleFonts.inter(height: 1.45)),
          ],
          if (improvement.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text('Next attempt: $improvement',
                style: GoogleFonts.inter(
                    height: 1.45,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.primaryPurple)),
          ],
        ],
        if (transcript.isNotEmpty) ...[
          const Divider(height: 28),
          Text('TRANSCRIPT',
              style:
                  GoogleFonts.inter(fontWeight: FontWeight.bold, fontSize: 11)),
          const SizedBox(height: 6),
          Text(transcript,
              style: GoogleFonts.inter(color: AppTheme.mutedText, height: 1.4)),
        ],
      ]),
    );
  }

  static String _text(Object? value) => value?.toString().trim() ?? '';
}
