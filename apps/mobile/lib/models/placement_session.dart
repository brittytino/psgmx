/// One scheduled preparation session, as an administrator sees it.
class PlacementSession {
  final String id;
  final String batchId;
  final String batchCode;
  final String topic;
  final String sessionType;

  /// Start, in this device's time zone.
  final DateTime startsAt;

  /// Attendance of a locked session cannot be changed by anyone.
  final bool isLocked;

  /// Squads the session is for. Empty means the whole batch.
  final List<String> targetTeamIds;

  const PlacementSession({
    required this.id,
    required this.batchId,
    required this.batchCode,
    required this.topic,
    required this.sessionType,
    required this.startsAt,
    required this.isLocked,
    this.targetTeamIds = const [],
  });

  factory PlacementSession.fromMap(Map<String, dynamic> map) {
    final batch = map['batches'];
    return PlacementSession(
      id: map['id'] as String,
      batchId: map['batch_id'] as String,
      batchCode: batch is Map ? batch['batch_code']?.toString() ?? '' : '',
      topic: map['topic']?.toString() ?? '',
      sessionType: map['session_type']?.toString() ?? '',
      startsAt: DateTime.parse(map['session_datetime'] as String).toLocal(),
      isLocked: map['is_locked'] == true,
      targetTeamIds: (map['target_team_ids'] as List? ?? const [])
          .map((id) => id.toString())
          .toList(growable: false),
    );
  }

  PlacementSession copyWith({bool? isLocked}) => PlacementSession(
        id: id,
        batchId: batchId,
        batchCode: batchCode,
        topic: topic,
        sessionType: sessionType,
        startsAt: startsAt,
        isLocked: isLocked ?? this.isLocked,
        targetTeamIds: targetTeamIds,
      );
}

/// A student whose attendance can be marked.
class SessionStudent {
  final String id;
  final String name;
  final String regNo;

  const SessionStudent({
    required this.id,
    required this.name,
    required this.regNo,
  });

  factory SessionStudent.fromMap(Map<String, dynamic> map) => SessionStudent(
        id: map['id'] as String,
        name: map['name']?.toString() ?? '',
        regNo: map['reg_no']?.toString() ?? '',
      );
}
