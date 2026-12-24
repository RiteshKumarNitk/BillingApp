import '../data/discover_models.dart';
import 'cubit/reels_cubit.dart';

/// Discover's own screens. The Discover tab itself is `/discover` in the bottom bar.
class DiscoverRoutes {
  DiscoverRoutes._();

  static const tab = '/discover';
  static const saved = '/discover/saved';
  static const viewer = '/discover/viewer';
  static const owner = '/discover/owner';
  static const ownerPost = '/discover/owner/post';
  static String reviews(String tenantId) => '/discover/cafes/$tenantId/reviews';
}

/// What the full-screen reels viewer shows: a cafe's posts (starting at one of them), or a list
/// already loaded elsewhere (the Saved grid), starting at [startIndex].
class ReelsViewerArgs {
  final ReelsSource source;
  final String title;
  final List<DiscoverPost>? posts;
  final String? nextCursor;
  final int startIndex;
  final String? startPostId;

  const ReelsViewerArgs({required this.source, required this.title, this.posts, this.nextCursor, this.startIndex = 0, this.startPostId});

  factory ReelsViewerArgs.cafe(String tenantId, {String? startPostId}) =>
      ReelsViewerArgs(source: ReelsSource.cafe(tenantId), title: 'Posts', startPostId: startPostId);
}
