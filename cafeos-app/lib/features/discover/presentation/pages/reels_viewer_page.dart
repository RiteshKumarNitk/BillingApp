import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/service_locator.dart';
import '../../../cart/presentation/cubit/cart_cubit.dart';
import '../../data/discover_api.dart';
import '../../data/discover_prefs.dart';
import '../cubit/reels_cubit.dart';
import '../discover_routes.dart';
import '../widgets/reels_view.dart';

/// Full-screen reels opened from a cafe's posts or the Saved grid, with a back button.
class ReelsViewerPage extends StatefulWidget {
  final ReelsViewerArgs args;
  const ReelsViewerPage({super.key, required this.args});

  @override
  State<ReelsViewerPage> createState() => _ReelsViewerPageState();
}

class _ReelsViewerPageState extends State<ReelsViewerPage> {
  final _prefs = sl<DiscoverPrefs>();
  late bool _soundOn = _prefs.soundOn;
  late final ReelsCubit _reels = _create();

  ReelsCubit _create() {
    final a = widget.args;
    final preloaded = a.posts;
    final cubit = ReelsCubit(
      api: sl<DiscoverApi>(),
      prefs: _prefs,
      source: a.source,
      initial: preloaded == null
          ? null
          : ReelsState(status: ReelsStatus.ready, posts: preloaded, nextCursor: a.nextCursor, index: a.startIndex.clamp(0, preloaded.isEmpty ? 0 : preloaded.length - 1)),
    );
    if (preloaded == null) {
      a.startPostId == null ? cubit.load() : cubit.loadAndFocus(a.startPostId!);
    }
    return cubit;
  }

  @override
  void dispose() {
    _reels.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [BlocProvider.value(value: _reels), BlocProvider.value(value: sl<CartCubit>())],
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: Colors.black,
          body: Stack(
            children: [
              Positioned.fill(
                child: ReelsView(
                  soundOn: _soundOn,
                  empty: const Center(child: Text('No posts here yet.', style: TextStyle(color: Colors.white70))),
                ),
              ),
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: SafeArea(
                  bottom: false,
                  child: Row(
                    children: [
                      const BackButton(color: Colors.white),
                      Expanded(
                        child: Text(
                          widget.args.title,
                          style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800, shadows: [Shadow(blurRadius: 8, color: Color(0x80000000))]),
                        ),
                      ),
                      IconButton(
                        tooltip: _soundOn ? 'Mute' : 'Turn sound on',
                        onPressed: () {
                          setState(() => _soundOn = !_soundOn);
                          _prefs.setSoundOn(_soundOn);
                        },
                        icon: Icon(_soundOn ? Icons.volume_up_rounded : Icons.volume_off_rounded, color: Colors.white),
                      ),
                    ],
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
