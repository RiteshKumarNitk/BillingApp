/// How a table is shown to the customer. Cafes name their tables themselves ("Table 5", "Patio 2",
/// or just "5"), so only a bare name gets the "Table" prefix: never "Table Table 5".
String tableDisplayName(String label) {
  final trimmed = label.trim();
  if (trimmed.isEmpty) return 'Table';
  return RegExp(r'^\d+[A-Za-z]?$').hasMatch(trimmed) ? 'Table $trimmed' : trimmed;
}
