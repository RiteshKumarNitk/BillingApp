import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../shared/widgets/app_state_views.dart';
import '../../../../shared/widgets/primary_button.dart';
import '../../../authentication/presentation/cubit/auth_cubit.dart';
import '../../data/discover_api.dart';
import '../../data/discover_prefs.dart';
import '../cubit/reels_cubit.dart';
import '../discover_routes.dart';
import '../widgets/discover_common.dart';

/// The posts the customer saved, as a grid. Tapping one opens them as reels.
class SavedPostsPage extends StatefulWidget {
  const SavedPostsPage({super.key});

  @override
  State<SavedPostsPage> createState() => _SavedPostsPageState();
}

class _SavedPostsPageState extends State<SavedPostsPage> {
  late final ReelsCubit _saved = ReelsCubit(api: sl<DiscoverApi>(), prefs: sl<DiscoverPrefs>(), source: ReelsSource.saved);
  bool _started = false;

  @override
  void dispose() {
    _saved.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final loggedIn = context.select<AuthCubit, bool>((c) => c.state.isLoggedIn);
    if (loggedIn && !_started) {
      _started = true;
      _saved.load();
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Saved posts')),
      body: !loggedIn
          ? Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const EmptyStateView(
                    icon: Icons.bookmarks_rounded,
                    title: 'Keep the posts you love',
                    message: 'Sign in to save posts from cafes and find them here later.',
                  ),
                  const SizedBox(height: 16),
                  PrimaryButton(label: 'Sign in', onPressed: () => context.push('/login')),
                ],
              ),
            )
          : BlocBuilder<ReelsCubit, ReelsState>(
              bloc: _saved,
              builder: (context, state) {
                if (state.status == ReelsStatus.loading) return const Center(child: CircularProgressIndicator());
                if (state.status == ReelsStatus.error) {
                  return ErrorStateView(message: state.errorMessage ?? "Couldn't load your saved posts.", onRetry: _saved.load);
                }
                if (state.posts.isEmpty) {
                  return const EmptyStateView(
                    icon: Icons.bookmark_border_rounded,
                    title: 'Nothing saved yet',
                    message: 'Tap Save on a post in Discover and it shows up here.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () => _saved.load(refresh: true),
                  child: NotificationListener<ScrollNotification>(
                    onNotification: (n) {
                      if (n.metrics.pixels > n.metrics.maxScrollExtent - 400) _saved.loadMore();
                      return false;
                    },
                    child: GridView.builder(
                      padding: const EdgeInsets.all(4),
                      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 180, mainAxisSpacing: 4, crossAxisSpacing: 4, childAspectRatio: 9 / 14),
                      itemCount: state.posts.length,
                      itemBuilder: (context, i) {
                        final post = state.posts[i];
                        final thumb = post.media.isEmpty ? null : post.media.first.thumbUrl;
                        return Semantics(
                          button: true,
                          label: 'Post from ${post.cafe.name}',
                          child: InkWell(
                            onTap: () async {
                              await context.push(
                                DiscoverRoutes.viewer,
                                extra: ReelsViewerArgs(source: ReelsSource.saved, title: 'Saved', posts: state.posts, nextCursor: state.nextCursor, startIndex: i),
                              );
                              // Something may have been unsaved in the viewer.
                              _saved.load(refresh: true);
                            },
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: Stack(fit: StackFit.expand, children: [
                                DiscoverImage(url: thumb),
                                const DecoratedBox(
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Color(0x00000000), Color(0x99000000)]),
                                  ),
                                ),
                                if (post.isVideo) const Positioned(top: 6, right: 6, child: Icon(Icons.play_circle_fill_rounded, color: Colors.white, size: 20)),
                                Positioned(
                                  left: 8,
                                  right: 8,
                                  bottom: 6,
                                  child: Text(post.cafe.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
                                ),
                              ]),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                );
              },
            ),
    );
  }
}
