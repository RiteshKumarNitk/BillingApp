import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../shared/widgets/app_bottom_sheet.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../../shared/widgets/primary_button.dart';
import '../../../../shared/widgets/price_tag.dart';
import '../../data/discover_models.dart';
import '../../data/discover_owner_api.dart';
import '../widgets/discover_common.dart';
import '../widgets/local_video.dart';
import '../widgets/web_video_taps.dart';

/// Create a Discover post (photos or one video, caption, music, featured item), or edit an existing
/// post's caption, music and item. Pops with the saved [OwnerPost].
class PostEditorPage extends StatefulWidget {
  final OwnerPost? existing;
  const PostEditorPage({super.key, this.existing});

  @override
  State<PostEditorPage> createState() => _PostEditorPageState();
}

class _Picked {
  final XFile file;
  final Uint8List? bytes; // photo preview
  const _Picked(this.file, this.bytes);
}

class _PostEditorPageState extends State<PostEditorPage> {
  static const maxPhotos = 10;
  static const maxVideoSeconds = 90;
  static const captionMax = 2200;

  final _api = sl<DiscoverOwnerApi>();
  final _picker = ImagePicker();
  late final _caption = TextEditingController(text: widget.existing?.caption ?? '');

  final List<_Picked> _photos = [];
  _Picked? _video;
  VideoPlayerController? _videoPreview;
  Duration? _videoLength;

  List<MusicTrack>? _tracks;
  late MusicTrack? _music = widget.existing?.music;
  late String? _productId = widget.existing?.product?.id;
  late String? _productName = widget.existing?.product?.name;

  bool _saving = false;
  String? _progress;

  bool get _editing => widget.existing != null;

  @override
  void initState() {
    super.initState();
    letTapsReachVideos();
    _api.music().then((r) => r.match((_) {}, (tracks) {
          if (mounted) setState(() => _tracks = tracks);
        }));
  }

  @override
  void dispose() {
    _caption.dispose();
    _videoPreview?.dispose();
    super.dispose();
  }

  Future<void> _pickPhotos() async {
    final room = maxPhotos - _photos.length;
    if (room <= 0) {
      AppToast.error(context, 'A post can have up to $maxPhotos photos.');
      return;
    }
    final files = await _picker.pickMultiImage(limit: room > 1 ? room : null, imageQuality: 90, maxWidth: 2160, maxHeight: 2160);
    if (files.isEmpty) return;
    final picked = <_Picked>[];
    for (final f in files.take(room)) {
      picked.add(_Picked(f, await f.readAsBytes()));
    }
    if (!mounted) return;
    _clearVideo();
    setState(() => _photos.addAll(picked));
    if (files.length > room) AppToast.error(context, 'Only the first $room photos were added (up to $maxPhotos a post).');
  }

  Future<void> _pickVideo() async {
    final file = await _picker.pickVideo(source: ImageSource.gallery, maxDuration: const Duration(seconds: maxVideoSeconds));
    if (file == null || !mounted) return;
    final preview = localVideoController(file.path);
    try {
      await preview.initialize();
    } catch (_) {
      await preview.dispose();
      if (mounted) AppToast.error(context, "This video can't be played. Try an MP4 or MOV file.");
      return;
    }
    final length = preview.value.duration;
    if (length.inMilliseconds > (maxVideoSeconds + 0.5) * 1000) {
      await preview.dispose();
      if (mounted) AppToast.error(context, 'Videos can be up to $maxVideoSeconds seconds. This one is ${length.inSeconds} seconds.');
      return;
    }
    await preview.setLooping(true);
    await preview.setVolume(0);
    if (!mounted) {
      await preview.dispose();
      return;
    }
    _clearVideo();
    setState(() {
      _photos.clear();
      _video = _Picked(file, null);
      _videoPreview = preview;
      _videoLength = length;
    });
    preview.play();
  }

  void _clearVideo() {
    _videoPreview?.dispose();
    _videoPreview = null;
    _video = null;
    _videoLength = null;
  }

  Future<void> _chooseMusic() async {
    final tracks = _tracks;
    if (tracks == null) {
      AppToast.error(context, 'Music is still loading. Try again in a moment.');
      return;
    }
    final picked = await showAppBottomSheet<_MusicChoice>(context, title: 'Music', builder: (_) => _MusicPicker(tracks: tracks, selected: _music?.id));
    if (picked != null && mounted) setState(() => _music = picked.track);
  }

  Future<void> _chooseProduct() async {
    final picked = await showAppBottomSheet<_ProductChoice>(context, title: 'Featured item', builder: (_) => _ProductPicker(api: _api, selected: _productId));
    if (picked != null && mounted) {
      setState(() {
        _productId = picked.product?.id;
        _productName = picked.product?.name;
      });
    }
  }

  Future<void> _save() async {
    if (_saving) return;
    final caption = _caption.text.trim();
    if (caption.length > captionMax) {
      AppToast.error(context, 'Captions can be up to $captionMax characters.');
      return;
    }
    if (_editing) {
      setState(() => _saving = true);
      final old = widget.existing!;
      final result = await _api.updatePost(
        old.id,
        caption: caption,
        musicTrackId: _music?.id,
        clearMusic: _music == null && old.music != null,
        productId: _productId,
        clearProduct: _productId == null && old.product != null,
      );
      if (!mounted) return;
      setState(() => _saving = false);
      result.match((f) => AppToast.error(context, f.message), (post) {
        AppToast.success(context, 'Changes saved.');
        Navigator.of(context).pop(post);
      });
      return;
    }

    final files = _video != null ? [_video!] : _photos;
    if (files.isEmpty) {
      AppToast.error(context, 'Add a photo or a video first.');
      return;
    }
    _videoPreview?.pause();
    setState(() => _saving = true);
    final uploaded = <UploadedMedia>[];
    for (var i = 0; i < files.length; i++) {
      final label = files.length == 1 ? 'Uploading' : 'Uploading ${i + 1} of ${files.length}';
      setState(() => _progress = '$label…');
      final result = await _api.upload(files[i].file, isVideo: _video != null, onProgress: (p) {
        if (mounted) setState(() => _progress = '$label… ${(p * 100).round()}%');
      });
      if (!mounted) return;
      final ok = result.match((f) {
        AppToast.error(context, f.message);
        return false;
      }, (m) {
        uploaded.add(m);
        return true;
      });
      if (!ok) {
        setState(() {
          _saving = false;
          _progress = null;
        });
        return;
      }
    }
    setState(() => _progress = 'Posting…');
    final created = await _api.createPost(caption: caption, media: uploaded, musicTrackId: _music?.id, productId: _productId);
    if (!mounted) return;
    setState(() {
      _saving = false;
      _progress = null;
    });
    created.match((f) => AppToast.error(context, f.message), (post) {
      AppToast.success(context, post.isLive ? 'Posted to Discover.' : 'Saved.');
      Navigator.of(context).pop(post);
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return PopScope(
      canPop: !_saving,
      child: Scaffold(
        appBar: AppBar(title: Text(_editing ? 'Edit post' : 'New post')),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
            children: [
              if (_editing) _ExistingMedia(post: widget.existing!) else _buildMediaPicker(theme),
              const SizedBox(height: 16),
              TextField(
                controller: _caption,
                enabled: !_saving,
                maxLength: captionMax,
                minLines: 3,
                maxLines: 8,
                decoration: const InputDecoration(
                  labelText: 'Caption',
                  hintText: "What's special today? Mention the dish, the price or an offer.",
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 4),
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.music_note_rounded),
                      title: const Text('Music'),
                      subtitle: Text(_music == null ? (_video != null || widget.existing?.isVideo == true ? "Video's own sound" : 'No music') : '${_music!.title} · ${_music!.mood}'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: _saving ? null : _chooseMusic,
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.fastfood_rounded),
                      title: const Text('Featured item'),
                      subtitle: Text(_productName ?? 'None. Order now opens your menu.'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: _saving ? null : _chooseProduct,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Customers see this post on Discover with your cafe name, rating and menu. Keep it to your own photos and videos.',
                style: theme.textTheme.bodySmall,
              ),
              const SizedBox(height: 20),
              if (_progress != null) ...[
                Text(_progress!, textAlign: TextAlign.center, style: theme.textTheme.bodyMedium),
                const SizedBox(height: 8),
              ],
              PrimaryButton(
                label: _editing ? 'Save changes' : 'Share to Discover',
                icon: _editing ? Icons.check_rounded : Icons.send_rounded,
                isLoading: _saving,
                onPressed: _saving ? null : _save,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMediaPicker(ThemeData theme) {
    final hasMedia = _photos.isNotEmpty || _video != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!hasMedia)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: theme.colorScheme.primary.withValues(alpha: 0.06),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: theme.colorScheme.primary.withValues(alpha: 0.3)),
            ),
            child: Column(children: [
              Icon(Icons.add_photo_alternate_rounded, size: 44, color: theme.colorScheme.primary),
              const SizedBox(height: 8),
              Text('Add up to $maxPhotos photos or one video', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text('Tall photos and videos (9:16) look best. Videos up to $maxVideoSeconds seconds.', textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
            ]),
          ),
        if (_photos.isNotEmpty)
          SizedBox(
            height: 150,
            child: ReorderableListView.builder(
              scrollDirection: Axis.horizontal,
              buildDefaultDragHandles: false,
              itemCount: _photos.length,
              onReorderItem: (from, to) => setState(() => _photos.insert(to, _photos.removeAt(from))),
              itemBuilder: (context, i) => ReorderableDelayedDragStartListener(
                key: ValueKey(_photos[i].file.path),
                index: i,
                child: Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: SizedBox(
                      width: 100,
                      child: Stack(fit: StackFit.expand, children: [
                        Image.memory(_photos[i].bytes!, fit: BoxFit.cover),
                        if (i == 0)
                          Positioned(
                            left: 6,
                            bottom: 6,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: const Color(0xAA000000), borderRadius: BorderRadius.circular(6)),
                              child: const Text('Cover', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                            ),
                          ),
                        Positioned(
                          top: 2,
                          right: 2,
                          child: IconButton.filledTonal(
                            tooltip: 'Remove photo',
                            visualDensity: VisualDensity.compact,
                            iconSize: 16,
                            onPressed: _saving ? null : () => setState(() => _photos.removeAt(i)),
                            icon: const Icon(Icons.close_rounded),
                          ),
                        ),
                      ]),
                    ),
                  ),
                ),
              ),
            ),
          ),
        if (_videoPreview != null)
          Center(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: SizedBox(
                height: 280,
                child: AspectRatio(
                  aspectRatio: _videoPreview!.value.aspectRatio,
                  child: Stack(fit: StackFit.expand, children: [
                    VideoPlayer(_videoPreview!),
                    Positioned(
                      left: 8,
                      bottom: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(color: const Color(0xAA000000), borderRadius: BorderRadius.circular(6)),
                        child: Text('${_videoLength?.inSeconds ?? 0} s', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                    ),
                    Positioned(
                      top: 4,
                      right: 4,
                      child: IconButton.filledTonal(
                        tooltip: 'Remove video',
                        onPressed: _saving ? null : () => setState(_clearVideo),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ),
                  ]),
                ),
              ),
            ),
          ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _saving ? null : _pickPhotos,
                icon: const Icon(Icons.photo_library_rounded),
                label: Text(_photos.isEmpty ? 'Photos' : 'Add photos'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _saving ? null : _pickVideo,
                icon: const Icon(Icons.videocam_rounded),
                label: Text(_video == null ? 'Video' : 'Change video'),
              ),
            ),
          ],
        ),
        if (_photos.length > 1)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text('Press and hold a photo to change the order. The first one is the cover.', style: theme.textTheme.bodySmall),
          ),
      ],
    );
  }
}

class _ExistingMedia extends StatelessWidget {
  final OwnerPost post;
  const _ExistingMedia({required this.post});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: SizedBox(width: 90, height: 130, child: DiscoverImage(url: post.thumbUrl)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            post.isVideo
                ? 'Video post. To use a different video, delete this post and make a new one.'
                : '${post.media.length} ${post.media.length == 1 ? 'photo' : 'photos'}. To change the photos, delete this post and make a new one.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
      ],
    );
  }
}

class _MusicChoice {
  final MusicTrack? track;
  const _MusicChoice(this.track);
}

class _MusicPicker extends StatefulWidget {
  final List<MusicTrack> tracks;
  final String? selected;
  const _MusicPicker({required this.tracks, this.selected});

  @override
  State<_MusicPicker> createState() => _MusicPickerState();
}

class _MusicPickerState extends State<_MusicPicker> {
  VideoPlayerController? _player;
  String? _playing;

  @override
  void dispose() {
    _player?.dispose();
    super.dispose();
  }

  Future<void> _preview(MusicTrack track) async {
    final old = _player;
    _player = null;
    await old?.dispose();
    if (_playing == track.id) {
      setState(() => _playing = null);
      return;
    }
    final p = VideoPlayerController.networkUrl(Uri.parse(track.url));
    _player = p;
    setState(() => _playing = track.id);
    try {
      await p.initialize();
      if (_player != p) return;
      await p.play();
    } catch (_) {
      if (mounted && _player == p) setState(() => _playing = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.only(bottom: 16),
      children: [
        ListTile(
          leading: const Icon(Icons.music_off_rounded),
          title: const Text('No music'),
          trailing: widget.selected == null ? const Icon(Icons.check_rounded) : null,
          onTap: () => Navigator.of(context).pop(const _MusicChoice(null)),
        ),
        for (final t in widget.tracks)
          ListTile(
            leading: IconButton(
              tooltip: _playing == t.id ? 'Stop preview' : 'Play preview',
              onPressed: () => _preview(t),
              icon: Icon(_playing == t.id ? Icons.stop_circle_rounded : Icons.play_circle_rounded),
            ),
            title: Text(t.title),
            subtitle: Text('${t.mood} · ${t.artist}'),
            trailing: widget.selected == t.id ? const Icon(Icons.check_rounded) : null,
            onTap: () => Navigator.of(context).pop(_MusicChoice(t)),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
          child: Text('Music made for CafeOS, free to use on Discover. It replaces the sound of a video.', style: Theme.of(context).textTheme.bodySmall),
        ),
      ],
    );
  }
}

class _ProductChoice {
  final OwnerProduct? product;
  const _ProductChoice(this.product);
}

class _ProductPicker extends StatefulWidget {
  final DiscoverOwnerApi api;
  final String? selected;
  const _ProductPicker({required this.api, this.selected});

  @override
  State<_ProductPicker> createState() => _ProductPickerState();
}

class _ProductPickerState extends State<_ProductPicker> {
  final _search = TextEditingController();
  List<OwnerProduct>? _products;
  String? _error;
  int _request = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final mine = ++_request;
    final result = await widget.api.products(search: _search.text.trim());
    if (!mounted || mine != _request) return;
    setState(() {
      result.match((f) => _error = f.message, (p) {
        _error = null;
        _products = p;
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final products = _products;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.7),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: TextField(
                controller: _search,
                textInputAction: TextInputAction.search,
                onChanged: (_) => _load(),
                decoration: const InputDecoration(prefixIcon: Icon(Icons.search_rounded), hintText: 'Search your menu'),
              ),
            ),
            Flexible(
              child: products == null
                  ? Padding(
                      padding: const EdgeInsets.all(24),
                      child: _error == null ? const Center(child: CircularProgressIndicator()) : Text(_error!),
                    )
                  : ListView(
                      shrinkWrap: true,
                      children: [
                        ListTile(
                          leading: const Icon(Icons.block_rounded),
                          title: const Text('No featured item'),
                          trailing: widget.selected == null ? const Icon(Icons.check_rounded) : null,
                          onTap: () => Navigator.of(context).pop(const _ProductChoice(null)),
                        ),
                        if (products.isEmpty)
                          const Padding(padding: EdgeInsets.all(16), child: Text('No items on your menu match. Only available items are listed.')),
                        for (final p in products)
                          ListTile(
                            leading: ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: SizedBox(width: 44, height: 44, child: DiscoverImage(url: p.imageUrl, placeholderIcon: Icons.fastfood_rounded)),
                            ),
                            title: Text(p.name),
                            subtitle: Text([formatRupees(p.salePrice), if (p.category != null) p.category!].join(' · ')),
                            trailing: widget.selected == p.id ? const Icon(Icons.check_rounded) : null,
                            onTap: () => Navigator.of(context).pop(_ProductChoice(p)),
                          ),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
