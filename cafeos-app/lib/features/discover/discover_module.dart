import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';
import '../../core/network/dio_client.dart';
import '../cafes/domain/entities/cafe.dart';
import 'data/discover_api.dart';
import 'data/discover_owner_api.dart';
import 'data/discover_prefs.dart';
import 'data/discover_models.dart';
import 'presentation/cubit/reels_cubit.dart';
import 'presentation/discover_routes.dart';
import 'presentation/pages/cafe_reviews_page.dart';
import 'presentation/pages/discover_page.dart';
import 'presentation/pages/owner_home_page.dart';
import 'presentation/pages/post_editor_page.dart';
import 'presentation/pages/reels_viewer_page.dart';
import 'presentation/pages/saved_posts_page.dart';

/// Everything Discover adds to the app, kept in this one folder: its services (called once from
/// the service locator), its screens (added to the router), and the tab page.
Future<void> registerDiscover(GetIt sl) async {
  final prefs = await DiscoverPrefs.create();
  sl.registerLazySingleton<DiscoverPrefs>(() => prefs);
  sl.registerLazySingleton<DiscoverApi>(() => DiscoverApi(sl<DioClient>().dio));
  sl.registerLazySingleton<DiscoverOwnerTokenStore>(() => DiscoverOwnerTokenStore());
  sl.registerLazySingleton<DiscoverOwnerApi>(() => DiscoverOwnerApi(sl<DiscoverOwnerTokenStore>()));
}

/// The Discover tab's page, for the bottom-bar branch.
GoRoute discoverTabRoute() => GoRoute(path: DiscoverRoutes.tab, builder: (context, state) => const DiscoverPage());

/// Discover's other screens, opened on top of the tabs.
List<GoRoute> discoverRoutes() => [
      GoRoute(path: DiscoverRoutes.saved, builder: (context, state) => const SavedPostsPage()),
      GoRoute(
        path: DiscoverRoutes.viewer,
        builder: (context, state) {
          final args = state.extra;
          return ReelsViewerPage(args: args is ReelsViewerArgs ? args : ReelsViewerArgs(source: ReelsSource.feed, title: 'Discover'));
        },
      ),
      GoRoute(
        path: '/discover/cafes/:id/reviews',
        builder: (context, state) => CafeReviewsPage(tenantId: state.pathParameters['id']!, cafe: state.extra is Cafe ? state.extra as Cafe : null),
      ),
      GoRoute(path: DiscoverRoutes.owner, builder: (context, state) => const OwnerHomePage()),
      GoRoute(
        path: DiscoverRoutes.ownerPost,
        builder: (context, state) => PostEditorPage(existing: state.extra is OwnerPost ? state.extra as OwnerPost : null),
      ),
    ];
