import 'dart:convert';
import 'dart:io';
import 'package:cafeos_app/features/discover/data/discover_models.dart';
import 'package:cafeos_app/features/discover/presentation/widgets/discover_common.dart';
import 'package:flutter_test/flutter_test.dart';

// The fixture is a real /api/mobile/discover/feed post from a local test server (hosts replaced).
Map<String, dynamic> videoPostJson() => jsonDecode(File('test/fixtures/discover_video_post.json').readAsStringSync()) as Map<String, dynamic>;

void main() {
  group('DiscoverPost.fromJson', () {
    test('parses a video post with music, a featured item and the cafe rating', () {
      final post = DiscoverPost.fromJson(videoPostJson());
      expect(post.isVideo, isTrue);
      expect(post.media, hasLength(1));
      expect(post.media.first.isVideo, isTrue);
      expect(post.media.first.url, contains('.mp4'));
      expect(post.media.first.posterUrl, isNotNull);
      expect(post.media.first.durationSec, greaterThan(0));
      expect(post.music?.id, 'morning-brew');
      expect(post.music?.artist, 'CafeOS Music');
      expect(post.product?.name, 'Cafe Latte');
      expect(post.product?.salePrice, 180);
      expect(post.cafe.name, 'Saffron Sips Cafe');
      expect(post.cafeRating.average, 4.5);
      expect(post.cafeRating.count, 2);
      expect(post.shareUrl, 'https://example.test/s/saffron-sips');
    });

    test('a post without music, item or rating still parses', () {
      final json = videoPostJson()
        ..['music'] = null
        ..['product'] = null;
      (json['cafe'] as Map)['rating'] = {'average': null, 'count': 0};
      final post = DiscoverPost.fromJson(json);
      expect(post.music, isNull);
      expect(post.product, isNull);
      expect(post.cafeRating.average, isNull);
      expect(ratingLabel(post.cafeRating.average), isNull);
    });

    test('copyWith changes only the counters asked for', () {
      final post = DiscoverPost.fromJson(videoPostJson());
      final liked = post.copyWith(likedByMe: true, likeCount: post.likeCount + 1);
      expect(liked.likedByMe, isTrue);
      expect(liked.likeCount, post.likeCount + 1);
      expect(liked.savedByMe, post.savedByMe);
      expect(liked.caption, post.caption);
      expect(liked.cafe.id, post.cafe.id);
    });

    test('media without a size is treated as portrait', () {
      final m = DiscoverMedia.fromJson({'type': 'image', 'url': 'https://example.test/a.jpg'});
      expect(m.isVideo, isFalse);
      expect(m.thumbUrl, 'https://example.test/a.jpg');
      expect(m.aspectRatio, closeTo(9 / 16, 0.0001));
    });
  });

  group('ratings and reviews', () {
    test('rating breakdown reads string keys from JSON', () {
      final r = RatingBreakdown.fromJson({
        'average': 4.3,
        'count': 3,
        'distribution': {'1': 0, '2': 0, '3': 0, '4': 2, '5': 1},
      });
      expect(r.average, 4.3);
      expect(r.distribution[4], 2);
      expect(r.distribution[5], 1);
      expect(r.distribution[1], 0);
      expect(r.summary.count, 3);
    });

    test('review flags', () {
      final r = CafeReview.fromJson({
        'id': 'r1',
        'rating': 4,
        'comment': 'Nice',
        'authorName': 'Ananya S.',
        'orderedHere': true,
        'isMine': true,
        'createdAt': '2026-12-20T10:00:00.000Z',
        'edited': true,
        'status': 'HIDDEN',
      });
      expect(r.isHidden, isTrue);
      expect(r.orderedHere, isTrue);
      expect(r.isMine, isTrue);
      expect(r.edited, isTrue);
    });
  });

  group('owner', () {
    test('owner post status helpers', () {
      final p = OwnerPost.fromJson({
        'id': 'p1',
        'kind': 'PHOTO',
        'caption': '',
        'media': [
          {'type': 'image', 'url': 'https://example.test/1.jpg', 'thumbUrl': 'https://example.test/1t.jpg'},
        ],
        'status': 'HIDDEN',
        'hiddenReason': 'REPORTS',
        'createdAt': '2026-12-20T10:00:00.000Z',
        'likeCount': 3,
        'reportCount': 3,
      });
      expect(p.isLive, isFalse);
      expect(p.hiddenByReports, isTrue);
      expect(p.thumbUrl, 'https://example.test/1t.jpg');
    });

    test('upload ticket keeps fields as strings', () {
      final t = UploadTicket.fromJson({
        'uploadUrl': 'https://api.example.test/v1_1/x/image/upload',
        'fields': {'timestamp': 1798134961, 'folder': 'discover/t1', 'signature': 'abc'},
        'maxBytes': 10485760,
        'maxDurationSec': null,
      });
      expect(t.fields['timestamp'], '1798134961');
      expect(t.maxBytes, 10485760);
      expect(t.maxDurationSec, isNull);
    });
  });

  group('formatting', () {
    test('compact counts', () {
      expect(compactCount(0), '0');
      expect(compactCount(999), '999');
      expect(compactCount(1000), '1K');
      expect(compactCount(1250), '1.3K');
      expect(compactCount(125000), '125K');
      expect(compactCount(2000000), '2M');
    });

    test('time ago', () {
      final now = DateTime(2026, 12, 24, 12);
      expect(timeAgo(now.subtract(const Duration(seconds: 20)), now: now), 'just now');
      expect(timeAgo(now.subtract(const Duration(minutes: 5)), now: now), '5m');
      expect(timeAgo(now.subtract(const Duration(hours: 3)), now: now), '3h');
      expect(timeAgo(now.subtract(const Duration(days: 2)), now: now), '2d');
      expect(timeAgo(now.subtract(const Duration(days: 14)), now: now), '2w');
      expect(timeAgo(DateTime(2026, 6, 1), now: now), '1 Jun 2026');
    });
  });
}
