import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failure.dart';
import '../../data/discover_api.dart';
import '../../data/discover_models.dart';
import '../../data/discover_prefs.dart';

/// Where a reels list comes from: the main Discover feed, the customer's saved posts, or one
/// cafe's posts.
class ReelsSource extends Equatable {
  final String kind; // feed | saved | cafe
  final String? tenantId;
  const ReelsSource._(this.kind, [this.tenantId]);

  static const feed = ReelsSource._('feed');
  static const saved = ReelsSource._('saved');
  factory ReelsSource.cafe(String tenantId) => ReelsSource._('cafe', tenantId);

  @override
  List<Object?> get props => [kind, tenantId];
}

enum ReelsStatus { loading, ready, error }

class ReelsState extends Equatable {
  final ReelsStatus status;
  final List<DiscoverPost> posts;
  final String? nextCursor;
  final bool loadingMore;
  final int index;
  final String? errorMessage;

  const ReelsState({
    this.status = ReelsStatus.loading,
    this.posts = const [],
    this.nextCursor,
    this.loadingMore = false,
    this.index = 0,
    this.errorMessage,
  });

  DiscoverPost? get current => index >= 0 && index < posts.length ? posts[index] : null;

  ReelsState copyWith({
    ReelsStatus? status,
    List<DiscoverPost>? posts,
    String? nextCursor,
    bool clearCursor = false,
    bool? loadingMore,
    int? index,
    String? errorMessage,
  }) =>
      ReelsState(
        status: status ?? this.status,
        posts: posts ?? this.posts,
        nextCursor: clearCursor ? null : (nextCursor ?? this.nextCursor),
        loadingMore: loadingMore ?? this.loadingMore,
        index: index ?? this.index,
        errorMessage: errorMessage,
      );

  @override
  List<Object?> get props => [status, posts, nextCursor, loadingMore, index, errorMessage];
}

/// The outcome of a like/save/share tap, for the page to show a message.
sealed class ReelActionResult {
  const ReelActionResult();
}

class ReelActionOk extends ReelActionResult {
  const ReelActionOk();
}

class ReelActionFailed extends ReelActionResult {
  final String message;
  const ReelActionFailed(this.message);
}

class ReelsCubit extends Cubit<ReelsState> {
  final DiscoverApi _api;
  final DiscoverPrefs _prefs;
  final ReelsSource source;

  /// Load the next page when the viewer is this many reels from the end.
  static const preloadDistance = 3;

  ReelsCubit({required DiscoverApi api, required DiscoverPrefs prefs, required this.source, ReelsState? initial})
      : _api = api,
        _prefs = prefs,
        super(initial ?? const ReelsState());

  /// Loads the first page. With [refresh] the current reels stay on screen until the new ones
  /// arrive (pull to refresh).
  Future<void> load({bool refresh = false}) async {
    if (!refresh || state.posts.isEmpty) emit(state.copyWith(status: ReelsStatus.loading, index: 0));
    final result = await _page(null);
    result.match(
      (f) => emit(refresh && state.posts.isNotEmpty
          ? state.copyWith(errorMessage: f.message)
          : state.copyWith(status: ReelsStatus.error, errorMessage: f.message)),
      (page) => emit(ReelsState(status: ReelsStatus.ready, posts: page.items, nextCursor: page.nextCursor)),
    );
  }

  Future<void> loadMore() async {
    if (state.loadingMore || state.nextCursor == null || state.status != ReelsStatus.ready) return;
    emit(state.copyWith(loadingMore: true));
    final result = await _page(state.nextCursor);
    result.match(
      (_) => emit(state.copyWith(loadingMore: false)),
      (page) {
        final seen = state.posts.map((p) => p.id).toSet();
        emit(state.copyWith(
          loadingMore: false,
          posts: [...state.posts, ...page.items.where((p) => !seen.contains(p.id))],
          nextCursor: page.nextCursor,
          clearCursor: page.nextCursor == null,
        ));
      },
    );
  }

  Future<Either<Failure, Paged<DiscoverPost>>> _page(String? cursor) {
    switch (source.kind) {
      case 'saved':
        return _api.saved(cursor: cursor);
      case 'cafe':
        // A cafe has few posts: one big page covers the 12 its profile shows.
        return _api.feed(cursor: cursor, tenantId: source.tenantId, limit: 20);
      default:
        return _api.feed(cursor: cursor, exclude: _prefs.hiddenCafeIds);
    }
  }

  /// Loads the first page and moves to [postId] (loading a few more pages if it is further down).
  Future<void> loadAndFocus(String postId) async {
    await load();
    for (var tries = 0; tries < 5; tries++) {
      final i = state.posts.indexWhere((p) => p.id == postId);
      if (i >= 0) {
        emit(state.copyWith(index: i));
        return;
      }
      if (state.nextCursor == null) return;
      await loadMore();
    }
  }

  void setIndex(int index) {
    if (index == state.index) return;
    emit(state.copyWith(index: index));
    if (index >= state.posts.length - preloadDistance) loadMore();
  }

  void _replace(DiscoverPost updated) {
    emit(state.copyWith(posts: [for (final p in state.posts) p.id == updated.id ? updated : p]));
  }

  DiscoverPost? _find(String postId) {
    for (final p in state.posts) {
      if (p.id == postId) return p;
    }
    return null;
  }

  /// Shows the change at once, then confirms with the server's count (or rolls back).
  Future<ReelActionResult> toggleLike(String postId, {bool? to}) async {
    final post = _find(postId);
    if (post == null) return const ReelActionOk();
    final liked = to ?? !post.likedByMe;
    if (liked == post.likedByMe) return const ReelActionOk();
    _replace(post.copyWith(likedByMe: liked, likeCount: (post.likeCount + (liked ? 1 : -1)).clamp(0, 1 << 31)));
    final result = await _api.setLiked(postId, liked);
    return result.match((f) {
      final now = _find(postId);
      if (now != null) _replace(now.copyWith(likedByMe: post.likedByMe, likeCount: post.likeCount));
      return ReelActionFailed(f.message);
    }, (count) {
      final now = _find(postId);
      if (now != null) _replace(now.copyWith(likeCount: count));
      return const ReelActionOk();
    });
  }

  Future<ReelActionResult> toggleSave(String postId) async {
    final post = _find(postId);
    if (post == null) return const ReelActionOk();
    final saved = !post.savedByMe;
    _replace(post.copyWith(savedByMe: saved, saveCount: (post.saveCount + (saved ? 1 : -1)).clamp(0, 1 << 31)));
    final result = await _api.setSaved(postId, saved);
    return result.match((f) {
      final now = _find(postId);
      if (now != null) _replace(now.copyWith(savedByMe: post.savedByMe, saveCount: post.saveCount));
      return ReelActionFailed(f.message);
    }, (count) {
      final now = _find(postId);
      if (now != null) {
        _replace(now.copyWith(saveCount: count));
        // Unsaving from the Saved list takes the post off that list.
        if (source == ReelsSource.saved && !saved) removePost(postId);
      }
      return const ReelActionOk();
    });
  }

  /// Counts a share (the server counts one per person per post every few minutes).
  Future<void> recordShare(String postId) async {
    final result = await _api.recordShare(postId);
    result.match((_) {}, (count) {
      final now = _find(postId);
      if (now != null) _replace(now.copyWith(shareCount: count));
    });
  }

  void removePost(String postId) {
    final i = state.posts.indexWhere((p) => p.id == postId);
    if (i < 0) return;
    final posts = [...state.posts]..removeAt(i);
    emit(state.copyWith(posts: posts, index: state.index.clamp(0, posts.isEmpty ? 0 : posts.length - 1)));
    if (posts.length - state.index <= preloadDistance) loadMore();
  }

  /// Hides every post from this cafe in the main feed, on this phone.
  Future<void> hideCafe(String tenantId) async {
    await _prefs.hideCafe(tenantId);
    final current = state.current;
    final posts = state.posts.where((p) => p.cafe.id != tenantId).toList();
    var index = current == null ? 0 : posts.indexWhere((p) => p.id == current.id);
    if (index < 0) index = state.index.clamp(0, posts.isEmpty ? 0 : posts.length - 1);
    emit(state.copyWith(posts: posts, index: index));
    if (posts.length - index <= preloadDistance) loadMore();
  }

  Future<ReelActionResult> report(String postId, String reason, String? details) async {
    final result = await _api.reportPost(postId, reason, details);
    return result.match((f) => ReelActionFailed(f.message), (_) {
      removePost(postId);
      return const ReelActionOk();
    });
  }
}
