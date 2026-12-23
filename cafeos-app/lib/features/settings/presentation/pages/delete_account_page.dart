import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/app_constants.dart';
import '../../../../shared/utils/launch_external_url.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/app_toast.dart';
import '../../../authentication/presentation/cubit/auth_cubit.dart';
import '../../../authentication/presentation/cubit/auth_state.dart';

/// In-app account deletion, which Google Play requires for any app that lets people sign up.
/// The backend (DELETE /api/mobile/customer/profile) re-checks the password, deletes the account,
/// its saved addresses, favourites and notifications, and unlinks orders the cafes keep. The
/// website's /delete-account page explains the same thing for people without the app.
class DeleteAccountPage extends StatefulWidget {
  const DeleteAccountPage({super.key});

  @override
  State<DeleteAccountPage> createState() => _DeleteAccountPageState();
}

class _DeleteAccountPageState extends State<DeleteAccountPage> {
  final _formKey = GlobalKey<FormState>();
  final _passwordController = TextEditingController();
  bool _obscure = true;
  bool _confirmed = false;
  bool _isDeleting = false;

  @override
  void dispose() {
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    if (_isDeleting || !_confirmed || !(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _isDeleting = true);
    final failure = await context.read<AuthCubit>().deleteAccount(_passwordController.text);
    if (!mounted) return;
    if (failure != null) {
      setState(() => _isDeleting = false);
      AppToast.error(context, failure.message);
      return;
    }
    AppToast.success(context, 'Your account has been deleted');
    context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isLoggedIn = context.select<AuthCubit, bool>((cubit) => cubit.state.status == AuthStatus.authenticated);

    return Scaffold(
      appBar: AppBar(title: const Text('Delete Account')),
      body: !isLoggedIn && !_isDeleting
          ? _SignedOutMessage(theme: theme)
          : SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.error.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.error.withValues(alpha: 0.25)),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(Icons.warning_amber_rounded, color: AppColors.error),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              'This permanently deletes your CafeOS account. It can\'t be undone.',
                              style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text('What is deleted', style: theme.textTheme.titleMedium),
                    const SizedBox(height: 8),
                    const _Bullet('Your name, email, phone number and password'),
                    const _Bullet('Your saved addresses and favourite cafes'),
                    const _Bullet('Your notifications'),
                    const SizedBox(height: 16),
                    Text('What the cafes keep', style: theme.textTheme.titleMedium),
                    const SizedBox(height: 8),
                    const _Bullet(
                      'Cafes you ordered from keep their own record of those orders and bills for their tax and '
                      'accounting records. They will no longer be linked to you in the app.',
                    ),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton(
                        style: TextButton.styleFrom(padding: EdgeInsets.zero),
                        onPressed: () => launchExternalUrl(context, AppConstants.deleteAccountInfoUri),
                        child: const Text('Read more about account deletion'),
                      ),
                    ),
                    const SizedBox(height: 12),
                    AppTextField(
                      controller: _passwordController,
                      label: 'Enter your password to confirm',
                      obscureText: _obscure,
                      prefixIcon: Icons.lock_outline_rounded,
                      suffixIcon: IconButton(
                        icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20),
                        onPressed: () => setState(() => _obscure = !_obscure),
                      ),
                      validator: (v) => (v == null || v.isEmpty) ? 'Enter your password' : null,
                    ),
                    const SizedBox(height: 8),
                    CheckboxListTile(
                      value: _confirmed,
                      onChanged: _isDeleting ? null : (v) => setState(() => _confirmed = v ?? false),
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                      title: const Text('I understand my account will be permanently deleted'),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      height: 52,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.error,
                          foregroundColor: Colors.white,
                          disabledBackgroundColor: AppColors.error.withValues(alpha: 0.4),
                          disabledForegroundColor: Colors.white,
                        ),
                        onPressed: (_confirmed && !_isDeleting) ? _delete : null,
                        icon: _isDeleting
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Icon(Icons.delete_forever_rounded),
                        label: const Text('Delete my account'),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Center(
                      child: TextButton(
                        onPressed: _isDeleting ? null : () => context.pop(),
                        child: const Text('Cancel'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}

class _Bullet extends StatelessWidget {
  final String text;
  const _Bullet(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(padding: EdgeInsets.only(top: 7, right: 10), child: Icon(Icons.circle, size: 6)),
          Expanded(child: Text(text, style: Theme.of(context).textTheme.bodyMedium)),
        ],
      ),
    );
  }
}

class _SignedOutMessage extends StatelessWidget {
  final ThemeData theme;
  const _SignedOutMessage({required this.theme});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.lock_outline_rounded, size: 48, color: theme.textTheme.bodySmall?.color),
            const SizedBox(height: 16),
            Text('Sign in to delete your account', style: theme.textTheme.titleMedium, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: () => context.push('/login'), child: const Text('Sign In')),
          ],
        ),
      ),
    );
  }
}
