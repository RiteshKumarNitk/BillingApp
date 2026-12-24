import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_bottom_sheet.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../authentication/presentation/cubit/auth_cubit.dart';
import '../../../menu/domain/entities/menu_item.dart';
import '../../../menu/domain/usecases/get_menu_usecase.dart';
import '../../../menu/presentation/widgets/product_detail_sheet.dart';
import '../../data/discover_models.dart';
import '../cubit/reels_cubit.dart';
import 'cafe_profile_sheet.dart';
import 'discover_common.dart';
import 'reel_item.dart';

/// The vertical, full-screen reels list used by the Discover tab and the reels viewer. It needs a
/// [ReelsCubit] and the app's CartCubit above it (Order now adds to the same cart as the menu).
class ReelsView extends StatefulWidget {
  final bool soundOn;
  /// Shown when there are no posts at all.
  final Widget empty;
  const ReelsView({super.key, required this.soundOn, required this.empty});

  @override
  State<ReelsView> createState() => _ReelsViewState();
}

class _ReelsViewState extends State<ReelsView> with WidgetsBindingObserver {
  late final PageController _pages = PageController(initialPage: context.read<ReelsCubit>().state.index);
  final _focus = FocusNode(debugLabel: 'reels');
  bool _appActive = true;
  bool _busy = false;

  ReelsCubit get _cubit => context.read<ReelsCubit>();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _pages.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final active = state == AppLifecycleState.resumed;
    if (active != _appActive) setState(() => _appActive = active);
  }

  bool get _loggedIn => context.read<AuthCubit>().state.isLoggedIn;

  void _show(ReelActionResult r) {
    if (r is ReelActionFailed && mounted) AppToast.error(context, r.message);
  }

  Future<void> _like(DiscoverPost post, {bool onlyLike = false}) async {
    if (!_loggedIn) {
      await showSignInPrompt(context, reason: 'Sign in to like posts and keep track of the cafes you love.');
      return;
    }
    if (onlyLike && post.likedByMe) return;
    _show(await _cubit.toggleLike(post.id, to: onlyLike ? true : null));
  }

  Future<void> _save(DiscoverPost post) async {
    if (!_loggedIn) {
      await showSignInPrompt(context, reason: 'Sign in to save posts and find them again later.');
      return;
    }
    final wasSaved = post.savedByMe;
    final r = await _cubit.toggleSave(post.id);
    _show(r);
    if (r is ReelActionOk && mounted && !wasSaved) AppToast.success(context, 'Saved. Find it under Saved on Discover.');
  }

  Future<void> _share(DiscoverPost post) async {
    final text = [
      if (post.caption.isNotEmpty) post.caption.length > 120 ? '${post.caption.substring(0, 117)}…' : post.caption,
      '${post.cafe.name} on CafeOS',
      post.shareUrl,
    ].join('\n');
    await Share.share(text);
    _cubit.recordShare(post.id);
  }

  Future<void> _more(DiscoverPost post) async {
    final choice = await showAppBottomSheet<String>(
      context,
      builder: (sheet) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.storefront_rounded),
            title: Text('About ${post.cafe.name}'),
            onTap: () => Navigator.of(sheet).pop('cafe'),
          ),
          if (_cubit.source == ReelsSource.feed)
            ListTile(
              leading: const Icon(Icons.visibility_off_rounded),
              title: Text('Hide posts from ${post.cafe.name}'),
              subtitle: const Text('Only on this phone. You can show them again any time.'),
              onTap: () => Navigator.of(sheet).pop('hide'),
            ),
          ListTile(
            leading: Icon(Icons.flag_rounded, color: Theme.of(sheet).colorScheme.error),
            title: Text('Report post', style: TextStyle(color: Theme.of(sheet).colorScheme.error)),
            onTap: () => Navigator.of(sheet).pop('report'),
          ),
          const SizedBox(height: 8),
        ],
      ),
    );
    if (!mounted || choice == null) return;
    switch (choice) {
      case 'cafe':
        await showCafeProfileSheet(context, post.cafe);
      case 'hide':
        await _cubit.hideCafe(post.cafe.id);
        if (mounted) AppToast.success(context, "You won't see posts from ${post.cafe.name} here.");
      case 'report':
        if (!_loggedIn) {
          await showSignInPrompt(context, reason: 'Sign in to report a post.');
          return;
        }
        final picked = await showReportSheet(context, what: 'post');
        if (picked == null || !mounted) return;
        final r = await _cubit.report(post.id, picked.$1, picked.$2);
        _show(r);
        if (r is ReelActionOk && mounted) AppToast.success(context, 'Thanks. We took this post off your Discover.');
    }
  }

  void _viewMenu(DiscoverPost post) => context.push('/cafes/${post.cafe.id}/menu', extra: post.cafe);

  /// The featured item opens the same item sheet as the menu (sizes, add-ons, add to cart);
  /// without one, Order now opens the cafe's menu.
  Future<void> _orderNow(DiscoverPost post) async {
    final product = post.product;
    if (product == null) {
      _viewMenu(post);
      return;
    }
    if (_busy) return;
    setState(() => _busy = true);
    final result = await sl<GetMenuUseCase>()(GetMenuParams(tenantId: post.cafe.id));
    if (!mounted) return;
    setState(() => _busy = false);
    MenuItem? item;
    result.match((_) {}, (categories) {
      for (final c in categories) {
        for (final i in c.items) {
          if (i.id == product.id) item = i;
        }
      }
    });
    if (item == null) {
      if (result.isRight()) AppToast.error(context, "${product.name} isn't available right now. Here's the menu.");
      _viewMenu(post);
      return;
    }
    await ProductDetailSheet.show(context, item: item!, cafe: post.cafe);
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    final count = _cubit.state.posts.length;
    final page = _pages.hasClients ? (_pages.page ?? 0).round() : 0;
    if (event.logicalKey == LogicalKeyboardKey.arrowDown || event.logicalKey == LogicalKeyboardKey.pageDown) {
      if (page < count) _pages.animateToPage(page + 1, duration: const Duration(milliseconds: 280), curve: Curves.easeOut);
      return KeyEventResult.handled;
    }
    if (event.logicalKey == LogicalKeyboardKey.arrowUp || event.logicalKey == LogicalKeyboardKey.pageUp) {
      if (page > 0) _pages.animateToPage(page - 1, duration: const Duration(milliseconds: 280), curve: Curves.easeOut);
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    // Nothing plays while another tab or screen covers Discover, or the app is in the background.
    final visible = TickerMode.valuesOf(context).enabled && _appActive;
    final actions = ReelActions(
      onLike: _like,
      onSave: _save,
      onShare: _share,
      onOpenCafe: (p) => showCafeProfileSheet(context, p.cafe),
      onMore: _more,
      onViewMenu: _viewMenu,
      onOrderNow: _orderNow,
    );
    return BlocConsumer<ReelsCubit, ReelsState>(
      listenWhen: (a, b) => a.index != b.index || a.posts.length != b.posts.length,
      listener: (context, state) {
        // Keeps the page in step after a refresh, a removed post or opening at a chosen post.
        if (_pages.hasClients && (_pages.page ?? 0).round() != state.index && state.index < state.posts.length) {
          _pages.jumpToPage(state.index);
        }
      },
      builder: (context, state) {
        if (state.status == ReelsStatus.loading) {
          return const ColoredBox(color: Colors.black, child: Center(child: CircularProgressIndicator(color: Colors.white70)));
        }
        if (state.status == ReelsStatus.error) {
          return Theme(
            data: AppTheme.dark,
            child: ColoredBox(
              color: Colors.black,
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(32),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.wifi_off_rounded, color: Colors.white54, size: 48),
                    const SizedBox(height: 12),
                    Text(state.errorMessage ?? "Couldn't load Discover.", textAlign: TextAlign.center, style: const TextStyle(color: Colors.white)),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: () => _cubit.load(), child: const Text('Try again')),
                  ]),
                ),
              ),
            ),
          );
        }
        if (state.posts.isEmpty) return Theme(data: AppTheme.dark, child: ColoredBox(color: Colors.black, child: widget.empty));
        final ended = state.nextCursor == null;
        return Focus(
          focusNode: _focus,
          autofocus: true,
          onKeyEvent: _onKey,
          child: Stack(
            children: [
              RefreshIndicator(
                onRefresh: () => _cubit.load(refresh: true),
                child: ScrollConfiguration(
                  // Lets a mouse drag the reels too (web and desktop).
                  behavior: ScrollConfiguration.of(context).copyWith(dragDevices: {
                    PointerDeviceKind.touch,
                    PointerDeviceKind.mouse,
                    PointerDeviceKind.stylus,
                    PointerDeviceKind.trackpad,
                  }),
                  child: PageView.builder(
                    controller: _pages,
                    scrollDirection: Axis.vertical,
                    onPageChanged: (i) {
                      if (i < state.posts.length) _cubit.setIndex(i);
                    },
                    itemCount: state.posts.length + 1,
                    itemBuilder: (context, i) {
                      if (i >= state.posts.length) return _EndPage(loading: !ended);
                      final post = state.posts[i];
                      return ReelItem(
                        key: ValueKey(post.id),
                        post: post,
                        active: visible && i == state.index,
                        preload: i == state.index + 1,
                        soundOn: widget.soundOn,
                        actions: actions,
                      );
                    },
                  ),
                ),
              ),
              if (_busy)
                const Positioned.fill(
                  child: ColoredBox(color: Color(0x66000000), child: Center(child: CircularProgressIndicator(color: Colors.white))),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _EndPage extends StatelessWidget {
  final bool loading;
  const _EndPage({required this.loading});

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.black,
      child: Center(
        child: loading
            ? const CircularProgressIndicator(color: Colors.white70)
            : Padding(
                padding: const EdgeInsets.all(32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.check_circle_outline_rounded, color: Colors.white70, size: 56),
                    const SizedBox(height: 12),
                    const Text("You're all caught up", style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    const Text('Explore more cafes near you.', style: TextStyle(color: Colors.white70)),
                    const SizedBox(height: 16),
                    FilledButton.icon(onPressed: () => context.go('/cafes'), icon: const Icon(Icons.local_cafe_rounded), label: const Text('Browse cafes')),
                  ],
                ),
              ),
      ),
    );
  }
}
