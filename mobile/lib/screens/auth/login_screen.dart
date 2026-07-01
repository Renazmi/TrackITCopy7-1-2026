import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../models/trackit_role.dart';
import '../../services/app_state.dart';
import '../../utils/trackit_responsive.dart';
import '../../widgets/auth/login_auth_field.dart';
import '../../widgets/auth/splash_login_background.dart';
import '../../widgets/auth/trackit_splash_logo_animation.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> with TickerProviderStateMixin {
  static const _sequenceDuration = Duration(milliseconds: 5800);
  static const _loadingPhaseEnd = 2000 / 5800;
  static const _logoShiftEnd = _loadingPhaseEnd + 0.14;
  static const _wordmarkStart = _loadingPhaseEnd + 0.05;
  static const _wordmarkEnd = _loadingPhaseEnd + 0.26;

  final _loginIdController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;
  bool _loading = false;
  String? _error;

  late final AnimationController _sequenceController;
  late final AnimationController _ringController;
  late final Animation<double> _logoAppear;
  late final Animation<double> _logoShift;
  late final Animation<double> _wordmarkSlide;
  late final Animation<double> _ringFade;
  late final Animation<double> _headerLift;
  late final Animation<double> _backgroundReveal;
  late final Animation<double> _subtitleReveal;
  late final Animation<double> _formReveal;

  @override
  void initState() {
    super.initState();
    SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light);

    _sequenceController = AnimationController(
      vsync: this,
      duration: _sequenceDuration,
    );

    _ringController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 750),
    )..repeat();

    // 1. Diamond fades in while the red ring spins (~2 s).
    _logoAppear = CurvedAnimation(
      parent: _sequenceController,
      curve: const Interval(0.0, 0.10, curve: Curves.easeOutCubic),
    );

    _ringFade = Tween<double>(begin: 1, end: 0).animate(
      CurvedAnimation(
        parent: _sequenceController,
        curve: Interval(_loadingPhaseEnd - 0.07, _loadingPhaseEnd, curve: Curves.easeInOut),
      ),
    );

    // 2. Loading done — logo eases into place on the left.
    _logoShift = CurvedAnimation(
      parent: _sequenceController,
      curve: Interval(_loadingPhaseEnd, _logoShiftEnd, curve: Curves.easeInOutCubic),
    );

    // 3. TrackIT reveals smoothly while the row recenters.
    _wordmarkSlide = CurvedAnimation(
      parent: _sequenceController,
      curve: Interval(_wordmarkStart, _wordmarkEnd, curve: Curves.easeOutCubic),
    );

    // 4. Combined mark lifts up — login UI reveals.
    _headerLift = CurvedAnimation(
      parent: _sequenceController,
      curve: const Interval(0.60, 0.80, curve: Curves.easeInOutCubic),
    );

    // Gradient + bottom circle rise slowly from below as login UI appears.
    _backgroundReveal = CurvedAnimation(
      parent: _sequenceController,
      curve: const Interval(0.58, 1.0, curve: Curves.easeInOutCubic),
    );

    _subtitleReveal = CurvedAnimation(
      parent: _sequenceController,
      curve: const Interval(0.72, 0.88, curve: Curves.easeOutCubic),
    );

    _formReveal = CurvedAnimation(
      parent: _sequenceController,
      curve: const Interval(0.78, 1.0, curve: Curves.easeOutCubic),
    );

    _sequenceController.addListener(_syncLoadingRing);
    _sequenceController.forward();
  }

  void _syncLoadingRing() {
    if (_sequenceController.value >= _loadingPhaseEnd && _ringController.isAnimating) {
      _ringController.stop();
    } else if (_sequenceController.value < _loadingPhaseEnd && !_ringController.isAnimating) {
      _ringController.repeat();
    }
  }

  @override
  void dispose() {
    _sequenceController.dispose();
    _ringController.dispose();
    _loginIdController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  TrackitRole _resolveRole(String loginId) {
    return loginId.contains('@') ? TrackitRole.officer : TrackitRole.student;
  }

  Future<void> _submit(AppState app) async {
    setState(() {
      _loading = true;
      _error = null;
    });

    final loginId = _loginIdController.text.trim();
    final password = _passwordController.text;
    final role = _resolveRole(loginId);

    if (loginId.isEmpty || password.isEmpty) {
      setState(() {
        _loading = false;
        _error = 'Enter your credentials to continue.';
      });
      return;
    }

    if (role == TrackitRole.student) {
      final result = await app.auth.loginStudent(loginId, password);
      if (!mounted) return;
      if (result.needsProfileCompletion) {
        setState(() {
          _loading = false;
          _error =
              'Profile completion is required. Please finish your profile on the web app first.';
        });
        return;
      }
      if (!result.isSuccess) {
        setState(() {
          _loading = false;
          _error = result.error;
        });
        return;
      }
      app.notifyAuthChanged();
      context.go('/student/dashboard');
    } else {
      final result = await app.auth.loginOfficer(loginId, password);
      if (!mounted) return;
      if (!result.isSuccess) {
        setState(() {
          _loading = false;
          _error = result.error;
        });
        return;
      }
      app.notifyAuthChanged();
      context.go('/officer/dashboard');
    }

    if (mounted) setState(() => _loading = false);
  }

  void _showForgotPasswordHint() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppTheme.loginFieldBg,
        content: const Text(
          'Contact your organization admin to reset your password.',
          style: TextStyle(color: Colors.white),
        ),
      ),
    );
  }

  void _showSignUpHint() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppTheme.loginFieldBg,
        content: const Text(
          'Account registration is handled by your organization admin.',
          style: TextStyle(color: Colors.white),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final layout = context.layout;
    final viewPadding = layout.viewPadding;
    final topInset = viewPadding.top;
    final bottomInset = viewPadding.bottom;
    final horizontalPad = layout.loginHorizontalPadding;
    final fieldGap = layout.isShortHeight ? 14.0 : 20.0;
    final buttonHeight = layout.loginButtonHeight;

    return Scaffold(
      backgroundColor: Colors.transparent,
      resizeToAvoidBottomInset: true,
      body: AnimatedBuilder(
        animation: _sequenceController,
        builder: (context, _) {
          return SplashLoginBackground(
            glowReveal: _backgroundReveal.value,
            child: LayoutBuilder(
              builder: (context, constraints) {
                final height = constraints.maxHeight;

                final splashLogoSize = layout.scaled(96);
                final headerLogoSize = lerpDouble(splashLogoSize, layout.scaled(58), _headerLift.value)!;
                final wordmarkSize = lerpDouble(layout.scaled(38), layout.scaled(31), _headerLift.value)!;

                // Vertically center the logo during splash (include ring overflow); lift to header when login reveals.
                final splashBlockHeight = splashLogoSize * 1.46;
                final splashTop = (height - splashBlockHeight) / 2;
                final finalTop = topInset + (layout.isShortHeight ? 44 : 54);
                final headerTop = lerpDouble(splashTop, finalTop, _headerLift.value)!;

                final showRing = _sequenceController.value < _loadingPhaseEnd;
                final ringOpacity = showRing ? _ringFade.value : 0.0;
                final headerBlockHeight = headerLogoSize + (layout.isShortHeight ? 48 : 56);
                final formTop = finalTop + headerBlockHeight + 8;

                return Stack(
                  children: [
                    Positioned(
                      left: 0,
                      right: 0,
                      top: headerTop,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Center(
                            child: TrackitSplashLogoAnimation(
                              logoSize: headerLogoSize,
                              wordmarkSize: wordmarkSize,
                              logoAppear: _logoAppear.value,
                              logoShift: _logoShift.value,
                              wordmarkSlide: _wordmarkSlide.value,
                              ringOpacity: ringOpacity,
                              ringRotation: _ringController,
                            ),
                          ),
                          Opacity(
                            opacity: _subtitleReveal.value,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                const SizedBox(height: 16),
                                Container(
                                  width: 40,
                                  height: 2,
                                  decoration: BoxDecoration(
                                    color: AppTheme.loginRed,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  'Sign in to continue',
                                  style: TextStyle(
                                    color: Colors.white.withValues(alpha: 0.50),
                                    fontSize: 14,
                                    fontWeight: FontWeight.w400,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (_formReveal.value > 0)
                      Positioned.fill(
                        child: Opacity(
                          opacity: _formReveal.value,
                          child: Transform.translate(
                            offset: Offset(0, 28 * (1 - _formReveal.value)),
                            child: SingleChildScrollView(
                              padding: EdgeInsets.fromLTRB(
                                horizontalPad,
                                formTop,
                                horizontalPad,
                                24 + bottomInset + layout.viewInsets.bottom,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  LoginAuthField(
                                    label: 'Email or Username',
                                    controller: _loginIdController,
                                    hint: 'Enter your email or username',
                                    prefixIcon: Icons.person_outline_rounded,
                                    keyboardType: TextInputType.text,
                                    textInputAction: TextInputAction.next,
                                  ),
                                  SizedBox(height: fieldGap),
                                  LoginAuthField(
                                    label: 'Password',
                                    controller: _passwordController,
                                    hint: 'Enter your password',
                                    prefixIcon: Icons.lock_outline_rounded,
                                    obscureText: _obscurePassword,
                                    textInputAction: TextInputAction.done,
                                    suffix: IconButton(
                                      onPressed: () =>
                                          setState(() => _obscurePassword = !_obscurePassword),
                                      icon: Icon(
                                        _obscurePassword
                                            ? Icons.visibility_outlined
                                            : Icons.visibility_off_outlined,
                                        size: 21,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Align(
                                    alignment: Alignment.centerRight,
                                    child: TextButton(
                                      onPressed: _showForgotPasswordHint,
                                      style: TextButton.styleFrom(
                                        foregroundColor: Colors.white.withValues(alpha: 0.65),
                                        padding: EdgeInsets.zero,
                                        minimumSize: Size.zero,
                                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                      ),
                                      child: const Text(
                                        'Forgot Password?',
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w400,
                                        ),
                                      ),
                                    ),
                                  ),
                                  if (_error != null) ...[
                                    const SizedBox(height: 12),
                                    Text(
                                      _error!,
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: AppTheme.loginRed.withValues(alpha: 0.95),
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ],
                                  SizedBox(height: layout.isShortHeight ? 18 : 24),
                                  SizedBox(
                                    height: buttonHeight,
                                    child: ElevatedButton(
                                      onPressed: _loading ? null : () => _submit(app),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: AppTheme.loginRed,
                                        foregroundColor: Colors.white,
                                        disabledBackgroundColor:
                                            AppTheme.loginRed.withValues(alpha: 0.45),
                                        elevation: 0,
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(12),
                                        ),
                                      ),
                                      child: _loading
                                          ? const SizedBox(
                                              width: 22,
                                              height: 22,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                                color: Colors.white,
                                              ),
                                            )
                                          : const Text(
                                              'LOGIN',
                                              style: TextStyle(
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 1.2,
                                                fontSize: 15,
                                              ),
                                            ),
                                    ),
                                  ),
                                  const SizedBox(height: 32),
                                  Center(
                                    child: Wrap(
                                      alignment: WrapAlignment.center,
                                      crossAxisAlignment: WrapCrossAlignment.center,
                                      children: [
                                        Text(
                                          "Don't have an account? ",
                                          style: TextStyle(
                                            color: Colors.white.withValues(alpha: 0.50),
                                            fontSize: 14,
                                            fontWeight: FontWeight.w400,
                                          ),
                                        ),
                                        GestureDetector(
                                          onTap: _showSignUpHint,
                                          child: const Text(
                                            'Sign up',
                                            style: TextStyle(
                                              color: AppTheme.loginRed,
                                              fontWeight: FontWeight.w600,
                                              fontSize: 14,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          );
        },
      ),
    );
  }
}
