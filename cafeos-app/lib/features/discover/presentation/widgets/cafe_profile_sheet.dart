import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../shared/widgets/app_bottom_sheet.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../../shared/widgets/primary_button.dart';
import '../../../authentication/presentation/cubit/auth_cubit.dart';
import '../../../cafes/domain/entities/cafe.dart';
import '../../data/discover_api.dart';
import '../../data/discover_models.dart';
import '../cubit/cafe_profile_cubit.dart';
import '../discover_routes.dart';
import 'discover_common.dart';

/// The cafe preview a reel opens: rating and reviews, the customer's own review, the cafe's other
/// posts, and the way to its menu and full cafe page.
Future<void> showCafeProfileSheet(BuildContext context, Cafe cafe) {
  return showAppBottomSheet<void>(
    context,
    builder: (_) => BlocProvider(
      create: (_) => CafeProfileCubit(api: sl<DiscoverApi>(), tenantId: cafe.id)..load(),
      child: _CafeProfileBody(cafe: cafe, parent: context),
    ),
  );
}

class _CafeProfileBody extends StatelessWidget {
  final Cafe cafe;
  // The page under the sheet: navigation happens there after the sheet closes.
  final BuildContext parent;
  const _CafeProfileBody({required this.cafe, required this.parent});

  void _go(BuildContext context, void Function(BuildContext) action) {
    Navigator.of(context).pop();
    action(parent);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.8),
      child: BlocBuilder<CafeProfileCubit, CafeProfileState>(
        builder: (context, state) {
          final profile = state.profile;
          final shown = profile?.cafe ?? cafe;
          return ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
            children: [
              _Header(cafe: shown),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: PrimaryButton(
                      label: 'View menu',
                      icon: Icons.restaurant_menu_rounded,
                      onPressed: () => _go(context, (c) => c.push('/cafes/${shown.id}/menu', extra: shown)),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: PrimaryButton(
                      label: 'Cafe page',
                      icon: Icons.storefront_rounded,
                      outlined: true,
                      onPressed: () => _go(context, (c) => c.push('/cafes/${shown.id}', extra: shown)),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton(
                    tooltip: 'Share cafe',
                    onPressed: () => Share.share('${shown.name} on CafeOS\n${profile?.shareUrl ?? ''}'.trim()),
                    icon: const Icon(Icons.ios_share_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              if (state.status == CafeProfileStatus.loading)
                const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
              else if (state.status == CafeProfileStatus.error)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: Column(children: [
                    Text(state.errorMessage ?? "Couldn't load this cafe.", textAlign: TextAlign.center),
                    TextButton(onPressed: () => context.read<CafeProfileCubit>().load(), child: const Text('Try again')),
                  ]),
                )
              else if (profile != null) ...[
                Text('Ratings & reviews', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                RatingBreakdownView(rating: profile.rating),
                const SizedBox(height: 12),
                _MyReview(profile: profile, cafeName: shown.name),
                for (final r in profile.reviews.where((r) => !r.isMine)) ReviewTile(review: r),
                if (profile.rating.count > profile.reviews.length)
                  TextButton(
                    onPressed: () => _go(context, (c) => c.push(DiscoverRoutes.reviews(shown.id), extra: shown)),
                    child: Text('See all ${profile.rating.count} reviews'),
                  ),
                if (profile.posts.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Text('Posts (${profile.postCount})', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 3, mainAxisSpacing: 4, crossAxisSpacing: 4, childAspectRatio: 9 / 14),
                    itemCount: profile.posts.length,
                    itemBuilder: (context, i) {
                      final thumb = profile.posts[i];
                      return Semantics(
                        button: true,
                        label: 'Open ${thumb.isVideo ? 'video' : 'photo'} post',
                        child: InkWell(
                          onTap: () => _go(context, (c) => c.push(DiscoverRoutes.viewer, extra: ReelsViewerArgs.cafe(shown.id, startPostId: thumb.id))),
                          borderRadius: BorderRadius.circular(8),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Stack(fit: StackFit.expand, children: [
                              DiscoverImage(url: thumb.thumbUrl),
                              if (thumb.isVideo) const Positioned(top: 6, right: 6, child: Icon(Icons.play_circle_fill_rounded, color: Colors.white, size: 20)),
                            ]),
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ],
            ],
          );
        },
      ),
    );
  }
}

class _Header extends StatelessWidget {
  final Cafe cafe;
  const _Header({required this.cafe});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final open = cafe.isOpenNow;
    final place = [cafe.cityStateLine, cafe.distanceLabel].where((s) => s.isNotEmpty).join(' · ');
    return Row(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: SizedBox(width: 64, height: 64, child: DiscoverImage(url: cafe.logoUrl ?? cafe.coverImageUrl, placeholderIcon: Icons.storefront_rounded)),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(cafe.name, style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
              if (cafe.tagline != null && cafe.tagline!.isNotEmpty)
                Text(cafe.tagline!, maxLines: 2, overflow: TextOverflow.ellipsis, style: theme.textTheme.bodyMedium),
              const SizedBox(height: 4),
              Wrap(
                spacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (open != null)
                    Text(open ? 'Open now' : 'Closed now',
                        style: theme.textTheme.bodySmall?.copyWith(color: open ? const Color(0xFF2E9E5B) : theme.colorScheme.error, fontWeight: FontWeight.w700)),
                  if (place.isNotEmpty) Text(place, style: theme.textTheme.bodySmall),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MyReview extends StatelessWidget {
  final CafeProfile profile;
  final String cafeName;
  const _MyReview({required this.profile, required this.cafeName});

  @override
  Widget build(BuildContext context) {
    final mine = profile.myReview;
    final loggedIn = context.select<AuthCubit, bool>((c) => c.state.isLoggedIn);
    Future<void> compose() async {
      if (!loggedIn) {
        await showSignInPrompt(context, reason: 'Sign in to rate $cafeName and share how it was.');
        return;
      }
      await showReviewComposer(context, cubit: context.read<CafeProfileCubit>(), cafeName: cafeName, existing: mine);
    }

    if (mine == null) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: OutlinedButton.icon(onPressed: compose, icon: const Icon(Icons.rate_review_rounded), label: const Text('Write a review')),
      );
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 4),
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ReviewTile(
            review: mine,
            trailing: IconButton(tooltip: 'Edit your review', onPressed: compose, icon: const Icon(Icons.edit_rounded, size: 20)),
          ),
          if (mine.isHidden)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text('Your review is hidden after reports from other people. Only you can see it. To have it checked, contact CafeOS support.', style: Theme.of(context).textTheme.bodySmall),
            ),
        ],
      ),
    );
  }
}

/// Stars and an optional comment. Saving updates the profile sheet in place.
Future<void> showReviewComposer(BuildContext context, {required CafeProfileCubit cubit, required String cafeName, CafeReview? existing}) {
  return showAppBottomSheet<void>(
    context,
    title: existing == null ? 'Rate $cafeName' : 'Your review',
    builder: (_) => BlocProvider.value(value: cubit, child: _ReviewComposer(existing: existing)),
  );
}

class _ReviewComposer extends StatefulWidget {
  final CafeReview? existing;
  const _ReviewComposer({this.existing});

  @override
  State<_ReviewComposer> createState() => _ReviewComposerState();
}

class _ReviewComposerState extends State<_ReviewComposer> {
  late int _rating = widget.existing?.rating ?? 0;
  late final _comment = TextEditingController(text: widget.existing?.comment ?? '');
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_rating == 0) {
      setState(() => _error = 'Choose 1 to 5 stars.');
      return;
    }
    final error = await context.read<CafeProfileCubit>().saveReview(_rating, _comment.text.trim());
    if (!mounted) return;
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    final hidden = context.read<CafeProfileCubit>().state.profile?.myReview?.isHidden ?? false;
    Navigator.of(context).pop();
    AppToast.success(context, hidden ? 'Saved. Your review stays hidden after reports.' : 'Thanks! Your review is posted.');
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Delete your review?'),
        content: const Text('Your stars and comment are removed from this cafe.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.of(d).pop(true), child: const Text('Delete')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final error = await context.read<CafeProfileCubit>().deleteReview();
    if (!mounted) return;
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    Navigator.of(context).pop();
    AppToast.success(context, 'Your review was deleted.');
  }

  @override
  Widget build(BuildContext context) {
    final saving = context.select<CafeProfileCubit, bool>((c) => c.state.savingReview);
    const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 1; i <= 5; i++)
                  IconButton(
                    tooltip: '$i star${i == 1 ? '' : 's'}',
                    iconSize: 40,
                    onPressed: saving ? null : () => setState(() {
                      _rating = i;
                      _error = null;
                    }),
                    icon: Icon(i <= _rating ? Icons.star_rounded : Icons.star_outline_rounded, color: const Color(0xFFF5A623)),
                  ),
              ],
            ),
            SizedBox(height: 20, child: Text(labels[_rating], style: Theme.of(context).textTheme.titleSmall)),
            const SizedBox(height: 8),
            TextField(
              controller: _comment,
              enabled: !saving,
              maxLength: 1000,
              minLines: 2,
              maxLines: 5,
              decoration: const InputDecoration(labelText: 'What did you like? (optional)', alignLabelWithHint: true),
            ),
            if (_error != null) ...[
              Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              const SizedBox(height: 8),
            ],
            PrimaryButton(label: widget.existing == null ? 'Post review' : 'Save changes', isLoading: saving, onPressed: saving ? null : _save),
            if (widget.existing != null) ...[
              const SizedBox(height: 8),
              TextButton(onPressed: saving ? null : _delete, child: const Text('Delete my review')),
            ],
          ],
        ),
      ),
    );
  }
}
