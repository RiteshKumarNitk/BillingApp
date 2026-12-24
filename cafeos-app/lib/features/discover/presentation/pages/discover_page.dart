import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/service_locator.dart';
import '../../../cart/presentation/cubit/cart_cubit.dart';
import '../../../cart/presentation/cubit/cart_state.dart';
import '../../data/discover_api.dart';
import '../../data/discover_prefs.dart';
import '../cubit/reels_cubit.dart';
import '../discover_routes.dart';
import '../widgets/reels_view.dart';

/// The Discover tab: cafes' photo and video reels, full screen.
class DiscoverPage extends StatefulWidget {
  const DiscoverPage({super.key});

  @override
  State<DiscoverPage> createState() => _DiscoverPageState();
}

class _DiscoverPageState extends State<DiscoverPage> {
  final _prefs = sl<DiscoverPrefs>();
  late final ReelsCubit _reels = ReelsCubit(api: sl<DiscoverApi>(), prefs: _prefs, source: ReelsSource.feed)..load();
  late bool _soundOn = _prefs.soundOn;

  @override
  void dispose() {
    _reels.close();
    super.dispose();
  }

  void _toggleSound() {
    setState(() => _soundOn = !_soundOn);
    _prefs.setSoundOn(_soundOn);
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider.value(value: _reels),
        BlocProvider.value(value: sl<CartCubit>()),
      ],
      // White status-bar icons over the dark reels.
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: Colors.black,
          body: Stack(
            children: [
              Positioned.fill(
                child: ReelsView(
                  soundOn: _soundOn,
                  empty: _EmptyFeed(
                    hiddenCount: _prefs.hiddenCafeIds.length,
                    onShowHidden: () async {
                      await _prefs.showAllCafes();
                      _reels.load();
                    },
                  ),
                ),
              ),
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: SafeArea(
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 4, 0),
                    child: Row(
                      children: [
                        const Expanded(
                          child: Text(
                            'Discover',
                            style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800, shadows: [Shadow(blurRadius: 8, color: Color(0x80000000))]),
                          ),
                        ),
                        _TopButton(
                          icon: _soundOn ? Icons.volume_up_rounded : Icons.volume_off_rounded,
                          tooltip: _soundOn ? 'Mute' : 'Turn sound on',
                          onPressed: _toggleSound,
                        ),
                        _TopButton(icon: Icons.bookmarks_rounded, tooltip: 'Saved posts', onPressed: () => context.push(DiscoverRoutes.saved)),
                        _TopButton(icon: Icons.storefront_rounded, tooltip: 'For cafe owners: manage your posts', onPressed: () => context.push(DiscoverRoutes.owner)),
                        BlocBuilder<CartCubit, CartState>(
                          builder: (context, cart) => cart.itemCount == 0
                              ? const SizedBox.shrink()
                              : _TopButton(
                                  icon: Icons.shopping_bag_rounded,
                                  tooltip: 'Cart, ${cart.itemCount} items',
                                  badge: '${cart.itemCount}',
                                  onPressed: () => context.push('/cart'),
                                ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TopButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;
  final String? badge;
  const _TopButton({required this.icon, required this.tooltip, required this.onPressed, this.badge});

  @override
  Widget build(BuildContext context) {
    final button = IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      icon: Icon(icon, color: Colors.white, shadows: const [Shadow(blurRadius: 8, color: Color(0x80000000))]),
    );
    if (badge == null) return button;
    return Badge(label: Text(badge!), offset: const Offset(-4, 4), child: button);
  }
}

class _EmptyFeed extends StatelessWidget {
  final int hiddenCount;
  final VoidCallback onShowHidden;
  const _EmptyFeed({required this.hiddenCount, required this.onShowHidden});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.auto_awesome_rounded, color: Colors.white70, size: 56),
            const SizedBox(height: 16),
            const Text('No posts yet', style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            const Text(
              'Cafes share their latest dishes, drinks and moments here. Check back soon.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.white70),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(onPressed: () => context.go('/cafes'), icon: const Icon(Icons.local_cafe_rounded), label: const Text('Browse cafes')),
            if (hiddenCount > 0) ...[
              const SizedBox(height: 8),
              TextButton(
                onPressed: onShowHidden,
                child: Text('Show posts from $hiddenCount hidden ${hiddenCount == 1 ? 'cafe' : 'cafes'}', style: const TextStyle(color: Colors.white)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
