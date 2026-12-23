import 'package:cafeos_app/shared/widgets/price_tag.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('formats rupees with Indian digit grouping', () {
    expect(formatRupees(0), '₹0');
    expect(formatRupees(999), '₹999');
    expect(formatRupees(1234), '₹1,234');
    expect(formatRupees(10777), '₹10,777');
    expect(formatRupees(123456), '₹1,23,456');
    expect(formatRupees(1234567), '₹12,34,567');
    expect(formatRupees(12345678), '₹1,23,45,678');
  });

  test('rounds and keeps the sign', () {
    expect(formatRupees(10776.6), '₹10,777');
    expect(formatRupees(-1500), '-₹1,500');
  });
}
