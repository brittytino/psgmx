import 'package:flutter_test/flutter_test.dart';
import 'package:psgmx_mobile/models/placement_session.dart';

void main() {
  test('reads a session with its batch and squads', () {
    final session = PlacementSession.fromMap(const {
      'id': 's1',
      'batch_id': 'b1',
      'topic': 'Mock interviews',
      'session_type': 'offline',
      'session_datetime': '2030-01-02T03:04:00+00:00',
      'is_locked': true,
      'target_team_ids': ['t1'],
      'batches': {'batch_code': '2031'},
    });
    expect(session.batchCode, '2031');
    expect(session.startsAt.toUtc(), DateTime.utc(2030, 1, 2, 3, 4));
    expect(session.targetTeamIds, ['t1']);
    expect(session.isLocked, isTrue);
    expect(session.copyWith(isLocked: false).isLocked, isFalse);
  });

  test('a session without squads is for the whole batch', () {
    final session = PlacementSession.fromMap(const {
      'id': 's1',
      'batch_id': 'b1',
      'session_datetime': '2030-01-02T03:04:00+00:00',
      'target_team_ids': null,
      'batches': null,
    });
    expect(session.targetTeamIds, isEmpty);
    expect(session.batchCode, isEmpty);
    expect(session.isLocked, isFalse);
  });
}
