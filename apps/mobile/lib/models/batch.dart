/// One intake of students, for example "2025".
///
/// Batches move from pending onboarding to junior, senior and graduated. The
/// administrators choose the batch codes and move the stages.
enum BatchStatus { activeSenior, activeJunior, pendingOnboarding, graduated }

extension BatchStatusExtension on BatchStatus {
  String get dbValue {
    switch (this) {
      case BatchStatus.activeSenior:
        return 'active_senior';
      case BatchStatus.activeJunior:
        return 'active_junior';
      case BatchStatus.pendingOnboarding:
        return 'pending_onboarding';
      case BatchStatus.graduated:
        return 'graduated';
    }
  }

  bool get isActive =>
      this == BatchStatus.activeSenior ||
      this == BatchStatus.activeJunior ||
      this == BatchStatus.pendingOnboarding;

  static BatchStatus fromDb(String value) {
    switch (value) {
      case 'active_senior':
        return BatchStatus.activeSenior;
      case 'active_junior':
        return BatchStatus.activeJunior;
      case 'pending_onboarding':
        return BatchStatus.pendingOnboarding;
      default:
        return BatchStatus.graduated;
    }
  }
}

class Batch {
  final String id;
  final String batchCode;
  final int startYear;
  final int endYear;
  final BatchStatus status;
  final DateTime createdAt;
  final DateTime updatedAt;

  const Batch({
    required this.id,
    required this.batchCode,
    required this.startYear,
    required this.endYear,
    required this.status,
    required this.createdAt,
    required this.updatedAt,
  });

  factory Batch.fromMap(Map<String, dynamic> data) {
    return Batch(
      id: data['id'] as String,
      batchCode: data['batch_code'] as String,
      startYear: data['start_year'] as int,
      endYear: data['end_year'] as int,
      status: BatchStatusExtension.fromDb(data['status'] as String),
      createdAt: DateTime.parse(data['created_at'] as String),
      updatedAt: DateTime.parse(data['updated_at'] as String),
    );
  }

  Map<String, dynamic> toMap() => {
        'id': id,
        'batch_code': batchCode,
        'start_year': startYear,
        'end_year': endYear,
        'status': status.dbValue,
        'created_at': createdAt.toIso8601String(),
        'updated_at': updatedAt.toIso8601String(),
      };

  bool get isSenior => status == BatchStatus.activeSenior;
  bool get isJunior =>
      status == BatchStatus.activeJunior ||
      status == BatchStatus.pendingOnboarding;
  bool get isGraduated => status == BatchStatus.graduated;

  @override
  String toString() => 'Batch($batchCode, $status)';

  @override
  bool operator ==(Object other) =>
      identical(this, other) || (other is Batch && other.id == id);

  @override
  int get hashCode => id.hashCode;
}
