import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failure.dart';
import '../../data/discover_models.dart';
import '../../data/discover_owner_api.dart';

enum OwnerStatus { checking, signedOut, loading, ready, error }

class OwnerState extends Equatable {
  final OwnerStatus status;
  final OwnerOverview? overview;
  final List<OwnerPost> posts;
  final String? nextCursor;
  final bool loadingMore;
  final bool signingIn;
  final String? errorMessage;
  final RatingBreakdown? reviewRating;
  final List<CafeReview>? reviews;
  final String? reviewsCursor;

  const OwnerState({
    this.status = OwnerStatus.checking,
    this.overview,
    this.posts = const [],
    this.nextCursor,
    this.loadingMore = false,
    this.signingIn = false,
    this.errorMessage,
    this.reviewRating,
    this.reviews,
    this.reviewsCursor,
  });

  OwnerState copyWith({
    OwnerStatus? status,
    OwnerOverview? overview,
    List<OwnerPost>? posts,
    String? nextCursor,
    bool clearCursor = false,
    bool? loadingMore,
    bool? signingIn,
    String? errorMessage,
    RatingBreakdown? reviewRating,
    List<CafeReview>? reviews,
    String? reviewsCursor,
    bool clearReviewsCursor = false,
  }) =>
      OwnerState(
        status: status ?? this.status,
        overview: overview ?? this.overview,
        posts: posts ?? this.posts,
        nextCursor: clearCursor ? null : (nextCursor ?? this.nextCursor),
        loadingMore: loadingMore ?? this.loadingMore,
        signingIn: signingIn ?? this.signingIn,
        errorMessage: errorMessage,
        reviewRating: reviewRating ?? this.reviewRating,
        reviews: reviews ?? this.reviews,
        reviewsCursor: clearReviewsCursor ? null : (reviewsCursor ?? this.reviewsCursor),
      );

  @override
  List<Object?> get props => [status, overview?.cafe, overview?.postsToday, posts, nextCursor, loadingMore, signingIn, errorMessage, reviewRating, reviews, reviewsCursor];
}

/// The cafe owner's side of Discover: sign-in, their posts and their cafe's reviews.
class OwnerCubit extends Cubit<OwnerState> {
  final DiscoverOwnerApi _api;
  OwnerCubit({required DiscoverOwnerApi api})
      : _api = api,
        super(const OwnerState());

  DiscoverOwnerApi get api => _api;

  Future<void> start() async {
    if (!await _api.hasSession()) {
      emit(const OwnerState(status: OwnerStatus.signedOut));
      return;
    }
    await refresh();
  }

  bool _signedOutBy(Failure f) {
    if (f is UnauthorizedFailure) {
      emit(const OwnerState(status: OwnerStatus.signedOut, errorMessage: 'Please sign in again.'));
      return true;
    }
    return false;
  }

  Future<void> signIn(String email, String password) async {
    emit(state.copyWith(signingIn: true));
    final result = await _api.signIn(email, password);
    await result.match(
      (f) async => emit(state.copyWith(signingIn: false, errorMessage: f.message)),
      (_) async {
        emit(state.copyWith(signingIn: false));
        await refresh();
      },
    );
  }

  Future<void> signOut() async {
    await _api.signOut();
    emit(const OwnerState(status: OwnerStatus.signedOut));
  }

  Future<void> refresh() async {
    if (state.status != OwnerStatus.ready) emit(state.copyWith(status: OwnerStatus.loading));
    final result = await _api.overview();
    result.match(
      (f) {
        if (_signedOutBy(f)) return;
        // A 403 means this account can't manage Discover (not the owner, or not a cafe).
        if (f is ServerFailure && f.statusCode == 403) {
          _api.signOut();
          emit(OwnerState(status: OwnerStatus.signedOut, errorMessage: f.message));
          return;
        }
        emit(state.copyWith(status: OwnerStatus.error, errorMessage: f.message));
      },
      (o) => emit(state.copyWith(status: OwnerStatus.ready, overview: o, posts: o.posts, nextCursor: o.nextCursor, clearCursor: o.nextCursor == null)),
    );
  }

  Future<void> loadMorePosts() async {
    if (state.loadingMore || state.nextCursor == null) return;
    emit(state.copyWith(loadingMore: true));
    final result = await _api.overview(cursor: state.nextCursor);
    result.match(
      (f) {
        if (_signedOutBy(f)) return;
        emit(state.copyWith(loadingMore: false));
      },
      (o) {
        final seen = state.posts.map((p) => p.id).toSet();
        emit(state.copyWith(
          loadingMore: false,
          posts: [...state.posts, ...o.posts.where((p) => !seen.contains(p.id))],
          nextCursor: o.nextCursor,
          clearCursor: o.nextCursor == null,
        ));
      },
    );
  }

  /// Puts a new or edited post into the list (newest first for new ones).
  void upsertPost(OwnerPost post) {
    final exists = state.posts.any((p) => p.id == post.id);
    emit(state.copyWith(posts: exists ? [for (final p in state.posts) p.id == post.id ? post : p] : [post, ...state.posts]));
  }

  /// Returns an error message, or null on success.
  Future<String?> setHidden(OwnerPost post, bool hidden) async {
    final result = await _api.updatePost(post.id, hidden: hidden);
    return result.match((f) {
      if (_signedOutBy(f)) return null;
      return f.message;
    }, (updated) {
      upsertPost(updated);
      return null;
    });
  }

  Future<String?> delete(OwnerPost post) async {
    final result = await _api.deletePost(post.id);
    return result.match((f) {
      if (_signedOutBy(f)) return null;
      return f.message;
    }, (_) {
      emit(state.copyWith(posts: state.posts.where((p) => p.id != post.id).toList()));
      return null;
    });
  }

  Future<void> loadReviews({bool more = false}) async {
    if (more && state.reviewsCursor == null) return;
    final result = await _api.reviews(cursor: more ? state.reviewsCursor : null);
    result.match(
      (f) {
        if (_signedOutBy(f)) return;
        emit(state.copyWith(errorMessage: f.message, reviews: state.reviews ?? const []));
      },
      (data) {
        final (rating, page) = data;
        emit(state.copyWith(
          reviewRating: rating,
          reviews: more ? [...?state.reviews, ...page.items] : page.items,
          reviewsCursor: page.nextCursor,
          clearReviewsCursor: page.nextCursor == null,
        ));
      },
    );
  }

  Future<String?> reportReview(CafeReview review, String reason, String? details) async {
    final result = await _api.reportReview(review.id, reason, details);
    return result.match((f) {
      if (_signedOutBy(f)) return null;
      return f.message;
    }, (_) {
      emit(state.copyWith(reviews: [
        for (final r in state.reviews ?? const <CafeReview>[])
          r.id == review.id
              ? CafeReview(
                  id: r.id,
                  rating: r.rating,
                  comment: r.comment,
                  authorName: r.authorName,
                  orderedHere: r.orderedHere,
                  createdAt: r.createdAt,
                  edited: r.edited,
                  status: r.status,
                  reportedByMe: true,
                )
              : r,
      ]));
      return null;
    });
  }
}
