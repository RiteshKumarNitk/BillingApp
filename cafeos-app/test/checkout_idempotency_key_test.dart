import 'package:cafeos_app/features/checkout/presentation/cubit/checkout_state.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('idempotency key has a timestamp and a random part', () {
    final key = newIdempotencyKey();
    expect(RegExp(r'^\d+-\d+$').hasMatch(key), isTrue);
  });

  test('a new checkout state gets a key without throwing', () {
    expect(CheckoutState().idempotencyKey, isNotEmpty);
  });

  test('keys differ between attempts', () {
    final keys = List.generate(20, (_) => newIdempotencyKey()).toSet();
    expect(keys.length, greaterThan(1));
  });
}
