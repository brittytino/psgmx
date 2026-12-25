import 'package:supabase_flutter/supabase_flutter.dart';

/// A member of a squad, as shown in the squad directory.
class PlacementTeamMember {
  final int sNo;
  final String id;
  final String rollNo;
  final String name;
  final bool isLeader;

  const PlacementTeamMember({
    required this.sNo,
    required this.id,
    required this.rollNo,
    required this.name,
    this.isLeader = false,
  });

  factory PlacementTeamMember.fromJson(Map<String, dynamic> json,
      {int index = 1}) {
    return PlacementTeamMember(
      sNo: (json['s_no'] as num?)?.toInt() ?? index,
      id: json['id']?.toString() ?? '',
      rollNo: json['roll_no']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      isLeader: json['is_leader'] == true,
    );
  }
}

/// A squad with its members.
class PlacementTeam {
  final String id;
  final String teamCode;
  final String teamName;
  final String? objective;
  final int targetSize;
  final List<PlacementTeamMember> members;

  const PlacementTeam({
    required this.id,
    required this.teamCode,
    required this.teamName,
    this.objective,
    required this.targetSize,
    required this.members,
  });

  /// The appointed leader, if there is one.
  PlacementTeamMember? get leader =>
      members.where((member) => member.isLeader).firstOrNull;

  factory PlacementTeam.fromJson(Map<String, dynamic> json) {
    final code = json['team_code']?.toString() ?? '';

    final rawMembers =
        (json['members'] as List? ?? const []).whereType<Map>().toList();

    final members = <PlacementTeamMember>[];
    for (int i = 0; i < rawMembers.length; i++) {
      members.add(PlacementTeamMember.fromJson(
          Map<String, dynamic>.from(rawMembers[i]),
          index: i + 1));
    }

    return PlacementTeam(
      id: json['id']?.toString() ?? '',
      teamCode: code,
      teamName: json['team_name']?.toString() ?? code,
      objective: json['objective']?.toString(),
      targetSize: (json['target_size'] as num?)?.toInt() ?? members.length,
      members: members,
    );
  }
}

/// Loads the squads of a batch, with a short-lived cache per batch.
class PlacementTeamsRepository {
  static final PlacementTeamsRepository _instance =
      PlacementTeamsRepository._internal();
  factory PlacementTeamsRepository() => _instance;
  PlacementTeamsRepository._internal();

  static const _cacheDuration = Duration(minutes: 5);

  List<PlacementTeam> _cachedTeams = const [];
  String? _cachedFor;
  DateTime? _lastFetched;

  /// The squads of [batchCode], or of the member's own batch when it is null.
  /// Throws if they cannot be loaded.
  Future<List<PlacementTeam>> getTeams({
    String? batchCode,
    bool forceRefresh = false,
  }) async {
    final client = Supabase.instance.client;
    final cacheKey = '${client.auth.currentUser?.id}|${batchCode ?? ''}';
    final fetched = _lastFetched;
    if (!forceRefresh &&
        _cachedFor == cacheKey &&
        fetched != null &&
        DateTime.now().difference(fetched) < _cacheDuration) {
      return _cachedTeams;
    }

    final rows = await client
        .rpc('get_batch_placement_teams', params: {'p_batch_code': batchCode});
    _cachedTeams = [
      for (final row in rows as List)
        PlacementTeam.fromJson(Map<String, dynamic>.from(row as Map)),
    ];
    _cachedFor = cacheKey;
    _lastFetched = DateTime.now();
    return _cachedTeams;
  }

  void clearCache() {
    _cachedTeams = const [];
    _cachedFor = null;
    _lastFetched = null;
  }
}
