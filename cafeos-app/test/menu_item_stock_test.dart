import 'package:cafeos_app/features/menu/domain/entities/menu_item.dart';
import 'package:flutter_test/flutter_test.dart';

MenuItem item({double stock = 0, String mode = 'INVENTORY_MANAGED', String type = 'SIMPLE', List<MenuVariant> variants = const []}) =>
    MenuItem(id: 'p1', name: 'Espresso', salePrice: 110, mrp: 110, stock: stock, category: 'Coffee', productType: type, inventoryMode: mode, variants: variants);

void main() {
  test('an always-available item is never out of stock, even at stock 0', () {
    expect(item(mode: 'ALWAYS_AVAILABLE').isOutOfStock, isFalse);
  });

  test('stock-tracked items at 0 are out of stock', () {
    expect(item().isOutOfStock, isTrue);
    expect(item(mode: 'AUTO_REFILL').isOutOfStock, isTrue);
    expect(item(stock: 3).isOutOfStock, isFalse);
  });

  test('variant and combo items are not judged by their own stock', () {
    expect(item(type: 'COMBO').isOutOfStock, isFalse);
    expect(item(type: 'VARIANT', variants: const [MenuVariant(id: 'v', name: 'Large', salePrice: 1, stock: 0)]).isOutOfStock, isFalse);
  });
}
