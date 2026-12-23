import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failure.dart';
import '../entities/customer.dart';

abstract class AuthRepository {
  Future<Either<Failure, Customer>> login({required String email, required String password});

  Future<Either<Failure, Customer>> register({
    required String name,
    required String email,
    required String password,
    String? phone,
  });

  /// Best-effort backend logout (revokes every outstanding token for the account) — the local
  /// token is always cleared regardless of whether the backend call succeeds, so the app never
  /// gets stuck "logged in" just because the request failed offline.
  Future<void> logout();

  Future<Either<Failure, Unit>> forgotPassword(String email);

  /// Permanently deletes the account after the server checks [password], then clears the local
  /// session. On failure the account and the local session are left untouched.
  Future<Either<Failure, Unit>> deleteAccount(String password);

  Future<Either<Failure, Unit>> resetPassword({required String email, required String code, required String newPassword});

  /// Updates name/phone, and optionally the account password (requires currentPassword when
  /// newPassword is provided — enforced server-side). Returns the updated Customer on success.
  Future<Either<Failure, Customer>> updateProfile({
    required String name,
    String? phone,
    String? currentPassword,
    String? newPassword,
  });

  /// Sliding-session refresh: reissues a new token from the current one, stores it, and returns
  /// the signed-in customer (a restored session has only the token, not the customer's details).
  /// Called at start-up — failures are expected whenever there's no session yet and are not
  /// surfaced as user-facing errors.
  Future<Either<Failure, Customer>> refreshSession();

  /// True if a token is stored locally. Does not itself confirm the token is still valid with the
  /// server — callers that need that should hit a lightweight authenticated endpoint and handle a
  /// 401 (DioClient already clears the stored token automatically when that happens).
  Future<bool> hasStoredSession();
}
