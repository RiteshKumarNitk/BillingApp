import 'package:equatable/equatable.dart';
import '../../cafes/data/models/cafe_model.dart';
import '../../cafes/domain/entities/cafe.dart';

// Data shapes for Discover, parsed from billing-web's /api/mobile/discover/* responses
// (see billing-web/docs/DISCOVER.md). The cafe on every post is the same public cafe shape the
// Cafes tab uses, so a post can open the cafe page and menu without another request.

int _int(Object? v) => (v as num?)?.toInt() ?? 0;
double? _double(Object? v) => (v as num?)?.toDouble();
DateTime _date(Object? v) => DateTime.tryParse(v as String? ?? '')?.toLocal() ?? DateTime.now();

class DiscoverMedia extends Equatable {
  final bool isVideo;
  final String url;
  final String thumbUrl;
  final String? posterUrl;
  final int width;
  final int height;
  final double? durationSec;

  const DiscoverMedia({
    required this.isVideo,
    required this.url,
    required this.thumbUrl,
    this.posterUrl,
    this.width = 0,
    this.height = 0,
    this.durationSec,
  });

  /// Width / height; portrait 9:16 when the size is unknown.
  double get aspectRatio => width > 0 && height > 0 ? width / height : 9 / 16;

  factory DiscoverMedia.fromJson(Map<String, dynamic> j) => DiscoverMedia(
        isVideo: j['type'] == 'video',
        url: j['url'] as String,
        thumbUrl: (j['thumbUrl'] ?? j['url']) as String,
        posterUrl: j['posterUrl'] as String?,
        width: _int(j['width']),
        height: _int(j['height']),
        durationSec: _double(j['durationSec']),
      );

  @override
  List<Object?> get props => [isVideo, url, thumbUrl, posterUrl, width, height, durationSec];
}

class MusicTrack extends Equatable {
  final String id;
  final String title;
  final String mood;
  final String artist;
  final String url;

  const MusicTrack({required this.id, required this.title, required this.mood, required this.artist, required this.url});

  factory MusicTrack.fromJson(Map<String, dynamic> j) => MusicTrack(
        id: j['id'] as String,
        title: j['title'] as String,
        mood: (j['mood'] ?? '') as String,
        artist: (j['artist'] ?? 'CafeOS Music') as String,
        url: j['url'] as String,
      );

  @override
  List<Object?> get props => [id, title, mood, artist, url];
}

class FeaturedProduct extends Equatable {
  final String id;
  final String name;
  final double salePrice;
  final String? imageUrl;
  final bool isAvailable;

  const FeaturedProduct({required this.id, required this.name, required this.salePrice, this.imageUrl, this.isAvailable = true});

  factory FeaturedProduct.fromJson(Map<String, dynamic> j) => FeaturedProduct(
        id: j['id'] as String,
        name: j['name'] as String,
        salePrice: _double(j['salePrice']) ?? 0,
        imageUrl: j['imageUrl'] as String?,
        isAvailable: j['isAvailable'] as bool? ?? true,
      );

  @override
  List<Object?> get props => [id, name, salePrice, imageUrl, isAvailable];
}

class CafeRating extends Equatable {
  final double? average;
  final int count;

  const CafeRating({this.average, this.count = 0});
  static const empty = CafeRating();

  factory CafeRating.fromJson(Object? json) {
    if (json is! Map) return empty;
    return CafeRating(average: _double(json['average']), count: _int(json['count']));
  }

  @override
  List<Object?> get props => [average, count];
}

class RatingBreakdown extends Equatable {
  final double? average;
  final int count;
  final Map<int, int> distribution;

  const RatingBreakdown({this.average, this.count = 0, this.distribution = const {}});

  factory RatingBreakdown.fromJson(Object? json) {
    if (json is! Map) return const RatingBreakdown();
    final dist = <int, int>{};
    final raw = json['distribution'];
    if (raw is Map) {
      for (var stars = 1; stars <= 5; stars++) {
        dist[stars] = _int(raw['$stars']);
      }
    }
    return RatingBreakdown(average: _double(json['average']), count: _int(json['count']), distribution: dist);
  }

  CafeRating get summary => CafeRating(average: average, count: count);

  @override
  List<Object?> get props => [average, count, distribution];
}

class DiscoverPost extends Equatable {
  final String id;
  final String kind; // PHOTO | VIDEO
  final String caption;
  final List<DiscoverMedia> media;
  final MusicTrack? music;
  final FeaturedProduct? product;
  final DateTime createdAt;
  final int likeCount;
  final int saveCount;
  final int shareCount;
  final bool likedByMe;
  final bool savedByMe;
  final String shareUrl;
  final Cafe cafe;
  final CafeRating cafeRating;

  const DiscoverPost({
    required this.id,
    required this.kind,
    required this.caption,
    required this.media,
    this.music,
    this.product,
    required this.createdAt,
    this.likeCount = 0,
    this.saveCount = 0,
    this.shareCount = 0,
    this.likedByMe = false,
    this.savedByMe = false,
    required this.shareUrl,
    required this.cafe,
    this.cafeRating = CafeRating.empty,
  });

  bool get isVideo => kind == 'VIDEO';

  factory DiscoverPost.fromJson(Map<String, dynamic> j) {
    final cafeJson = Map<String, dynamic>.from(j['cafe'] as Map);
    return DiscoverPost(
      id: j['id'] as String,
      kind: j['kind'] as String,
      caption: (j['caption'] ?? '') as String,
      media: ((j['media'] as List?) ?? []).map((m) => DiscoverMedia.fromJson(Map<String, dynamic>.from(m as Map))).toList(),
      music: j['music'] is Map ? MusicTrack.fromJson(Map<String, dynamic>.from(j['music'] as Map)) : null,
      product: j['product'] is Map ? FeaturedProduct.fromJson(Map<String, dynamic>.from(j['product'] as Map)) : null,
      createdAt: _date(j['createdAt']),
      likeCount: _int(j['likeCount']),
      saveCount: _int(j['saveCount']),
      shareCount: _int(j['shareCount']),
      likedByMe: j['likedByMe'] == true,
      savedByMe: j['savedByMe'] == true,
      shareUrl: (j['shareUrl'] ?? '') as String,
      cafe: CafeModel.fromJson(cafeJson),
      cafeRating: CafeRating.fromJson(cafeJson['rating']),
    );
  }

  DiscoverPost copyWith({int? likeCount, bool? likedByMe, int? saveCount, bool? savedByMe, int? shareCount}) => DiscoverPost(
        id: id,
        kind: kind,
        caption: caption,
        media: media,
        music: music,
        product: product,
        createdAt: createdAt,
        likeCount: likeCount ?? this.likeCount,
        saveCount: saveCount ?? this.saveCount,
        shareCount: shareCount ?? this.shareCount,
        likedByMe: likedByMe ?? this.likedByMe,
        savedByMe: savedByMe ?? this.savedByMe,
        shareUrl: shareUrl,
        cafe: cafe,
        cafeRating: cafeRating,
      );

  @override
  List<Object?> get props => [id, kind, caption, media, music, product, createdAt, likeCount, saveCount, shareCount, likedByMe, savedByMe, shareUrl, cafe.id, cafeRating];
}

class Paged<T> {
  final List<T> items;
  final String? nextCursor;
  const Paged(this.items, this.nextCursor);
}

class CafeReview extends Equatable {
  final String id;
  final int rating;
  final String? comment;
  final String authorName;
  final bool orderedHere;
  final bool isMine;
  final DateTime createdAt;
  final bool edited;
  /// Only on the customer's own review and in the owner's list: PUBLISHED | HIDDEN.
  final String? status;
  final bool reportedByMe;

  const CafeReview({
    required this.id,
    required this.rating,
    this.comment,
    required this.authorName,
    this.orderedHere = false,
    this.isMine = false,
    required this.createdAt,
    this.edited = false,
    this.status,
    this.reportedByMe = false,
  });

  bool get isHidden => status == 'HIDDEN';

  factory CafeReview.fromJson(Map<String, dynamic> j) => CafeReview(
        id: j['id'] as String,
        rating: _int(j['rating']),
        comment: j['comment'] as String?,
        authorName: (j['authorName'] ?? 'CafeOS customer') as String,
        orderedHere: j['orderedHere'] == true,
        isMine: j['isMine'] == true,
        createdAt: _date(j['createdAt']),
        edited: j['edited'] == true,
        status: j['status'] as String?,
        reportedByMe: j['reportedByMe'] == true,
      );

  @override
  List<Object?> get props => [id, rating, comment, authorName, orderedHere, isMine, createdAt, edited, status, reportedByMe];
}

class PostThumb extends Equatable {
  final String id;
  final bool isVideo;
  final String? thumbUrl;
  const PostThumb({required this.id, required this.isVideo, this.thumbUrl});

  factory PostThumb.fromJson(Map<String, dynamic> j) =>
      PostThumb(id: j['id'] as String, isVideo: j['kind'] == 'VIDEO', thumbUrl: j['thumbUrl'] as String?);

  @override
  List<Object?> get props => [id, isVideo, thumbUrl];
}

class CafeProfile {
  final Cafe cafe;
  final RatingBreakdown rating;
  final List<CafeReview> reviews;
  final CafeReview? myReview;
  final List<PostThumb> posts;
  final int postCount;
  final String shareUrl;

  const CafeProfile({
    required this.cafe,
    required this.rating,
    required this.reviews,
    this.myReview,
    required this.posts,
    required this.postCount,
    required this.shareUrl,
  });

  factory CafeProfile.fromJson(Map<String, dynamic> j) => CafeProfile(
        cafe: CafeModel.fromJson(Map<String, dynamic>.from(j['cafe'] as Map)),
        rating: RatingBreakdown.fromJson(j['rating']),
        reviews: ((j['reviews'] as List?) ?? []).map((r) => CafeReview.fromJson(Map<String, dynamic>.from(r as Map))).toList(),
        myReview: j['myReview'] is Map ? CafeReview.fromJson(Map<String, dynamic>.from(j['myReview'] as Map)) : null,
        posts: ((j['posts'] as List?) ?? []).map((p) => PostThumb.fromJson(Map<String, dynamic>.from(p as Map))).toList(),
        postCount: _int(j['postCount']),
        shareUrl: (j['shareUrl'] ?? '') as String,
      );
}

// ── Owner ──────────────────────────────────────────────────────────────────────────────────────

class OwnerCafe extends Equatable {
  final String id;
  final String name;
  final String? logoUrl;
  /// False when the cafe isn't shown in the app yet (inactive, or no website): posts are saved but
  /// customers don't see them.
  final bool listed;

  const OwnerCafe({required this.id, required this.name, this.logoUrl, this.listed = true});

  factory OwnerCafe.fromJson(Map<String, dynamic> j) =>
      OwnerCafe(id: j['id'] as String, name: j['name'] as String, logoUrl: j['logoUrl'] as String?, listed: j['listed'] != false);

  @override
  List<Object?> get props => [id, name, logoUrl, listed];
}

class OwnerPost extends Equatable {
  final String id;
  final String kind;
  final String caption;
  final List<DiscoverMedia> media;
  final MusicTrack? music;
  final FeaturedProduct? product;
  final String status; // PUBLISHED | HIDDEN
  final String? hiddenReason; // OWNER | REPORTS
  final DateTime createdAt;
  final int likeCount;
  final int saveCount;
  final int shareCount;
  final int reportCount;

  const OwnerPost({
    required this.id,
    required this.kind,
    required this.caption,
    required this.media,
    this.music,
    this.product,
    required this.status,
    this.hiddenReason,
    required this.createdAt,
    this.likeCount = 0,
    this.saveCount = 0,
    this.shareCount = 0,
    this.reportCount = 0,
  });

  bool get isLive => status == 'PUBLISHED';
  bool get hiddenByReports => hiddenReason == 'REPORTS';
  // CafeOS support checked the reports and removed the post: still REPORTS, with its count reset
  // to 0 (billing-web lib/discover/moderationView.ts).
  bool get removedBySupport => status == 'HIDDEN' && hiddenByReports && reportCount == 0;
  bool get isVideo => kind == 'VIDEO';
  String? get thumbUrl => media.isEmpty ? null : media.first.thumbUrl;

  factory OwnerPost.fromJson(Map<String, dynamic> j) => OwnerPost(
        id: j['id'] as String,
        kind: j['kind'] as String,
        caption: (j['caption'] ?? '') as String,
        media: ((j['media'] as List?) ?? []).map((m) => DiscoverMedia.fromJson(Map<String, dynamic>.from(m as Map))).toList(),
        music: j['music'] is Map ? MusicTrack.fromJson(Map<String, dynamic>.from(j['music'] as Map)) : null,
        product: j['product'] is Map ? FeaturedProduct.fromJson(Map<String, dynamic>.from(j['product'] as Map)) : null,
        status: j['status'] as String,
        hiddenReason: j['hiddenReason'] as String?,
        createdAt: _date(j['createdAt']),
        likeCount: _int(j['likeCount']),
        saveCount: _int(j['saveCount']),
        shareCount: _int(j['shareCount']),
        reportCount: _int(j['reportCount']),
      );

  @override
  List<Object?> get props => [id, kind, caption, media, music, product, status, hiddenReason, createdAt, likeCount, saveCount, shareCount, reportCount];
}

class OwnerOverview {
  final OwnerCafe cafe;
  final CafeRating rating;
  final int postsToday;
  final int postsPerDayLimit;
  final List<OwnerPost> posts;
  final String? nextCursor;

  const OwnerOverview({
    required this.cafe,
    required this.rating,
    required this.postsToday,
    required this.postsPerDayLimit,
    required this.posts,
    this.nextCursor,
  });

  factory OwnerOverview.fromJson(Map<String, dynamic> j) => OwnerOverview(
        cafe: OwnerCafe.fromJson(Map<String, dynamic>.from(j['cafe'] as Map)),
        rating: CafeRating.fromJson(j['rating']),
        postsToday: _int(j['postsToday']),
        postsPerDayLimit: _int(j['postsPerDayLimit']),
        posts: ((j['posts'] as List?) ?? []).map((p) => OwnerPost.fromJson(Map<String, dynamic>.from(p as Map))).toList(),
        nextCursor: j['nextCursor'] as String?,
      );
}

class OwnerProduct extends Equatable {
  final String id;
  final String name;
  final double salePrice;
  final String? imageUrl;
  final String? category;

  const OwnerProduct({required this.id, required this.name, required this.salePrice, this.imageUrl, this.category});

  factory OwnerProduct.fromJson(Map<String, dynamic> j) => OwnerProduct(
        id: j['id'] as String,
        name: j['name'] as String,
        salePrice: _double(j['salePrice']) ?? 0,
        imageUrl: j['imageUrl'] as String?,
        category: j['category'] as String?,
      );

  @override
  List<Object?> get props => [id, name, salePrice, imageUrl, category];
}

/// A one-hour permission to upload one file straight to the cafe's Discover folder.
class UploadTicket {
  final String uploadUrl;
  final Map<String, String> fields;
  final int maxBytes;
  final int? maxDurationSec;

  const UploadTicket({required this.uploadUrl, required this.fields, required this.maxBytes, this.maxDurationSec});

  factory UploadTicket.fromJson(Map<String, dynamic> j) => UploadTicket(
        uploadUrl: j['uploadUrl'] as String,
        fields: (j['fields'] as Map).map((k, v) => MapEntry(k as String, '$v')),
        maxBytes: _int(j['maxBytes']),
        maxDurationSec: (j['maxDurationSec'] as num?)?.toInt(),
      );
}

const reportReasons = <String, String>{
  'SPAM': 'Spam',
  'INAPPROPRIATE': 'Inappropriate or offensive',
  'MISLEADING': 'Misleading or false',
  'OTHER': 'Something else',
};
