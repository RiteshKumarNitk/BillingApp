import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../shared/widgets/app_bottom_sheet.dart';
import '../../../../shared/widgets/primary_button.dart';
import '../../data/discover_models.dart';

/// "12", "1.2K", "3.4M".
String compactCount(int n) {
  if (n < 1000) return '$n';
  if (n < 1000000) {
    final k = n / 1000;
    return '${k >= 100 ? k.round() : k.toStringAsFixed(1).replaceAll('.0', '')}K';
  }
  final m = n / 1000000;
  return '${m >= 100 ? m.round() : m.toStringAsFixed(1).replaceAll('.0', '')}M';
}

/// "just now", "5m", "3h", "2d", "4w", then a date.
String timeAgo(DateTime when, {DateTime? now}) {
  final diff = (now ?? DateTime.now()).difference(when);
  if (diff.inMinutes < 1) return 'just now';
  if (diff.inHours < 1) return '${diff.inMinutes}m';
  if (diff.inDays < 1) return '${diff.inHours}h';
  if (diff.inDays < 7) return '${diff.inDays}d';
  if (diff.inDays < 35) return '${diff.inDays ~/ 7}w';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${when.day} ${months[when.month - 1]} ${when.year}';
}

/// "4.5" with one decimal, or null when there are no ratings yet.
String? ratingLabel(double? average) => average?.toStringAsFixed(1);

class RatingStars extends StatelessWidget {
  final double rating;
  final double size;
  final Color? color;
  const RatingStars({super.key, required this.rating, this.size = 16, this.color});

  @override
  Widget build(BuildContext context) {
    final c = color ?? const Color(0xFFF5A623);
    return Semantics(
      label: '${rating.toStringAsFixed(1)} out of 5 stars',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(5, (i) {
          final fill = (rating - i).clamp(0.0, 1.0);
          final icon = fill >= 0.75 ? Icons.star_rounded : (fill >= 0.25 ? Icons.star_half_rounded : Icons.star_outline_rounded);
          return Icon(icon, size: size, color: c);
        }),
      ),
    );
  }
}

/// Average, count and a 5-to-1 bar chart of how many reviews gave each score.
class RatingBreakdownView extends StatelessWidget {
  final RatingBreakdown rating;
  const RatingBreakdownView({super.key, required this.rating});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.color;
    if (rating.count == 0) {
      return Text('No reviews yet. Be the first to share how it was.', style: theme.textTheme.bodyMedium?.copyWith(color: muted));
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(ratingLabel(rating.average) ?? '–', style: theme.textTheme.displaySmall?.copyWith(fontWeight: FontWeight.w800)),
            RatingStars(rating: rating.average ?? 0, size: 16),
            const SizedBox(height: 4),
            Text('${rating.count} ${rating.count == 1 ? 'review' : 'reviews'}', style: theme.textTheme.bodySmall),
          ],
        ),
        const SizedBox(width: 20),
        Expanded(
          child: Column(
            children: [
              for (var stars = 5; stars >= 1; stars--)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  child: Row(
                    children: [
                      SizedBox(width: 14, child: Text('$stars', style: theme.textTheme.bodySmall)),
                      const SizedBox(width: 6),
                      Expanded(
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: rating.count == 0 ? 0 : (rating.distribution[stars] ?? 0) / rating.count,
                            minHeight: 6,
                            backgroundColor: theme.colorScheme.outline.withValues(alpha: 0.25),
                            color: const Color(0xFFF5A623),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      SizedBox(width: 24, child: Text('${rating.distribution[stars] ?? 0}', style: theme.textTheme.bodySmall, textAlign: TextAlign.end)),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class ReviewTile extends StatelessWidget {
  final CafeReview review;
  final Widget? trailing;
  const ReviewTile({super.key, required this.review, this.trailing});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.color;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            radius: 18,
            backgroundColor: theme.colorScheme.primary.withValues(alpha: 0.12),
            child: Text(
              review.authorName.isEmpty ? '?' : review.authorName.characters.first.toUpperCase(),
              style: TextStyle(color: theme.colorScheme.primary, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 2,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(review.isMine ? 'You' : review.authorName, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                    if (review.orderedHere) _Tag(label: 'Ordered here', color: const Color(0xFF2E9E5B)),
                    if (review.isHidden) _Tag(label: 'Hidden', color: theme.colorScheme.error),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    RatingStars(rating: review.rating.toDouble(), size: 14),
                    const SizedBox(width: 8),
                    Text('${timeAgo(review.createdAt)}${review.edited ? ' · edited' : ''}', style: theme.textTheme.bodySmall?.copyWith(color: muted)),
                  ],
                ),
                if (review.comment != null && review.comment!.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(review.comment!, style: theme.textTheme.bodyMedium),
                ],
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

class _Tag extends StatelessWidget {
  final String label;
  final Color color;
  const _Tag({required this.label, required this.color});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(6)),
        child: Text(label, style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700)),
      );
}

/// Asks a guest to sign in before liking, saving, reviewing or reporting.
Future<void> showSignInPrompt(BuildContext context, {required String reason}) {
  return showAppBottomSheet<void>(
    context,
    builder: (sheetContext) => Padding(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.favorite_rounded, size: 40, color: Theme.of(sheetContext).colorScheme.primary),
          const SizedBox(height: 12),
          Text('Sign in to continue', style: Theme.of(sheetContext).textTheme.titleLarge),
          const SizedBox(height: 6),
          Text(reason, textAlign: TextAlign.center, style: Theme.of(sheetContext).textTheme.bodyMedium),
          const SizedBox(height: 20),
          PrimaryButton(
            label: 'Sign in',
            onPressed: () {
              Navigator.of(sheetContext).pop();
              context.push('/login');
            },
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () {
              Navigator.of(sheetContext).pop();
              context.push('/register');
            },
            child: const Text('Create an account'),
          ),
        ],
      ),
    ),
  );
}

/// Asks why something is being reported. Returns (reason, details) or null if cancelled.
Future<(String, String?)?> showReportSheet(BuildContext context, {required String what}) {
  return showAppBottomSheet<(String, String?)>(
    context,
    title: 'Report $what',
    builder: (sheetContext) => _ReportForm(what: what),
  );
}

class _ReportForm extends StatefulWidget {
  final String what;
  const _ReportForm({required this.what});

  @override
  State<_ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends State<_ReportForm> {
  String? _reason;
  final _details = TextEditingController();

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Why are you reporting this ${widget.what}? The cafe is not told who reported it.', style: theme.textTheme.bodyMedium),
            const SizedBox(height: 8),
            RadioGroup<String>(
              groupValue: _reason,
              onChanged: (v) => setState(() => _reason = v),
              child: Column(
                children: [
                  for (final e in reportReasons.entries)
                    RadioListTile<String>(value: e.key, title: Text(e.value), contentPadding: EdgeInsets.zero, dense: true),
                ],
              ),
            ),
            TextField(
              controller: _details,
              maxLength: 500,
              maxLines: 3,
              minLines: 1,
              decoration: const InputDecoration(labelText: 'More details (optional)'),
            ),
            const SizedBox(height: 8),
            PrimaryButton(
              label: 'Send report',
              onPressed: _reason == null ? null : () => Navigator.of(context).pop((_reason!, _details.text.trim().isEmpty ? null : _details.text.trim())),
            ),
          ],
        ),
      ),
    );
  }
}

/// Fills its box with a network image, with a soft placeholder while loading and on errors.
/// Hidden from screen readers: the pictures have no descriptions, and every place that shows one
/// already has its caption, name or a label (an unlabelled image only made tiles read as "image").
class DiscoverImage extends StatelessWidget {
  final String? url;
  final BoxFit fit;
  final IconData placeholderIcon;
  const DiscoverImage({super.key, required this.url, this.fit = BoxFit.cover, this.placeholderIcon = Icons.local_cafe_rounded});

  @override
  Widget build(BuildContext context) {
    final placeholder = ColoredBox(
      color: const Color(0xFF2A2522),
      child: Center(child: Icon(placeholderIcon, color: Colors.white24, size: 32)),
    );
    if (url == null || url!.isEmpty) return ExcludeSemantics(child: placeholder);
    return ExcludeSemantics(
      child: CachedNetworkImage(
        imageUrl: url!,
        fit: fit,
        fadeInDuration: const Duration(milliseconds: 150),
        placeholder: (_, _) => placeholder,
        errorWidget: (_, _, _) => placeholder,
      ),
    );
  }
}
