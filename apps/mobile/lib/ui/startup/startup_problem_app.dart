import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';

/// Shown instead of the app when it cannot start. It runs before anything else
/// is set up, so it depends on nothing but the theme.
class StartupProblemApp extends StatelessWidget {
  /// Build settings that were not supplied. Empty when the cause is something
  /// else.
  final List<String> missingSettings;

  const StartupProblemApp.couldNotStart({super.key})
      : missingSettings = const [];

  const StartupProblemApp.missingConfiguration(this.missingSettings,
      {super.key});

  bool get _isConfigurationProblem => missingSettings.isNotEmpty;

  @override
  Widget build(BuildContext context) => MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        home: Builder(builder: _buildPage),
      );

  Widget _buildPage(BuildContext context) {
    final theme = Theme.of(context);
    final body = theme.textTheme.bodyLarge
        ?.copyWith(color: theme.colorScheme.onSurfaceVariant);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    _isConfigurationProblem
                        ? Icons.settings_rounded
                        : Icons.cloud_off_rounded,
                    size: 44,
                    color: theme.colorScheme.primary,
                  ),
                  const SizedBox(height: 24),
                  Text(
                    _isConfigurationProblem
                        ? 'This build is not connected to a server'
                        : 'The app could not start',
                    textAlign: TextAlign.center,
                    style: theme.textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 12),
                  if (_isConfigurationProblem) ...[
                    Text(
                      'These build settings are missing or are not valid:',
                      textAlign: TextAlign.center,
                      style: body,
                    ),
                    const SizedBox(height: 16),
                    for (final name in missingSettings)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: SelectableText(
                          name,
                          style: theme.textTheme.titleMedium
                              ?.copyWith(fontFamily: 'monospace'),
                        ),
                      ),
                    const SizedBox(height: 10),
                    Text(
                      'Copy .env.flutter.example to .env.flutter, fill it in, '
                      'and build again with '
                      '--dart-define-from-file=.env.flutter.',
                      textAlign: TextAlign.center,
                      style: body,
                    ),
                  ] else
                    Text(
                      'Check your internet connection, then close and reopen '
                      'the app. Your saved progress is safe.',
                      textAlign: TextAlign.center,
                      style: body,
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
