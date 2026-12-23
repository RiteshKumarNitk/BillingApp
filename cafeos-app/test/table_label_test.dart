import 'package:cafeos_app/shared/utils/table_label.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a label the cafe already named is shown as is', () {
    expect(tableDisplayName('Table 5'), 'Table 5');
    expect(tableDisplayName('table 12'), 'table 12');
    expect(tableDisplayName('Patio 2'), 'Patio 2');
    expect(tableDisplayName('Rooftop'), 'Rooftop');
  });

  test('a bare number gets the Table prefix', () {
    expect(tableDisplayName('5'), 'Table 5');
    expect(tableDisplayName(' 12 '), 'Table 12');
    expect(tableDisplayName('7B'), 'Table 7B');
  });
}
