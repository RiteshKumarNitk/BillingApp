import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/service_locator.dart';
import '../../../../shared/widgets/app_state_views.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../authentication/presentation/cubit/auth_cubit.dart';
import '../../../cafes/domain/entities/cafe.dart';
import '../../data/discover_api.dart';
import '../../data/discover_models.dart';
import '../widgets/discover_common.dart';

/// Every published review of one cafe, newest first.
class CafeReviewsPage extends StatefulWidget {
  final String tenantId;
  final Cafe? cafe;
  const CafeReviewsPage({super.key, required this.tenantId, this.cafe});

  @override
  State<CafeReviewsPage> createState() => _CafeReviewsPageState();
}

class _CafeReviewsPageState extends State<CafeReviewsPage> {
  final _api = sl<DiscoverApi>();
  final List<CafeReview> _reviews = [];
  RatingBreakdown? _rating;
  String? _cursor;
  bool _loading = true;
  bool _loadingMore = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final profile = await _api.cafeProfile(widget.tenantId);
    final page = await _api.reviews(widget.tenantId);
    if (!mounted) return;
    setState(() {
      _loading = false;
      profile.match((f) => _error = f.message, (p) => _rating = p.rating);
      page.match((f) => _error ??= f.message, (p) {
        _reviews
          ..clear()
          ..addAll(p.items);
        _cursor = p.nextCursor;
      });
    });
  }

  Future<void> _more() async {
    if (_loadingMore || _cursor == null) return;
    setState(() => _loadingMore = true);
    final page = await _api.reviews(widget.tenantId, cursor: _cursor);
    if (!mounted) return;
    setState(() {
      _loadingMore = false;
      page.match((_) {}, (p) {
        final seen = _reviews.map((r) => r.id).toSet();
        _reviews.addAll(p.items.where((r) => !seen.contains(r.id)));
        _cursor = p.nextCursor;
      });
    });
  }

  Future<void> _report(CafeReview review) async {
    if (!context.read<AuthCubit>().state.isLoggedIn) {
      await showSignInPrompt(context, reason: 'Sign in to report a review.');
      return;
    }
    final picked = await showReportSheet(context, what: 'review');
    if (picked == null || !mounted) return;
    final result = await _api.reportReview(review.id, picked.$1, picked.$2);
    if (!mounted) return;
    result.match((f) => AppToast.error(context, f.message), (_) => AppToast.success(context, 'Thanks. Our team will take a look.'));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.cafe == null ? 'Reviews' : 'Reviews of ${widget.cafe!.name}')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null && _reviews.isEmpty
              ? ErrorStateView(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: NotificationListener<ScrollNotification>(
                    onNotification: (n) {
                      if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) _more();
                      return false;
                    },
                    child: ListView.separated(
                      padding: const EdgeInsets.fromLTRB(20, 16, 12, 24),
                      itemCount: _reviews.length + 2,
                      separatorBuilder: (_, i) => i == 0 ? const SizedBox(height: 12) : const Divider(height: 1),
                      itemBuilder: (context, i) {
                        if (i == 0) return _rating == null ? const SizedBox.shrink() : RatingBreakdownView(rating: _rating!);
                        if (i == _reviews.length + 1) {
                          return _loadingMore ? const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator())) : const SizedBox(height: 8);
                        }
                        final review = _reviews[i - 1];
                        return ReviewTile(
                          review: review,
                          trailing: review.isMine
                              ? null
                              : IconButton(tooltip: 'Report review', onPressed: () => _report(review), icon: const Icon(Icons.flag_outlined, size: 20)),
                        );
                      },
                    ),
                  ),
                ),
    );
  }
}
