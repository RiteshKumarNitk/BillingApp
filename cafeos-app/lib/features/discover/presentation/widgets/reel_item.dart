import 'dart:ui' show ImageFilter;
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../shared/widgets/price_tag.dart';
import '../../data/discover_models.dart';
import 'discover_common.dart';
import 'web_video_taps.dart';

/// What a reel can ask its page to do.
class ReelActions {
  final void Function(DiscoverPost post, {bool onlyLike}) onLike;
  final void Function(DiscoverPost post) onSave;
  final void Function(DiscoverPost post) onShare;
  final void Function(DiscoverPost post) onOpenCafe;
  final void Function(DiscoverPost post) onMore;
  final void Function(DiscoverPost post) onViewMenu;
  final void Function(DiscoverPost post) onOrderNow;

  const ReelActions({
    required this.onLike,
    required this.onSave,
    required this.onShare,
    required this.onOpenCafe,
    required this.onMore,
    required this.onViewMenu,
    required this.onOrderNow,
  });
}

/// One full-screen Discover reel: the photos or video, the cafe's music, the caption, the cafe,
/// the featured item and the like / reviews / save / share rail.
///
/// [active] is true only for the reel on screen, while the Discover screen itself is visible;
/// only then does anything play. [preload] gets the video ready without playing it, so swiping
/// to the next reel starts at once.
class ReelItem extends StatefulWidget {
  final DiscoverPost post;
  final bool active;
  final bool preload;
  final bool soundOn;
  final ReelActions actions;

  const ReelItem({super.key, required this.post, required this.active, this.preload = false, required this.soundOn, required this.actions});

  @override
  State<ReelItem> createState() => _ReelItemState();
}

class _ReelItemState extends State<ReelItem> with SingleTickerProviderStateMixin {
  VideoPlayerController? _video;
  VideoPlayerController? _music;
  bool _videoFailed = false;
  bool _userPaused = false;
  bool _captionOpen = false;
  int _photo = 0;
  late final AnimationController _heart = AnimationController(vsync: this, duration: const Duration(milliseconds: 750));
  Offset? _heartAt;

  DiscoverPost get post => widget.post;

  @override
  void initState() {
    super.initState();
    letTapsReachVideos();
    _sync();
  }

  @override
  void didUpdateWidget(covariant ReelItem old) {
    super.didUpdateWidget(old);
    if (old.active != widget.active) _userPaused = false;
    if (old.active != widget.active || old.preload != widget.preload || old.soundOn != widget.soundOn) _sync();
  }

  @override
  void dispose() {
    _heart.dispose();
    _disposePlayers();
    super.dispose();
  }

  void _disposePlayers() {
    _video?.dispose();
    _music?.dispose();
    _video = null;
    _music = null;
  }

  bool get _wanted => widget.active || widget.preload;

  Future<void> _sync() async {
    if (!_wanted) {
      _disposePlayers();
      return;
    }
    final firstVideo = post.isVideo && post.media.isNotEmpty ? post.media.first : null;
    if (firstVideo != null && _video == null && !_videoFailed) {
      final c = VideoPlayerController.networkUrl(Uri.parse(firstVideo.url), videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));
      _video = c;
      c.initialize().then((_) {
        if (!mounted || _video != c) return;
        c.setLooping(true);
        setState(() {});
        _applyPlayback();
      }).catchError((Object _) {
        if (!mounted || _video != c) return;
        setState(() => _videoFailed = true);
      });
      c.addListener(_onVideoTick);
    }
    final track = post.music;
    if (track != null && _music == null) {
      final m = VideoPlayerController.networkUrl(Uri.parse(track.url), videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));
      _music = m;
      m.initialize().then((_) {
        if (!mounted || _music != m) return;
        m.setLooping(true);
        _applyPlayback();
      }).catchError((Object _) {
        // Music is a nice-to-have: the reel still plays without it.
      });
    }
    _applyPlayback();
  }

  void _onVideoTick() {
    // Rebuilds the thin progress bar under a video.
    if (mounted && widget.active) setState(() {});
  }

  void _applyPlayback() {
    final play = widget.active && !_userPaused;
    final volume = widget.soundOn ? 1.0 : 0.0;
    final v = _video;
    if (v != null && v.value.isInitialized) {
      // The cafe's chosen music replaces the video's own sound.
      v.setVolume(post.music != null ? 0 : volume);
      play ? v.play() : v.pause();
      if (!widget.active) v.seekTo(Duration.zero);
    }
    final m = _music;
    if (m != null && m.value.isInitialized) {
      m.setVolume(volume);
      play ? m.play() : m.pause();
      if (!widget.active) m.seekTo(Duration.zero);
    }
  }

  void _togglePause() {
    if (_video == null && _music == null) return;
    setState(() => _userPaused = !_userPaused);
    _applyPlayback();
  }

  void _doubleTap(TapDownDetails d) {
    setState(() => _heartAt = d.localPosition);
    _heart.forward(from: 0);
    widget.actions.onLike(post, onlyLike: true);
  }

  @override
  Widget build(BuildContext context) {
    final padding = MediaQuery.paddingOf(context);
    return ColoredBox(
      color: Colors.black,
      child: Stack(
        fit: StackFit.expand,
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: _togglePause,
            onDoubleTapDown: _doubleTap,
            onDoubleTap: () {},
            child: post.isVideo ? _buildVideo() : _buildPhotos(),
          ),
          // Shades so white text stays readable on light photos.
          const IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x66000000), Color(0x00000000), Color(0x00000000), Color(0xB3000000)],
                  stops: [0, 0.18, 0.55, 1],
                ),
              ),
            ),
          ),
          if (_userPaused)
            const IgnorePointer(child: Center(child: Icon(Icons.play_arrow_rounded, size: 84, color: Colors.white70))),
          if (_heartAt != null) _buildHeartBurst(),
          if (!post.isVideo && post.media.length > 1)
            Positioned(top: padding.top + 64, left: 0, right: 0, child: IgnorePointer(child: _PhotoDots(count: post.media.length, index: _photo))),
          Positioned(left: 16, right: 84, bottom: 16, child: _buildInfo(context)),
          Positioned(right: 4, bottom: 12, child: _buildRail(context)),
          if (post.isVideo && _video != null && _video!.value.isInitialized)
            Positioned(left: 0, right: 0, bottom: 0, child: IgnorePointer(child: _VideoProgress(value: _video!.value))),
        ],
      ),
    );
  }

  Widget _buildVideo() {
    final media = post.media.first;
    final v = _video;
    final poster = DiscoverImage(url: media.posterUrl ?? media.thumbUrl);
    if (v == null || !v.value.isInitialized) {
      return Stack(fit: StackFit.expand, children: [
        poster,
        if (_videoFailed)
          const Center(child: Icon(Icons.videocam_off_rounded, color: Colors.white54, size: 40))
        else if (widget.active)
          const Center(child: SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white70))),
      ]);
    }
    final size = v.value.size;
    return ClipRect(
      child: FittedBox(
        fit: BoxFit.cover,
        // IgnorePointer: on the web the video is an HTML element whose own gesture handler would win
        // every single tap, so tap-to-pause never fired. The GestureDetector around it gets all taps.
        child: SizedBox(width: size.width > 0 ? size.width : 720, height: size.height > 0 ? size.height : 1280, child: IgnorePointer(child: VideoPlayer(v))),
      ),
    );
  }

  Widget _buildPhotos() {
    if (post.media.isEmpty) return const DiscoverImage(url: null);
    return PageView.builder(
      itemCount: post.media.length,
      onPageChanged: (i) => setState(() => _photo = i),
      itemBuilder: (context, i) {
        final m = post.media[i];
        // Tall photos fill the screen; wide ones sit whole on a blurred copy of themselves.
        if (m.aspectRatio <= 0.8) return DiscoverImage(url: m.url);
        return Stack(fit: StackFit.expand, children: [
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 28, sigmaY: 28),
            child: ColorFiltered(
              colorFilter: const ColorFilter.mode(Color(0x55000000), BlendMode.darken),
              child: DiscoverImage(url: m.thumbUrl),
            ),
          ),
          DiscoverImage(url: m.url, fit: BoxFit.contain),
        ]);
      },
    );
  }

  Widget _buildHeartBurst() {
    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _heart,
        builder: (context, _) {
          final t = _heart.value;
          if (t == 0 || t == 1) return const SizedBox.shrink();
          final scale = t < 0.3 ? Curves.easeOutBack.transform(t / 0.3) * 1.2 : 1.2 - (t - 0.3) * 0.3;
          final opacity = t < 0.7 ? 1.0 : (1 - (t - 0.7) / 0.3);
          return Stack(children: [
            Positioned(
              left: _heartAt!.dx - 50,
              top: _heartAt!.dy - 50,
              child: Opacity(
                opacity: opacity.clamp(0, 1),
                child: Transform.scale(scale: scale, child: const Icon(Icons.favorite_rounded, size: 100, color: Colors.white)),
              ),
            ),
          ]);
        },
      ),
    );
  }

  Widget _buildInfo(BuildContext context) {
    final cafe = post.cafe;
    final rating = ratingLabel(post.cafeRating.average);
    const white = TextStyle(color: Colors.white, shadows: [Shadow(blurRadius: 6, color: Color(0x99000000))]);
    final distance = cafe.distanceLabel;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          button: true,
          label: 'Open ${cafe.name}',
          child: InkWell(
            onTap: () => widget.actions.onOpenCafe(post),
            borderRadius: BorderRadius.circular(24),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 1.5)),
                    clipBehavior: Clip.antiAlias,
                    child: DiscoverImage(url: cafe.logoUrl, placeholderIcon: Icons.storefront_rounded),
                  ),
                  const SizedBox(width: 10),
                  Flexible(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(cafe.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: white.copyWith(fontWeight: FontWeight.w800, fontSize: 15)),
                        Text(
                          [
                            if (rating != null) '★ $rating (${post.cafeRating.count})' else 'New on Discover',
                            if (distance.isNotEmpty) distance.replaceAll(' away', ''),
                            timeAgo(post.createdAt),
                          ].join('  ·  '),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: white.copyWith(fontSize: 12, color: Colors.white.withValues(alpha: 0.85)),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (post.caption.isNotEmpty) ...[
          const SizedBox(height: 8),
          GestureDetector(
            onTap: () => setState(() => _captionOpen = !_captionOpen),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: _captionOpen ? MediaQuery.sizeOf(context).height * 0.3 : 44),
              child: SingleChildScrollView(
                physics: _captionOpen ? null : const NeverScrollableScrollPhysics(),
                child: Text(
                  post.caption,
                  maxLines: _captionOpen ? null : 2,
                  overflow: _captionOpen ? null : TextOverflow.ellipsis,
                  style: white.copyWith(fontSize: 14, height: 1.35),
                ),
              ),
            ),
          ),
        ],
        if (post.music != null) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.music_note_rounded, size: 14, color: Colors.white),
              const SizedBox(width: 4),
              Flexible(
                child: Text('${post.music!.title} · ${post.music!.artist}', maxLines: 1, overflow: TextOverflow.ellipsis, style: white.copyWith(fontSize: 12)),
              ),
            ],
          ),
        ],
        if (post.product != null) ...[
          const SizedBox(height: 10),
          _ProductChip(product: post.product!, onTap: () => widget.actions.onOrderNow(post)),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => widget.actions.onViewMenu(post),
                icon: const Icon(Icons.restaurant_menu_rounded, size: 18),
                label: const Text('View menu'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white70),
                  backgroundColor: const Color(0x33000000),
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.icon(
                onPressed: () => widget.actions.onOrderNow(post),
                icon: const Icon(Icons.shopping_bag_rounded, size: 18),
                label: const Text('Order now'),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildRail(BuildContext context) {
    final rating = ratingLabel(post.cafeRating.average);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        _RailButton(
          icon: post.likedByMe ? Icons.favorite_rounded : Icons.favorite_border_rounded,
          color: post.likedByMe ? const Color(0xFFFF3B5C) : Colors.white,
          label: compactCount(post.likeCount),
          semantics: post.likedByMe ? 'Unlike, ${post.likeCount} likes' : 'Like, ${post.likeCount} likes',
          onTap: () => widget.actions.onLike(post),
        ),
        _RailButton(
          icon: Icons.star_rounded,
          color: const Color(0xFFF5A623),
          label: rating ?? 'Rate',
          semantics: rating == null ? 'Rate this cafe' : 'Rated $rating. See reviews',
          onTap: () => widget.actions.onOpenCafe(post),
        ),
        _RailButton(
          icon: post.savedByMe ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
          color: Colors.white,
          label: post.savedByMe ? 'Saved' : 'Save',
          semantics: post.savedByMe ? 'Remove from saved' : 'Save post',
          onTap: () => widget.actions.onSave(post),
        ),
        _RailButton(
          icon: Icons.near_me_rounded,
          color: Colors.white,
          label: post.shareCount > 0 ? compactCount(post.shareCount) : 'Share',
          semantics: 'Share',
          onTap: () => widget.actions.onShare(post),
        ),
        _RailButton(icon: Icons.more_horiz_rounded, color: Colors.white, label: '', semantics: 'More options', onTap: () => widget.actions.onMore(post)),
      ],
    );
  }
}

class _RailButton extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final String semantics;
  final VoidCallback onTap;
  const _RailButton({required this.icon, required this.color, required this.label, required this.semantics, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: semantics,
      excludeSemantics: true,
      child: InkResponse(
        onTap: onTap,
        radius: 32,
        child: SizedBox(
          width: 64,
          height: label.isEmpty ? 52 : 64,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 30, color: color, shadows: const [Shadow(blurRadius: 8, color: Color(0x80000000))]),
              if (label.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  label,
                  maxLines: 1,
                  style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600, shadows: [Shadow(blurRadius: 6, color: Color(0x99000000))]),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _ProductChip extends StatelessWidget {
  final FeaturedProduct product;
  final VoidCallback onTap;
  const _ProductChip({required this.product, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Order ${product.name}, ${formatRupees(product.salePrice)}',
      excludeSemantics: true,
      child: Material(
        color: Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Padding(
            padding: const EdgeInsets.all(6),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: SizedBox(width: 40, height: 40, child: DiscoverImage(url: product.imageUrl, placeholderIcon: Icons.fastfood_rounded)),
                ),
                const SizedBox(width: 10),
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(product.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
                      Text(formatRupees(product.salePrice), style: const TextStyle(color: Colors.white, fontSize: 12)),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                const Icon(Icons.add_circle_rounded, color: Colors.white, size: 22),
                const SizedBox(width: 4),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PhotoDots extends StatelessWidget {
  final int count;
  final int index;
  const _PhotoDots({required this.count, required this.index});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(
        count,
        (i) => AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          margin: const EdgeInsets.symmetric(horizontal: 3),
          width: i == index ? 18 : 6,
          height: 6,
          decoration: BoxDecoration(color: i == index ? Colors.white : Colors.white54, borderRadius: BorderRadius.circular(3)),
        ),
      ),
    );
  }
}

class _VideoProgress extends StatelessWidget {
  final VideoPlayerValue value;
  const _VideoProgress({required this.value});

  @override
  Widget build(BuildContext context) {
    final total = value.duration.inMilliseconds;
    final progress = total <= 0 ? 0.0 : (value.position.inMilliseconds / total).clamp(0.0, 1.0);
    return LinearProgressIndicator(value: progress, minHeight: 2, backgroundColor: Colors.white24, color: Colors.white);
  }
}
