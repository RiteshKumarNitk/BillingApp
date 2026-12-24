import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../core/error/failure.dart';
import '../../../core/network/dio_failure_mapper.dart';
import 'discover_models.dart';

/// Customer-side Discover calls, through the app's shared Dio, so a signed-in customer's token is
/// sent and guests browse without one. Every call returns `Either<Failure, T>`, like the other
/// repositories in the app.
class DiscoverApi {
  final Dio _dio;
  DiscoverApi(this._dio);

  Future<Either<Failure, T>> _run<T>(Future<T> Function() body) async {
    try {
      return Right(await body());
    } on DioException catch (e) {
      return Left(mapDioExceptionToFailure(e));
    } catch (_) {
      return const Left(ServerFailure('Something went wrong. Please try again.'));
    }
  }

  Map<String, dynamic> _map(Response<dynamic> r) => Map<String, dynamic>.from(r.data as Map);

  Paged<DiscoverPost> _posts(Map<String, dynamic> body) => Paged(
        ((body['posts'] as List?) ?? []).map((p) => DiscoverPost.fromJson(Map<String, dynamic>.from(p as Map))).toList(),
        body['nextCursor'] as String?,
      );

  /// The reels, newest first. [tenantId] limits it to one cafe; [exclude] skips cafes the customer
  /// hid (ignored when [tenantId] is set).
  Future<Either<Failure, Paged<DiscoverPost>>> feed({String? cursor, int? limit, String? tenantId, List<String> exclude = const []}) =>
      _run(() async {
        final r = await _dio.get('/discover/feed', queryParameters: {
          if (cursor != null) 'cursor': cursor,
          if (limit != null) 'limit': limit,
          if (tenantId != null) 'tenantId': tenantId,
          if (exclude.isNotEmpty && tenantId == null) 'exclude': exclude.join(','),
        });
        return _posts(_map(r));
      });

  Future<Either<Failure, Paged<DiscoverPost>>> saved({String? cursor}) => _run(() async {
        final r = await _dio.get('/discover/saved', queryParameters: {if (cursor != null) 'cursor': cursor});
        return _posts(_map(r));
      });

  /// Returns the server's like count after the change.
  Future<Either<Failure, int>> setLiked(String postId, bool liked) => _run(() async {
        final path = '/discover/posts/$postId/like';
        final r = liked ? await _dio.post(path) : await _dio.delete(path);
        return (_map(r)['likeCount'] as num).toInt();
      });

  Future<Either<Failure, int>> setSaved(String postId, bool saved) => _run(() async {
        final path = '/discover/posts/$postId/save';
        final r = saved ? await _dio.post(path) : await _dio.delete(path);
        return (_map(r)['saveCount'] as num).toInt();
      });

  Future<Either<Failure, int>> recordShare(String postId) => _run(() async {
        final r = await _dio.post('/discover/posts/$postId/share');
        return (_map(r)['shareCount'] as num).toInt();
      });

  Future<Either<Failure, void>> reportPost(String postId, String reason, String? details) => _run(() async {
        await _dio.post('/discover/posts/$postId/report', data: {'reason': reason, if (details != null && details.isNotEmpty) 'details': details});
      });

  Future<Either<Failure, CafeProfile>> cafeProfile(String tenantId) => _run(() async {
        final r = await _dio.get('/discover/cafes/$tenantId');
        return CafeProfile.fromJson(_map(r));
      });

  Future<Either<Failure, Paged<CafeReview>>> reviews(String tenantId, {String? cursor}) => _run(() async {
        final r = await _dio.get('/discover/cafes/$tenantId/reviews', queryParameters: {if (cursor != null) 'cursor': cursor});
        final body = _map(r);
        return Paged(
          ((body['reviews'] as List?) ?? []).map((x) => CafeReview.fromJson(Map<String, dynamic>.from(x as Map))).toList(),
          body['nextCursor'] as String?,
        );
      });

  /// Creates or updates the customer's one review of this cafe.
  Future<Either<Failure, (CafeReview, RatingBreakdown)>> saveReview(String tenantId, {required int rating, String? comment}) => _run(() async {
        final r = await _dio.put('/discover/cafes/$tenantId/reviews', data: {'rating': rating, 'comment': comment ?? ''});
        final body = _map(r);
        return (CafeReview.fromJson(Map<String, dynamic>.from(body['review'] as Map)), RatingBreakdown.fromJson(body['rating']));
      });

  Future<Either<Failure, RatingBreakdown>> deleteReview(String tenantId) => _run(() async {
        final r = await _dio.delete('/discover/cafes/$tenantId/reviews');
        return RatingBreakdown.fromJson(_map(r)['rating']);
      });

  Future<Either<Failure, void>> reportReview(String reviewId, String reason, String? details) => _run(() async {
        await _dio.post('/discover/reviews/$reviewId/report', data: {'reason': reason, if (details != null && details.isNotEmpty) 'details': details});
      });
}
