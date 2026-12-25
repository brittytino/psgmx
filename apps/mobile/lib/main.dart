import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'core/supabase_config.dart';
import 'core/app_router.dart';
import 'providers/user_provider.dart';
import 'providers/leetcode_provider.dart';
import 'providers/announcement_provider.dart';
import 'providers/attendance_provider.dart';
import 'providers/navigation_provider.dart';
import 'providers/theme_provider.dart';
import 'providers/ecampus_provider.dart';
import 'providers/daily_five_provider.dart';
import 'providers/batch_provider.dart';
import 'providers/org_settings_provider.dart';
import 'models/org_settings.dart';
import 'services/auth_service.dart';
import 'services/supabase_service.dart';
import 'services/notification_service.dart';
import 'services/leetcode_auto_refresh_service.dart';
import 'services/update_service.dart';
import 'services/sync_service.dart';
import 'data/local_database.dart';

import 'ui/widgets/error_boundary.dart';
import 'ui/widgets/modern_offline_banner.dart';
import 'ui/widgets/notification_listener_wrapper.dart';
import 'ui/startup/startup_problem_app.dart';
import 'ui/update/update_gate.dart';
import 'core/theme/app_theme.dart';

import 'package:flutter_native_splash/flutter_native_splash.dart';

void main() async {
  WidgetsBinding widgetsBinding = WidgetsFlutterBinding.ensureInitialized();
  // flutter_native_splash's web bridge is only generated when the package's
  // optional web setup is run. The PWA uses its own Flutter splash route
  // instead, so touching the native bridge there can throw before an existing
  // authenticated session is restored. Keep the native splash lifecycle on
  // Android/iOS and let Flutter render /splash on web.
  if (!kIsWeb) {
    FlutterNativeSplash.preserve(widgetsBinding: widgetsBinding);
  } else {
    // Bound image cache memory to prevent WebGL/CanvasKit texture exhaustion on iOS Safari
    PaintingBinding.instance.imageCache.maximumSizeBytes =
        25 * 1024 * 1024; // 25 MB max
    PaintingBinding.instance.imageCache.maximumSize =
        50; // max 50 images in memory
  }

  // Initialize Global Error Handling
  ErrorWidget.builder = (FlutterErrorDetails details) {
    debugPrint('[GLOBAL ERROR] ${details.exception}');
    return GlobalErrorWidget(errorDetails: details);
  };

  final missing = SupabaseConfig.missingKeys;
  if (missing.isNotEmpty) {
    debugPrint('[APP ERROR] Missing build settings: ${missing.join(', ')}');
    if (!kIsWeb) FlutterNativeSplash.remove();
    runApp(StartupProblemApp.missingConfiguration(missing));
    return;
  }

  try {
    await Supabase.initialize(
      url: SupabaseConfig.supabaseUrl,
      publishableKey: SupabaseConfig.supabaseAnonKey,
    );
  } catch (error, stackTrace) {
    debugPrint('[APP ERROR] Critical initialization failed: $error');
    debugPrintStack(stackTrace: stackTrace);
    if (!kIsWeb) FlutterNativeSplash.remove();
    runApp(const StartupProblemApp.couldNotStart());
    return;
  }

  final orgSettings = OrgSettingsProvider();
  await orgSettings.loadCached();

  runApp(PlacementApp(orgSettings: orgSettings));
  unawaited(orgSettings.refresh());
  unawaited(_initializeBackgroundServices());
}

Future<void> _initializeBackgroundServices() async {
  // These enhance the experience but must never delay the first frame or
  // prevent cached study work when a permission or network call is unavailable.
  await _initializeOptionalService(
    'NotificationService',
    NotificationService().init,
  );
  if (!kIsWeb) {
    await _initializeOptionalService('SyncService', () async {
      SyncService(Supabase.instance.client, localDb);
    });
  }
}

Future<void> _initializeOptionalService(
  String name,
  Future<void> Function() initialize,
) async {
  try {
    debugPrint('[APP] Initializing $name...');
    await initialize();
    debugPrint('[APP] $name initialized successfully');
  } catch (error, stackTrace) {
    debugPrint('[APP] $name unavailable; continuing safely: $error');
    debugPrintStack(stackTrace: stackTrace);
  }
}

class PlacementApp extends StatelessWidget {
  final OrgSettingsProvider orgSettings;

  const PlacementApp({super.key, required this.orgSettings});

  @override
  Widget build(BuildContext context) {
    // Services
    final supabaseService = SupabaseService();
    final authService = AuthService(supabaseService);

    return MultiProvider(
      providers: [
        ChangeNotifierProvider<OrgSettingsProvider>.value(value: orgSettings),
        Provider<SupabaseService>.value(value: supabaseService),
        Provider<AuthService>.value(value: authService),
        ChangeNotifierProvider<NotificationService>.value(
            value: NotificationService()),
        ChangeNotifierProvider<UpdateService>.value(value: UpdateService()),
        ChangeNotifierProvider(create: (_) => NavigationProvider()),
        ChangeNotifierProvider(
          create: (_) => UserProvider(authService: authService),
        ),
        ChangeNotifierProvider(
          create: (_) => LeetCodeProvider(supabaseService),
        ),
        ChangeNotifierProvider(
          create: (_) => AnnouncementProvider(supabaseService),
        ),
        ChangeNotifierProvider(
          create: (_) => AttendanceProvider(supabaseService),
        ),
        ChangeNotifierProvider(
          create: (_) => ThemeProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => EcampusProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => DailyFiveProvider(),
        ),
        ChangeNotifierProvider(
          create: (_) => BatchProvider(),
        ),
      ],
      child: const _AppShell(),
    );
  }
}

class _AppShell extends StatefulWidget {
  const _AppShell();

  @override
  State<_AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<_AppShell> with WidgetsBindingObserver {
  late final GoRouter _router;
  late final OrgSettingsProvider _orgSettings;
  LeetCodeAutoRefreshService? _autoRefreshService;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _orgSettings = context.read<OrgSettingsProvider>()
      ..addListener(_updateAutoRefresh);
    _router =
        AppRouter.createRouter(context.read<UserProvider>(), _orgSettings);
    // After the first frame, so every provider is ready.
    WidgetsBinding.instance.addPostFrameCallback((_) => _updateAutoRefresh());
  }

  /// Refreshes LeetCode statistics daily while the feature is switched on.
  void _updateAutoRefresh() {
    if (!mounted) return;
    if (!_orgSettings.isEnabled(OrgFeature.leetcode)) {
      _autoRefreshService?.dispose();
      _autoRefreshService = null;
      return;
    }
    _autoRefreshService ??= LeetCodeAutoRefreshService(
      context.read<LeetCodeProvider>(),
      context.read<SupabaseService>(),
    )..start();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(_orgSettings.refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _orgSettings.removeListener(_updateAutoRefresh);
    _autoRefreshService?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<OrgSettingsProvider>().settings;
    AppTheme.useAccent(settings.primaryColor);
    return MaterialApp.router(
      title: settings.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: ThemeMode.light,
      routerConfig: _router,
      builder: (context, child) {
        final mediaData = MediaQuery.of(context);
        // Respect the user's accessibility setting while preventing extreme
        // scaling from making primary actions unreachable on small screens.
        final scale = mediaData.textScaler.scale(1.0).clamp(0.9, 2.0);
        final scaledChild = MediaQuery(
          data: mediaData.copyWith(
            textScaler: TextScaler.linear(scale),
          ),
          child: child ?? const SizedBox(),
        );

        return UpdateGate(
          child: NotificationListenerWrapper(
              child: ModernOfflineBanner(child: scaledChild)),
        );
      },
    );
  }
}
