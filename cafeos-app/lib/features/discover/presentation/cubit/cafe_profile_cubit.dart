import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/discover_api.dart';
import '../../data/discover_models.dart';

enum CafeProfileStatus { loading, ready, error }

class CafeProfileState extends Equatable {
  final CafeProfileStatus status;
  final CafeProfile? profile;
  final String? errorMessage;
  final bool savingReview;

  const CafeProfileState({this.status = CafeProfileStatus.loading, this.profile, this.errorMessage, this.savingReview = false});

  CafeProfileState copyWith({CafeProfileStatus? status, CafeProfile? profile, String? errorMessage, bool? savingReview}) => CafeProfileState(
        status: status ?? this.status,
        profile: profile ?? this.profile,
        errorMessage: errorMessage,
        savingReview: savingReview ?? this.savingReview,
      );

  @override
  List<Object?> get props => [status, profile?.cafe.id, profile?.rating, profile?.myReview, profile?.reviews, errorMessage, savingReview];
}

/// A cafe's Discover profile: rating, latest reviews, the customer's own review and post thumbs.
class CafeProfileCubit extends Cubit<CafeProfileState> {
  final DiscoverApi _api;
  final String tenantId;

  CafeProfileCubit({required DiscoverApi api, required this.tenantId})
      : _api = api,
        super(const CafeProfileState());

  Future<void> load() async {
    emit(state.copyWith(status: CafeProfileStatus.loading));
    final result = await _api.cafeProfile(tenantId);
    result.match(
      (f) => emit(state.copyWith(status: CafeProfileStatus.error, errorMessage: f.message)),
      (profile) => emit(CafeProfileState(status: CafeProfileStatus.ready, profile: profile)),
    );
  }

  /// Returns an error message, or null when the review was saved.
  Future<String?> saveReview(int rating, String? comment) async {
    emit(state.copyWith(savingReview: true));
    final result = await _api.saveReview(tenantId, rating: rating, comment: comment);
    return result.match((f) {
      emit(state.copyWith(savingReview: false));
      return f.message;
    }, (saved) {
      final (review, rating) = saved;
      final p = state.profile;
      if (p != null) {
        // A published review replaces the old one in the list; a hidden one only shows to its author.
        final others = p.reviews.where((r) => r.id != review.id && !r.isMine).toList();
        final reviews = review.isHidden ? others : [review, ...others].take(5).toList();
        emit(CafeProfileState(
          status: CafeProfileStatus.ready,
          profile: CafeProfile(cafe: p.cafe, rating: rating, reviews: reviews, myReview: review, posts: p.posts, postCount: p.postCount, shareUrl: p.shareUrl),
        ));
      } else {
        emit(state.copyWith(savingReview: false));
      }
      return null;
    });
  }

  Future<String?> deleteReview() async {
    emit(state.copyWith(savingReview: true));
    final result = await _api.deleteReview(tenantId);
    return result.match((f) {
      emit(state.copyWith(savingReview: false));
      return f.message;
    }, (rating) {
      final p = state.profile;
      if (p != null) {
        emit(CafeProfileState(
          status: CafeProfileStatus.ready,
          profile: CafeProfile(
            cafe: p.cafe,
            rating: rating,
            reviews: p.reviews.where((r) => !r.isMine).toList(),
            myReview: null,
            posts: p.posts,
            postCount: p.postCount,
            shareUrl: p.shareUrl,
          ),
        ));
      }
      return null;
    });
  }
}
