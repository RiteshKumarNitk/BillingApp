import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failure.dart';
import '../../domain/repositories/auth_repository.dart';
import '../../domain/usecases/login_usecase.dart';
import '../../domain/usecases/register_usecase.dart';
import '../../domain/usecases/update_profile_usecase.dart';
import 'auth_state.dart';

class AuthCubit extends Cubit<AuthState> {
  final AuthRepository _authRepository;
  final LoginUseCase _loginUseCase;
  final RegisterUseCase _registerUseCase;
  final UpdateProfileUseCase _updateProfileUseCase;

  AuthCubit({
    required AuthRepository authRepository,
    required LoginUseCase loginUseCase,
    required RegisterUseCase registerUseCase,
    required UpdateProfileUseCase updateProfileUseCase,
  })  : _authRepository = authRepository,
        _loginUseCase = loginUseCase,
        _registerUseCase = registerUseCase,
        _updateProfileUseCase = updateProfileUseCase,
        super(const AuthState());

  /// Called once at splash — a stored token means "was logged in last time"; go-router's redirect
  /// then decides where that actually lands based on this status.
  Future<void> checkAuthStatus() async {
    final hasSession = await _authRepository.hasStoredSession();
    emit(state.copyWith(status: hasSession ? AuthStatus.authenticated : AuthStatus.unauthenticated));
    // Opportunistic sliding-session refresh — extends a long-idle session's token before it ever
    // hits a 401, and loads the customer's details, which a stored session doesn't keep (without
    // them Profile said "browsing as a guest" after every restart). Fire-and-forget: a failure
    // here just means DioClient's own 401 handling takes over on the next real request.
    if (hasSession) unawaited(reloadCustomer());
  }

  /// Fetches the signed-in customer's details again (used at start-up and by Profile's retry).
  Future<void> reloadCustomer() async {
    final result = await _authRepository.refreshSession();
    result.match(
      (failure) {
        // The stored session was revoked or has expired (DioClient has already cleared the token).
        if (!isClosed && failure is UnauthorizedFailure && state.status == AuthStatus.authenticated) {
          emit(state.copyWith(status: AuthStatus.unauthenticated));
        }
      },
      (customer) {
        if (!isClosed && state.status == AuthStatus.authenticated) emit(state.copyWith(customer: customer));
      },
    );
  }

  void continueAsGuest() {
    emit(state.copyWith(status: AuthStatus.guest));
  }

  Future<void> login({required String email, required String password}) async {
    emit(state.copyWith(isSubmitting: true, clearError: true));
    final result = await _loginUseCase(LoginParams(email: email, password: password));
    result.match(
      (failure) => emit(state.copyWith(isSubmitting: false, errorMessage: failure.message)),
      (customer) => emit(state.copyWith(isSubmitting: false, status: AuthStatus.authenticated, customer: customer, clearError: true)),
    );
  }

  Future<void> register({required String name, required String email, required String password, String? phone}) async {
    emit(state.copyWith(isSubmitting: true, clearError: true));
    final result = await _registerUseCase(RegisterParams(name: name, email: email, password: password, phone: phone));
    result.match(
      (failure) => emit(state.copyWith(isSubmitting: false, errorMessage: failure.message)),
      (customer) => emit(state.copyWith(isSubmitting: false, status: AuthStatus.authenticated, customer: customer, clearError: true)),
    );
  }

  Future<void> logout() async {
    await _authRepository.logout();
    emit(const AuthState(status: AuthStatus.unauthenticated));
  }

  /// Deletes the account for good. Returns the failure (wrong password, offline...) for the page
  /// to show inline; on success the app is signed out exactly as after [logout].
  Future<Failure?> deleteAccount(String password) async {
    final result = await _authRepository.deleteAccount(password);
    return result.match(
      (failure) => failure,
      (_) {
        emit(const AuthState(status: AuthStatus.unauthenticated));
        return null;
      },
    );
  }

  /// Returns the failure (if any) so the calling page can show it inline — the profile edit form
  /// wants a form-level error, not just cubit state, so this deliberately doesn't rely solely on
  /// AuthState.errorMessage the way login/register do.
  Future<Failure?> updateProfile({required String name, String? phone, String? currentPassword, String? newPassword}) async {
    final result = await _updateProfileUseCase(UpdateProfileParams(
      name: name,
      phone: phone,
      currentPassword: currentPassword,
      newPassword: newPassword,
    ));
    return result.match(
      (failure) => failure,
      (customer) {
        emit(state.copyWith(customer: customer));
        return null;
      },
    );
  }
}
