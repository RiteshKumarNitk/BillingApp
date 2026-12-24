import 'dart:convert';
import 'dart:typed_data';
import 'package:cafeos_app/core/error/failure.dart';
import 'package:cafeos_app/features/discover/data/discover_owner_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

/// Keeps the owner token in memory instead of the phone's secure storage.
class MemoryTokenStore extends DiscoverOwnerTokenStore {
  String? token;
  @override
  Future<String?> read() async => token;
  @override
  Future<void> save(String t) async => token = t;
  @override
  Future<void> clear() async => token = null;
}

/// Answers every request with [handler]'s status and JSON, and records what was sent.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);
  final (int, Object) Function(RequestOptions) handler;
  final List<RequestOptions> requests = [];

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    requests.add(options);
    final (status, body) = handler(options);
    return ResponseBody.fromString(jsonEncode(body), status, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    });
  }

  @override
  void close({bool force = false}) {}
}

DiscoverOwnerApi apiWith(MemoryTokenStore store, FakeAdapter adapter) {
  final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test/api/mobile'))..httpClientAdapter = adapter;
  return DiscoverOwnerApi(store, dio: dio, uploadDio: Dio()..httpClientAdapter = adapter);
}

Map<String, Object> login(String role) => {
      'token': 'tok-$role',
      'user': {'id': 'u1', 'name': 'Aarav', 'email': 'owner@example.test', 'role': role, 'tenantId': 't1'},
      'tenant': {'id': 't1', 'name': 'Saffron Sips Cafe'},
    };

void main() {
  test('the cafe owner (Admin) signs in and the token is kept for owner calls only', () async {
    final store = MemoryTokenStore();
    final adapter = FakeAdapter((o) => o.path == '/auth/login'
        ? (200, login('ADMIN'))
        : (200, {'cafe': {'id': 't1', 'name': 'Saffron Sips Cafe', 'listed': true}, 'rating': {'average': null, 'count': 0}, 'postsToday': 0, 'postsPerDayLimit': 20, 'posts': [], 'nextCursor': null}));
    final api = apiWith(store, adapter);

    final result = await api.signIn(' owner@example.test ', 'secret');
    expect(result.isRight(), isTrue);
    expect(store.token, 'tok-ADMIN');
    // The sign-in request itself carries no token; later calls do.
    expect(adapter.requests.first.headers['Authorization'], isNull);
    expect((adapter.requests.first.data as Map)['email'], 'owner@example.test');

    final overview = await api.overview();
    expect(overview.isRight(), isTrue);
    expect(adapter.requests.last.headers['Authorization'], 'Bearer tok-ADMIN');
  });

  test('staff who are not the owner are turned away and nothing is saved', () async {
    final store = MemoryTokenStore();
    final api = apiWith(store, FakeAdapter((_) => (200, login('USER'))));
    final result = await api.signIn('cashier@example.test', 'secret');
    expect(result.isLeft(), isTrue);
    result.match((f) {
      expect(f, isA<ValidationFailure>());
      expect(f.message, contains('Only the cafe owner'));
    }, (_) {});
    expect(store.token, isNull);
  });

  test('a rejected token (401) is dropped so the owner signs in again', () async {
    final store = MemoryTokenStore()..token = 'old';
    final api = apiWith(store, FakeAdapter((_) => (401, {'error': 'Unauthorized'})));
    final result = await api.overview();
    expect(result.isLeft(), isTrue);
    result.match((f) => expect(f, isA<UnauthorizedFailure>()), (_) {});
    expect(store.token, isNull);
  });

  test('wrong password shows the server message', () async {
    final store = MemoryTokenStore();
    final api = apiWith(store, FakeAdapter((_) => (401, {'error': 'Invalid credentials'})));
    final result = await api.signIn('owner@example.test', 'wrong');
    result.match((f) => expect(f.message, 'Invalid credentials'), (_) => fail('should fail'));
    expect(store.token, isNull);
  });

  test('editing sends only the changed fields, and null to remove music', () async {
    final store = MemoryTokenStore()..token = 't';
    final adapter = FakeAdapter((_) => (200, {
          'post': {'id': 'p1', 'kind': 'PHOTO', 'caption': 'New', 'media': [], 'status': 'PUBLISHED', 'createdAt': '2026-12-20T10:00:00.000Z'},
        }));
    final api = apiWith(store, adapter);
    await api.updatePost('p1', caption: 'New', clearMusic: true);
    final sent = adapter.requests.last.data as Map;
    expect(sent, {'caption': 'New', 'musicTrackId': null});
    expect(adapter.requests.last.method, 'PATCH');
  });
}
