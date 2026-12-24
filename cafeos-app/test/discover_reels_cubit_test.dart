import 'dart:convert';
import 'dart:io';
import 'package:cafeos_app/core/error/failure.dart';
import 'package:cafeos_app/features/discover/data/discover_api.dart';
import 'package:cafeos_app/features/discover/data/discover_models.dart';
import 'package:cafeos_app/features/discover/data/discover_prefs.dart';
import 'package:cafeos_app/features/discover/presentation/cubit/reels_cubit.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, dynamic> _base() => jsonDecode(File('test/fixtures/discover_video_post.json').readAsStringSync()) as Map<String, dynamic>;

DiscoverPost post(String id, {String cafeId = 'cafe-a', int likes = 0, bool liked = false}) {
  final j = _base()
    ..['id'] = id
    ..['likeCount'] = likes
    ..['likedByMe'] = liked;
  (j['cafe'] as Map)['id'] = cafeId;
  return DiscoverPost.fromJson(j);
}

/// Pages of posts, and switchable failures, without a server.
class FakeDiscoverApi extends DiscoverApi {
  FakeDiscoverApi(this.pages) : super(Dio());
  final List<Paged<DiscoverPost>> pages;
  final List<Map<String, Object?>> feedCalls = [];
  bool failLike = false;
  int serverLikeCount = 7;
  final List<String> reported = [];

  @override
  Future<Either<Failure, Paged<DiscoverPost>>> feed({String? cursor, int? limit, String? tenantId, List<String> exclude = const []}) async {
    feedCalls.add({'cursor': cursor, 'tenantId': tenantId, 'exclude': exclude, 'limit': limit});
    final i = cursor == null ? 0 : int.parse(cursor);
    return Right(pages[i]);
  }

  @override
  Future<Either<Failure, Paged<DiscoverPost>>> saved({String? cursor}) async => Right(pages[cursor == null ? 0 : int.parse(cursor)]);

  @override
  Future<Either<Failure, int>> setLiked(String postId, bool liked) async =>
      failLike ? const Left(NetworkFailure()) : Right(serverLikeCount);

  @override
  Future<Either<Failure, int>> setSaved(String postId, bool saved) async => Right(saved ? 1 : 0);

  @override
  Future<Either<Failure, void>> reportPost(String postId, String reason, String? details) async {
    reported.add('$postId:$reason');
    return const Right(null);
  }
}

void main() {
  late DiscoverPrefs prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = await DiscoverPrefs.create();
  });

  test('loads the first page', () async {
    final api = FakeDiscoverApi([Paged([post('1'), post('2')], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    expect(cubit.state.status, ReelsStatus.ready);
    expect(cubit.state.posts.map((p) => p.id), ['1', '2']);
    expect(cubit.state.nextCursor, isNull);
  });

  test('moving near the end loads the next page, without duplicates', () async {
    final api = FakeDiscoverApi([
      Paged([post('1'), post('2'), post('3'), post('4')], '1'),
      Paged([post('4'), post('5')], null),
    ]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    cubit.setIndex(1); // 4 posts, 3 from the end -> load more
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state.posts.map((p) => p.id), ['1', '2', '3', '4', '5']);
    expect(cubit.state.nextCursor, isNull);
    expect(api.feedCalls.last['cursor'], '1');
  });

  test('like shows at once and takes the server count', () async {
    final api = FakeDiscoverApi([Paged([post('1', likes: 6)], null)])..serverLikeCount = 9;
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    final pending = cubit.toggleLike('1');
    expect(cubit.state.posts.first.likedByMe, isTrue);
    expect(cubit.state.posts.first.likeCount, 7);
    expect(await pending, isA<ReelActionOk>());
    expect(cubit.state.posts.first.likeCount, 9);
  });

  test('a failed like is rolled back', () async {
    final api = FakeDiscoverApi([Paged([post('1', likes: 6)], null)])..failLike = true;
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    final result = await cubit.toggleLike('1');
    expect(result, isA<ReelActionFailed>());
    expect(cubit.state.posts.first.likedByMe, isFalse);
    expect(cubit.state.posts.first.likeCount, 6);
  });

  test('double-tap like never unlikes', () async {
    final api = FakeDiscoverApi([Paged([post('1', likes: 3, liked: true)], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    await cubit.toggleLike('1', to: true);
    expect(cubit.state.posts.first.likedByMe, isTrue);
    expect(cubit.state.posts.first.likeCount, 3);
  });

  test('hiding a cafe removes its posts, remembers it and skips it next time', () async {
    final api = FakeDiscoverApi([Paged([post('1', cafeId: 'a'), post('2', cafeId: 'b'), post('3', cafeId: 'a')], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    await cubit.hideCafe('a');
    expect(cubit.state.posts.map((p) => p.id), ['2']);
    expect(prefs.hiddenCafeIds, ['a']);
    await cubit.load();
    expect(api.feedCalls.last['exclude'], ['a']);
  });

  test("a cafe's own reels ignore hidden cafes and ask for a bigger page", () async {
    await prefs.hideCafe('a');
    final api = FakeDiscoverApi([Paged([post('1', cafeId: 'a')], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.cafe('a'));
    await cubit.load();
    expect(api.feedCalls.last['tenantId'], 'a');
    expect(api.feedCalls.last['limit'], 20);
    expect(cubit.state.posts, hasLength(1));
  });

  test('opening at a chosen post moves to it', () async {
    final api = FakeDiscoverApi([Paged([post('1'), post('2'), post('3')], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.cafe('cafe-a'));
    await cubit.loadAndFocus('3');
    expect(cubit.state.index, 2);
  });

  test('reporting takes the post off the list', () async {
    final api = FakeDiscoverApi([Paged([post('1'), post('2')], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.feed);
    await cubit.load();
    final result = await cubit.report('1', 'SPAM', null);
    expect(result, isA<ReelActionOk>());
    expect(api.reported, ['1:SPAM']);
    expect(cubit.state.posts.map((p) => p.id), ['2']);
  });

  test('unsaving on the Saved list removes the post', () async {
    final saved = _base()
      ..['id'] = 's1'
      ..['savedByMe'] = true
      ..['saveCount'] = 1;
    final api = FakeDiscoverApi([Paged([DiscoverPost.fromJson(saved)], null)]);
    final cubit = ReelsCubit(api: api, prefs: prefs, source: ReelsSource.saved);
    await cubit.load();
    await cubit.toggleSave('s1');
    expect(cubit.state.posts, isEmpty);
  });

  test('sound starts on for phones (tests run as a phone)', () {
    expect(prefs.soundOn, isTrue);
  });
}
