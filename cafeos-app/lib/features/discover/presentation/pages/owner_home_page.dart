import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../shared/widgets/app_state_views.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../../shared/widgets/primary_button.dart';
import '../../data/discover_models.dart';
import '../../data/discover_owner_api.dart';
import '../cubit/owner_cubit.dart';
import '../discover_routes.dart';
import '../widgets/discover_common.dart';

/// For cafe owners: sign in, then manage the cafe's Discover posts and see its reviews.
class OwnerHomePage extends StatelessWidget {
  const OwnerHomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => OwnerCubit(api: sl<DiscoverOwnerApi>())..start(),
      child: const _OwnerHome(),
    );
  }
}

class _OwnerHome extends StatelessWidget {
  const _OwnerHome();

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<OwnerCubit, OwnerState>(
      listenWhen: (a, b) => b.errorMessage != null && a.errorMessage != b.errorMessage && b.status == OwnerStatus.ready,
      listener: (context, state) => AppToast.error(context, state.errorMessage!),
      builder: (context, state) {
        switch (state.status) {
          case OwnerStatus.checking:
          case OwnerStatus.loading:
            return Scaffold(appBar: AppBar(title: const Text('Your Discover posts')), body: const Center(child: CircularProgressIndicator()));
          case OwnerStatus.signedOut:
            return const _OwnerSignIn();
          case OwnerStatus.error:
            return Scaffold(
              appBar: AppBar(title: const Text('Your Discover posts')),
              body: ErrorStateView(message: state.errorMessage ?? "Couldn't load your posts.", onRetry: () => context.read<OwnerCubit>().refresh()),
            );
          case OwnerStatus.ready:
            return const _OwnerDashboard();
        }
      },
    );
  }
}

class _OwnerSignIn extends StatefulWidget {
  const _OwnerSignIn();

  @override
  State<_OwnerSignIn> createState() => _OwnerSignInState();
}

class _OwnerSignInState extends State<_OwnerSignIn> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _showPassword = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    context.read<OwnerCubit>().signIn(_email.text, _password.text);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final state = context.watch<OwnerCubit>().state;
    return Scaffold(
      appBar: AppBar(title: const Text('For cafe owners')),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Icon(Icons.storefront_rounded, size: 56, color: theme.colorScheme.primary),
                    const SizedBox(height: 16),
                    Text('Share your cafe on Discover', textAlign: TextAlign.center, style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    Text(
                      'Post photos and short videos of your dishes and space. Customers can like them, save them and order straight from your menu.',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Sign in with your CafeOS owner account, the one you use for the dashboard.',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodySmall,
                    ),
                    const SizedBox(height: 24),
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.email],
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline_rounded, size: 20)),
                      validator: (v) => (v == null || !v.contains('@')) ? 'Enter your email.' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _password,
                      obscureText: !_showPassword,
                      autofillHints: const [AutofillHints.password],
                      onFieldSubmitted: (_) => _submit(),
                      decoration: InputDecoration(
                        labelText: 'Password',
                        prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
                        suffixIcon: IconButton(
                          tooltip: _showPassword ? 'Hide password' : 'Show password',
                          onPressed: () => setState(() => _showPassword = !_showPassword),
                          icon: Icon(_showPassword ? Icons.visibility_off_rounded : Icons.visibility_rounded),
                        ),
                      ),
                      validator: (v) => (v == null || v.isEmpty) ? 'Enter your password.' : null,
                    ),
                    if (state.errorMessage != null) ...[
                      const SizedBox(height: 12),
                      Text(state.errorMessage!, style: TextStyle(color: theme.colorScheme.error)),
                    ],
                    const SizedBox(height: 20),
                    PrimaryButton(label: 'Sign in', isLoading: state.signingIn, onPressed: state.signingIn ? null : _submit),
                    const SizedBox(height: 12),
                    Text(
                      "This doesn't change your customer account on this phone.",
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _OwnerDashboard extends StatelessWidget {
  const _OwnerDashboard();

  Future<void> _newPost(BuildContext context, OwnerState state) async {
    final o = state.overview!;
    if (o.postsToday >= o.postsPerDayLimit) {
      AppToast.error(context, 'You can share up to ${o.postsPerDayLimit} posts a day. Try again tomorrow.');
      return;
    }
    final cubit = context.read<OwnerCubit>();
    final created = await context.push<OwnerPost>(DiscoverRoutes.ownerPost);
    if (created != null) {
      cubit.upsertPost(created);
      cubit.refresh();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<OwnerCubit>().state;
    final o = state.overview!;
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: Text(o.cafe.name),
          actions: [
            PopupMenuButton<String>(
              tooltip: 'More',
              onSelected: (v) async {
                if (v == 'signout') {
                  await context.read<OwnerCubit>().signOut();
                }
              },
              itemBuilder: (_) => const [PopupMenuItem(value: 'signout', child: Text('Sign out of owner account'))],
            ),
          ],
          bottom: const TabBar(tabs: [Tab(text: 'Posts'), Tab(text: 'Reviews')]),
        ),
        floatingActionButton: FloatingActionButton.extended(
          onPressed: () => _newPost(context, state),
          icon: const Icon(Icons.add_a_photo_rounded),
          label: const Text('New post'),
        ),
        body: TabBarView(children: [_PostsTab(state: state), const _ReviewsTab()]),
      ),
    );
  }
}

class _PostsTab extends StatelessWidget {
  final OwnerState state;
  const _PostsTab({required this.state});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final o = state.overview!;
    final rating = ratingLabel(o.rating.average);
    final likes = state.posts.fold<int>(0, (s, p) => s + p.likeCount);
    return RefreshIndicator(
      onRefresh: () => context.read<OwnerCubit>().refresh(),
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) context.read<OwnerCubit>().loadMorePosts();
          return false;
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
          children: [
            if (!o.cafe.listed)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: const Color(0xFFFFF4E0), borderRadius: BorderRadius.circular(14), border: Border.all(color: const Color(0xFFF2C46D))),
                child: const Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.info_outline_rounded, color: Color(0xFF9A6400)),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        "Customers can't see your posts yet. Your cafe shows on Discover once it is active and its website is published (Website Studio on the dashboard). You can still prepare posts now.",
                        style: TextStyle(color: Color(0xFF5C3C00)),
                      ),
                    ),
                  ],
                ),
              ),
            Row(
              children: [
                _Stat(label: 'Rating', value: rating == null ? '–' : '★ $rating', sub: '${o.rating.count} reviews'),
                const SizedBox(width: 10),
                _Stat(label: 'Likes', value: compactCount(likes), sub: 'in total'),
                const SizedBox(width: 10),
                _Stat(label: 'Posted today', value: '${o.postsToday}', sub: 'of ${o.postsPerDayLimit} a day'),
              ],
            ),
            const SizedBox(height: 16),
            if (state.posts.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 32),
                child: Column(children: [
                  Icon(Icons.photo_library_outlined, size: 56, color: theme.colorScheme.primary),
                  const SizedBox(height: 12),
                  Text('No posts yet', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  Text('Share a photo of your best seller or a short video of your space.', textAlign: TextAlign.center, style: theme.textTheme.bodyMedium),
                ]),
              )
            else
              for (final post in state.posts) _OwnerPostTile(post: post),
            if (state.loadingMore) const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator())),
          ],
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  const _Stat({required this.label, required this.value, required this.sub});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: theme.colorScheme.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: theme.colorScheme.outline.withValues(alpha: 0.4))),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: theme.textTheme.bodySmall),
            const SizedBox(height: 4),
            Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
            Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

class _OwnerPostTile extends StatelessWidget {
  final OwnerPost post;
  const _OwnerPostTile({required this.post});

  Future<void> _act(BuildContext context, String action) async {
    final cubit = context.read<OwnerCubit>();
    String? error;
    switch (action) {
      case 'edit':
        final updated = await context.push<OwnerPost>(DiscoverRoutes.ownerPost, extra: post);
        if (updated != null) cubit.upsertPost(updated);
        return;
      case 'hide':
        error = await cubit.setHidden(post, true);
        if (error == null && context.mounted) AppToast.success(context, 'Hidden. Customers no longer see this post.');
      case 'show':
        error = await cubit.setHidden(post, false);
        if (error == null && context.mounted) AppToast.success(context, 'This post is back on Discover.');
      case 'delete':
        final ok = await showDialog<bool>(
          context: context,
          builder: (d) => AlertDialog(
            title: const Text('Delete this post?'),
            content: const Text('It is removed from Discover with its likes and saves. This cannot be undone.'),
            actions: [
              TextButton(onPressed: () => Navigator.of(d).pop(false), child: const Text('Cancel')),
              TextButton(onPressed: () => Navigator.of(d).pop(true), child: Text('Delete', style: TextStyle(color: Theme.of(d).colorScheme.error))),
            ],
          ),
        );
        if (ok != true) return;
        error = await cubit.delete(post);
        if (error == null && context.mounted) AppToast.success(context, 'Post deleted.');
    }
    if (error != null && context.mounted) AppToast.error(context, error);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final (statusLabel, statusColor) = post.isLive
        ? ('Live', const Color(0xFF2E9E5B))
        : post.removedBySupport
            ? ('Removed by CafeOS', theme.colorScheme.error)
        : post.hiddenByReports
            ? ('Hidden after reports', theme.colorScheme.error)
            : ('Hidden', const Color(0xFF8A8F98));
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: SizedBox(
                width: 72,
                height: 104,
                child: Stack(fit: StackFit.expand, children: [
                  DiscoverImage(url: post.thumbUrl),
                  if (post.isVideo) const Positioned(top: 4, right: 4, child: Icon(Icons.play_circle_fill_rounded, color: Colors.white, size: 18)),
                  if (!post.isVideo && post.media.length > 1)
                    Positioned(
                      top: 4,
                      right: 4,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                        decoration: BoxDecoration(color: const Color(0x99000000), borderRadius: BorderRadius.circular(6)),
                        child: Text('${post.media.length}', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                      ),
                    ),
                ]),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(color: statusColor.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(8)),
                        child: Text(statusLabel, style: TextStyle(color: statusColor, fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                      const SizedBox(width: 8),
                      Text(timeAgo(post.createdAt), style: theme.textTheme.bodySmall),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    post.caption.isEmpty ? 'No caption' : post.caption,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: post.caption.isEmpty ? theme.textTheme.bodyMedium?.copyWith(fontStyle: FontStyle.italic) : theme.textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '♥ ${compactCount(post.likeCount)}   Saved ${compactCount(post.saveCount)}   Shared ${compactCount(post.shareCount)}',
                    style: theme.textTheme.bodySmall,
                  ),
                  if (post.music != null || post.product != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      [if (post.music != null) '♪ ${post.music!.title}', if (post.product != null) 'Item: ${post.product!.name}'].join('   '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                  if (post.hiddenByReports)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(
                        post.removedBySupport
                            ? 'CafeOS removed this post after checking reports. It can\'t be shown again, but you can delete it.'
                            : 'Customers reported this post. CafeOS support will check it.',
                        style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error),
                      ),
                    ),
                ],
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Post options',
              onSelected: (v) => _act(context, v),
              itemBuilder: (_) => [
                const PopupMenuItem(value: 'edit', child: Text('Edit caption, music or item')),
                if (post.isLive) const PopupMenuItem(value: 'hide', child: Text('Hide from Discover')),
                if (!post.isLive && !post.hiddenByReports) const PopupMenuItem(value: 'show', child: Text('Show on Discover')),
                const PopupMenuItem(value: 'delete', child: Text('Delete')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ReviewsTab extends StatefulWidget {
  const _ReviewsTab();

  @override
  State<_ReviewsTab> createState() => _ReviewsTabState();
}

class _ReviewsTabState extends State<_ReviewsTab> {
  @override
  void initState() {
    super.initState();
    final cubit = context.read<OwnerCubit>();
    if (cubit.state.reviews == null) cubit.loadReviews();
  }

  Future<void> _report(CafeReview review) async {
    final picked = await showReportSheet(context, what: 'review');
    if (picked == null || !mounted) return;
    final error = await context.read<OwnerCubit>().reportReview(review, picked.$1, picked.$2);
    if (!mounted) return;
    error == null ? AppToast.success(context, 'Reported. CafeOS will look at it.') : AppToast.error(context, error);
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<OwnerCubit>().state;
    final reviews = state.reviews;
    if (reviews == null) return const Center(child: CircularProgressIndicator());
    return RefreshIndicator(
      onRefresh: () => context.read<OwnerCubit>().loadReviews(),
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) context.read<OwnerCubit>().loadReviews(more: true);
          return false;
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 16, 12, 96),
          children: [
            if (state.reviewRating != null) RatingBreakdownView(rating: state.reviewRating!),
            const SizedBox(height: 8),
            Text(
              'Reviews come from CafeOS customers. "Ordered here" means they completed an order with you. You can report a review that breaks the rules; three reports hide it.',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            if (reviews.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 32),
                child: EmptyStateView(icon: Icons.reviews_outlined, title: 'No reviews yet', message: 'Reviews from customers show up here.'),
              ),
            for (final r in reviews)
              ReviewTile(
                review: r,
                trailing: r.reportedByMe
                    ? const Padding(padding: EdgeInsets.all(12), child: Text('Reported', style: TextStyle(fontSize: 12)))
                    : IconButton(tooltip: 'Report review', onPressed: () => _report(r), icon: const Icon(Icons.flag_outlined, size: 20)),
              ),
          ],
        ),
      ),
    );
  }
}
