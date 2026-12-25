import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../providers/user_provider.dart';
import '../providers/navigation_provider.dart';
import '../providers/org_settings_provider.dart';
import '../models/org_settings.dart';
import '../ui/auth/auth_screen.dart';
import '../ui/auth/onboarding_story_screen.dart';
import '../ui/auth/batch_confirmation_screen.dart';
import '../ui/auth/calibration_quiz_screen.dart';
import '../ui/auth/outcome_reveal_screen.dart';

import '../ui/root_layout.dart';
import '../ui/daily_five/daily_five_screen.dart';
import '../ui/interview_patterns/interview_patterns_screen.dart';
import '../ui/squads/squad_screen.dart';
import '../ui/community/community_board_screen.dart';
import '../ui/community/knowledge_brain_screen.dart';
import '../ui/community/lineage_screen.dart';
import '../ui/mentoring/mentoring_inbox_screen.dart';
import '../ui/train/adaptive_sprint_screen.dart';
import '../ui/bunker/bunker_screen.dart';
import '../ui/ai_mentor/ai_mentor_screen.dart';
import '../ui/notifications/notifications_screen.dart';
import '../ui/profile/credits_screen.dart';
import '../ui/profile/graduation_screen.dart';
import '../ui/profile/help_support_screen.dart';
import '../ui/profile/connected_services_screen.dart';
import '../ui/profile/journey_archive_screen.dart';
import '../ui/progress/dimension_detail_screen.dart';
import '../ui/settings/settings_screen.dart';
import '../ui/splash/splash_screen.dart';
import '../ui/train/train_hub_screen.dart';
import '../ui/train/communication_practice_screen.dart';
import '../ui/train/deep_work_screen.dart';
import '../ui/admin/command_center_screen.dart';

final GlobalKey<NavigatorState> _rootNavigatorKey = GlobalKey<NavigatorState>();

/// App Router: Navigation configuration with authentication guards
class AppRouter {
  /// Features behind each route. A route stays available while at least one of
  /// its features is switched on; routes not listed are always available.
  static const _routeFeatures = <String, List<OrgFeature>>{
    '/daily-five': [OrgFeature.dailyFive],
    '/train/daily-five': [OrgFeature.dailyFive],
    '/train/communication': [OrgFeature.communication],
    '/train/deep-work': [OrgFeature.codebox, OrgFeature.mockExams],
    '/community/knowledge-brain': [OrgFeature.knowledgeBrain],
    '/community/lineage': [OrgFeature.lineage],
    '/mentoring-inbox': [OrgFeature.lineage],
    '/community/squads': [OrgFeature.squads],
    '/community/board': [OrgFeature.community],
    '/interview-patterns': [OrgFeature.interviewPatterns],
    '/ai-mentor': [OrgFeature.aiSenior],
    '/campus': [OrgFeature.ecampus],
  };

  /// Whether the page at [path] belongs to a feature that is switched on.
  static bool isRouteEnabled(String path, OrgSettings settings) =>
      _routeFeatures[path]?.any(settings.isEnabled) ?? true;

  static GoRouter createRouter(
    UserProvider userProvider,
    OrgSettingsProvider orgSettings,
  ) {
    return GoRouter(
      navigatorKey: _rootNavigatorKey,
      initialLocation: '/splash',
      refreshListenable: Listenable.merge([userProvider, orgSettings]),
      routes: [
        GoRoute(
          path: '/splash',
          builder: (context, state) => const SplashScreen(),
        ),
        GoRoute(
          path: '/onboarding',
          builder: (context, state) => const OnboardingStoryScreen(),
        ),
        GoRoute(
          path: '/batch-confirmation',
          builder: (context, state) => const BatchConfirmationScreen(),
        ),
        GoRoute(
          path: '/calibration',
          builder: (context, state) => const CalibrationQuizScreen(),
        ),
        GoRoute(
          path: '/outcome',
          builder: (context, state) => const OutcomeRevealScreen(),
        ),
        GoRoute(
          path: '/login',
          builder: (context, state) => const AuthScreen(),
        ),
        GoRoute(
          path: '/',
          builder: (context, state) => const RootLayout(),
        ),
        GoRoute(
          path: '/progress',
          builder: (context, state) => const _CompanionTabRoute(index: 2),
        ),
        GoRoute(
          path: '/progress/dimension/:dimension',
          builder: (context, state) => ReadinessDimensionScreen(
            dimension: state.pathParameters['dimension']!,
          ),
        ),
        GoRoute(
          path: '/community',
          builder: (context, state) => const _CompanionTabRoute(index: 3),
        ),
        GoRoute(
          path: '/community/knowledge-brain',
          builder: (context, state) => const KnowledgeBrainScreen(),
        ),
        GoRoute(
          path: '/community/lineage',
          builder: (context, state) => const LineageScreen(),
        ),
        GoRoute(
          path: '/community/squads',
          builder: (context, state) => const SquadScreen(),
        ),
        GoRoute(
          path: '/you',
          builder: (context, state) => const _CompanionTabRoute(index: 4),
        ),
        GoRoute(
          path: '/you/connected-services',
          builder: (context, state) => const ConnectedServicesScreen(),
        ),
        GoRoute(
          path: '/notifications',
          builder: (context, state) => const NotificationsScreen(),
        ),
        GoRoute(
          path: '/inbox',
          builder: (context, state) => const NotificationsScreen(),
        ),
        GoRoute(
          path: '/settings',
          builder: (context, state) => const SettingsScreen(),
        ),
        GoRoute(
          path: '/you/settings',
          builder: (context, state) => const SettingsScreen(),
        ),
        GoRoute(
          path: '/you/archive',
          builder: (context, state) => const JourneyArchiveScreen(),
        ),
        GoRoute(
          path: '/train',
          builder: (context, state) => const TrainHubScreen(),
        ),
        GoRoute(
          path: '/train/daily-five',
          builder: (context, state) => const DailyFiveScreen(),
        ),
        GoRoute(
          path: '/train/sprint',
          builder: (context, state) => const AdaptiveSprintScreen(),
        ),
        GoRoute(
          path: '/train/communication',
          builder: (context, state) => const CommunicationPracticeScreen(),
        ),
        GoRoute(
          path: '/train/deep-work',
          builder: (context, state) => const DeepWorkScreen(),
        ),
        GoRoute(
          path: '/daily-five',
          builder: (context, state) => const DailyFiveScreen(),
        ),
        GoRoute(
          path: '/interview-patterns',
          builder: (context, state) => const InterviewPatternsScreen(),
        ),
        GoRoute(
          path: '/placement-log',
          redirect: (context, state) => '/interview-patterns',
        ),
        GoRoute(
          path: '/placement-log/company/:id',
          redirect: (context, state) => '/interview-patterns',
        ),
        GoRoute(
          path: '/campus',
          builder: (context, state) => const BunkerScreen(),
        ),
        GoRoute(
          path: '/mentoring-inbox',
          builder: (context, state) => const MentoringInboxScreen(),
        ),
        GoRoute(
          path: '/community/board',
          builder: (context, state) => const CommunityBoardScreen(),
        ),
        GoRoute(
          path: '/ai-mentor',
          builder: (context, state) => const AiMentorScreen(),
        ),
        GoRoute(
          path: '/admin',
          builder: (context, state) => const CommandCenterScreen(),
        ),
        GoRoute(
          path: '/credits',
          builder: (context, state) => const CreditsScreen(),
        ),
        GoRoute(
          path: '/help-support',
          builder: (context, state) => const HelpSupportScreen(),
        ),
        GoRoute(
          path: '/graduation',
          builder: (context, state) => const GraduationScreen(),
        ),
      ],
      redirect: (context, state) {
        final currentPath = state.uri.path;

        if (!userProvider.initComplete) {
          return null; // Native splash handles this
        }

        final isAuthenticated = userProvider.currentUser != null;
        final isPreAuthRoute =
            currentPath == '/login' || currentPath == '/onboarding';
        final isPostAuthOnboarding = currentPath == '/batch-confirmation' ||
            currentPath == '/calibration' ||
            currentPath == '/outcome';

        if (isAuthenticated) {
          // Administrators are members with an additional workspace: they keep
          // the companion, and everyone else is kept out of the console.
          if (currentPath == '/admin' && !userProvider.access.isAdmin) {
            return '/';
          }
          if (!isRouteEnabled(currentPath, orgSettings.settings)) return '/';
          if (userProvider.needsGraduationScreen &&
              currentPath != '/graduation') {
            return '/graduation';
          }
          if (userProvider.needsCalibration) {
            if (!isPostAuthOnboarding) {
              return '/batch-confirmation';
            }
          } else {
            if (isPreAuthRoute ||
                isPostAuthOnboarding ||
                currentPath == '/splash') {
              return '/';
            }
          }
        } else {
          if (!isPreAuthRoute) {
            return '/onboarding';
          }
        }

        return null;
      },
    );
  }
}

class _CompanionTabRoute extends StatefulWidget {
  final int index;
  const _CompanionTabRoute({required this.index});

  @override
  State<_CompanionTabRoute> createState() => _CompanionTabRouteState();
}

class _CompanionTabRouteState extends State<_CompanionTabRoute> {
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final navigation = context.read<NavigationProvider>();
    if (navigation.currentIndex != widget.index) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) navigation.setIndex(widget.index);
      });
    }
  }

  @override
  Widget build(BuildContext context) => const RootLayout();
}
