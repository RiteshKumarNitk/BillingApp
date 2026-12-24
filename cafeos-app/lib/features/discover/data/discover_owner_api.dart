import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:fpdart/fpdart.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/error/failure.dart';
import '../../../core/network/dio_failure_mapper.dart';
import '../../../core/utils/app_constants.dart';
import 'discover_models.dart';

/// The cafe owner's sign-in for managing Discover posts. Kept apart from the customer token on
/// purpose: the shared DioClient clears the customer token on any 401, and an owner signing in
/// here must not sign the same phone's customer out (or the other way round).
class DiscoverOwnerTokenStore {
  static const _key = 'cafeos_discover_owner_token';
  final FlutterSecureStorage _storage;
  DiscoverOwnerTokenStore({FlutterSecureStorage? storage}) : _storage = storage ?? const FlutterSecureStorage();

  Future<String?> read() => _storage.read(key: _key);
  Future<void> save(String token) => _storage.write(key: _key, value: token);
  Future<void> clear() => _storage.delete(key: _key);
}

class OwnerSignIn {
  final String name;
  final String cafeName;
  const OwnerSignIn({required this.name, required this.cafeName});
}

/// A picked photo or video, uploaded and ready to attach to a post.
class UploadedMedia {
  final String type; // image | video
  final String publicId;
  const UploadedMedia(this.type, this.publicId);
  Map<String, dynamic> toJson() => {'type': type, 'publicId': publicId};
}

/// Owner-side Discover calls, with their own Dio and the owner's staff token.
class DiscoverOwnerApi {
  final DiscoverOwnerTokenStore _tokens;
  final Dio _dio;
  // Uploads go straight to the storage provider's URL from the upload ticket: no base URL and no
  // CafeOS token on those requests.
  final Dio _uploadDio;

  DiscoverOwnerApi(this._tokens, {Dio? dio, Dio? uploadDio})
      : _dio = dio ??
            Dio(BaseOptions(
              baseUrl: AppConstants.apiBaseUrl,
              connectTimeout: AppConstants.networkTimeout,
              receiveTimeout: AppConstants.networkTimeout,
              headers: {'Content-Type': 'application/json'},
            )),
        _uploadDio = uploadDio ?? Dio(BaseOptions(connectTimeout: AppConstants.networkTimeout)) {
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _tokens.read();
        if (token != null && !options.path.startsWith('/auth/')) options.headers['Authorization'] = 'Bearer $token';
        handler.next(options);
      },
      onError: (error, handler) async {
        // A 401 means the owner token expired or was revoked (password reset, "log out of all
        // devices"): drop it so the module asks the owner to sign in again.
        if (error.response?.statusCode == 401 && !error.requestOptions.path.startsWith('/auth/')) await _tokens.clear();
        handler.next(error);
      },
    ));
  }

  Future<Either<Failure, T>> _run<T>(Future<T> Function() body) async {
    try {
      return Right(await body());
    } on DioException catch (e) {
      return Left(mapDioExceptionToFailure(e));
    } on Failure catch (f) {
      return Left(f);
    } catch (_) {
      return const Left(ServerFailure('Something went wrong. Please try again.'));
    }
  }

  Map<String, dynamic> _map(Response<dynamic> r) => Map<String, dynamic>.from(r.data as Map);

  Future<bool> hasSession() async => (await _tokens.read()) != null;
  Future<void> signOut() => _tokens.clear();

  /// Signs in with the cafe's staff login. Only the cafe owner (an Admin) can manage Discover, the
  /// same rule as Website Studio on the website.
  Future<Either<Failure, OwnerSignIn>> signIn(String email, String password) => _run(() async {
        final r = await _dio.post('/auth/login', data: {'email': email.trim(), 'password': password});
        final body = _map(r);
        final user = Map<String, dynamic>.from(body['user'] as Map);
        final role = user['role'] as String?;
        if (role != 'ADMIN' && role != 'SUPERADMIN') {
          throw const ValidationFailure('Only the cafe owner can manage Discover posts. Sign in with the owner account.');
        }
        await _tokens.save(body['token'] as String);
        final tenant = body['tenant'] is Map ? Map<String, dynamic>.from(body['tenant'] as Map) : const <String, dynamic>{};
        return OwnerSignIn(name: (user['name'] ?? '') as String, cafeName: (tenant['name'] ?? '') as String);
      });

  Future<Either<Failure, OwnerOverview>> overview({String? cursor}) => _run(() async {
        final r = await _dio.get('/discover/owner/posts', queryParameters: {if (cursor != null) 'cursor': cursor});
        return OwnerOverview.fromJson(_map(r));
      });

  Future<Either<Failure, List<MusicTrack>>> music() => _run(() async {
        final r = await _dio.get('/discover/music');
        return ((_map(r)['tracks'] as List?) ?? []).map((t) => MusicTrack.fromJson(Map<String, dynamic>.from(t as Map))).toList();
      });

  Future<Either<Failure, List<OwnerProduct>>> products({String? search}) => _run(() async {
        final r = await _dio.get('/discover/owner/products', queryParameters: {if (search != null && search.isNotEmpty) 'search': search});
        return ((_map(r)['products'] as List?) ?? []).map((p) => OwnerProduct.fromJson(Map<String, dynamic>.from(p as Map))).toList();
      });

  /// Asks CafeOS for a one-hour upload ticket, then sends the file straight to storage.
  /// [onProgress] gets 0..1.
  Future<Either<Failure, UploadedMedia>> upload(XFile file, {required bool isVideo, void Function(double)? onProgress}) => _run(() async {
        final type = isVideo ? 'video' : 'image';
        final ticketRes = await _dio.post('/discover/owner/upload', data: {'type': type});
        final ticket = UploadTicket.fromJson(_map(ticketRes));
        final size = await file.length();
        if (ticket.maxBytes > 0 && size > ticket.maxBytes) {
          final mb = (ticket.maxBytes / (1024 * 1024)).round();
          throw ValidationFailure('${isVideo ? 'Videos' : 'Photos'} can be up to $mb MB.');
        }
        final part = kIsWeb
            ? MultipartFile.fromBytes(await file.readAsBytes(), filename: file.name)
            : await MultipartFile.fromFile(file.path, filename: file.name);
        final form = FormData.fromMap({...ticket.fields, 'file': part});
        final res = await _uploadDio.post(
          ticket.uploadUrl,
          data: form,
          onSendProgress: (sent, total) {
            if (onProgress != null && total > 0) onProgress(sent / total);
          },
          options: Options(sendTimeout: const Duration(minutes: 10), receiveTimeout: const Duration(minutes: 2)),
        );
        final publicId = (res.data is Map ? (res.data as Map)['public_id'] : null) as String?;
        if (publicId == null) throw const ServerFailure("The upload didn't finish. Please try again.");
        return UploadedMedia(type, publicId);
      });

  Future<Either<Failure, OwnerPost>> createPost({
    required String caption,
    required List<UploadedMedia> media,
    String? musicTrackId,
    String? productId,
  }) =>
      _run(() async {
        final r = await _dio.post('/discover/owner/posts', data: {
          'caption': caption,
          'media': media.map((m) => m.toJson()).toList(),
          'musicTrackId': musicTrackId,
          'productId': productId,
        });
        return OwnerPost.fromJson(Map<String, dynamic>.from(_map(r)['post'] as Map));
      });

  /// Changes only the fields given. Pass [clearMusic] / [clearProduct] to remove them.
  Future<Either<Failure, OwnerPost>> updatePost(
    String id, {
    String? caption,
    String? musicTrackId,
    bool clearMusic = false,
    String? productId,
    bool clearProduct = false,
    bool? hidden,
  }) =>
      _run(() async {
        final r = await _dio.patch('/discover/owner/posts/$id', data: {
          if (caption != null) 'caption': caption,
          if (musicTrackId != null || clearMusic) 'musicTrackId': clearMusic ? null : musicTrackId,
          if (productId != null || clearProduct) 'productId': clearProduct ? null : productId,
          if (hidden != null) 'hidden': hidden,
        });
        return OwnerPost.fromJson(Map<String, dynamic>.from(_map(r)['post'] as Map));
      });

  Future<Either<Failure, void>> deletePost(String id) => _run(() async {
        await _dio.delete('/discover/owner/posts/$id');
      });

  Future<Either<Failure, (RatingBreakdown, Paged<CafeReview>)>> reviews({String? cursor}) => _run(() async {
        final r = await _dio.get('/discover/owner/reviews', queryParameters: {if (cursor != null) 'cursor': cursor});
        final body = _map(r);
        return (
          RatingBreakdown.fromJson(body['rating']),
          Paged(
            ((body['reviews'] as List?) ?? []).map((x) => CafeReview.fromJson(Map<String, dynamic>.from(x as Map))).toList(),
            body['nextCursor'] as String?,
          ),
        );
      });

  Future<Either<Failure, void>> reportReview(String reviewId, String reason, String? details) => _run(() async {
        await _dio.post('/discover/owner/reviews/$reviewId/report', data: {'reason': reason, if (details != null && details.isNotEmpty) 'details': details});
      });
}
