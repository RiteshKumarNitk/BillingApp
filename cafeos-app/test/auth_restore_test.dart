import 'package:cafeos_app/core/error/failure.dart';
import 'package:cafeos_app/features/authentication/domain/entities/customer.dart';
import 'package:cafeos_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:cafeos_app/features/authentication/domain/usecases/login_usecase.dart';
import 'package:cafeos_app/features/authentication/domain/usecases/register_usecase.dart';
import 'package:cafeos_app/features/authentication/domain/usecases/update_profile_usecase.dart';
import 'package:cafeos_app/features/authentication/presentation/cubit/auth_cubit.dart';
import 'package:cafeos_app/features/authentication/presentation/cubit/auth_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

// A stored session (a token from an earlier launch) answering refresh with `refreshResult`.
class _FakeAuthRepository implements AuthRepository {
  _FakeAuthRepository(this.refreshResult);
  final Either<Failure, Customer> refreshResult;

  @override
  Future<bool> hasStoredSession() async => true;

  @override
  Future<Either<Failure, Customer>> refreshSession() async => refreshResult;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

AuthCubit _cubit(AuthRepository repo) => AuthCubit(
      authRepository: repo,
      loginUseCase: LoginUseCase(repo),
      registerUseCase: RegisterUseCase(repo),
      updateProfileUseCase: UpdateProfileUseCase(repo),
    );

Future<void> _settle() => Future<void>.delayed(Duration.zero);

void main() {
  const ananya = Customer(id: 'c1', name: 'Ananya Sharma', email: 'ananya@example.com');

  test('a restored session loads the signed-in customer', () async {
    final cubit = _cubit(_FakeAuthRepository(right(ananya)));
    await cubit.checkAuthStatus();
    await _settle();
    expect(cubit.state.status, AuthStatus.authenticated);
    expect(cubit.state.customer, ananya);
    await cubit.close();
  });

  test('an expired stored session signs the customer out', () async {
    final cubit = _cubit(_FakeAuthRepository(left(const UnauthorizedFailure())));
    await cubit.checkAuthStatus();
    await _settle();
    expect(cubit.state.status, AuthStatus.unauthenticated);
    expect(cubit.state.customer, isNull);
    await cubit.close();
  });

  test('being offline keeps the session and waits to retry', () async {
    final cubit = _cubit(_FakeAuthRepository(left(const NetworkFailure())));
    await cubit.checkAuthStatus();
    await _settle();
    expect(cubit.state.status, AuthStatus.authenticated);
    expect(cubit.state.customer, isNull);
    await cubit.close();
  });
}
