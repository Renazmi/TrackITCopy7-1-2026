import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../models/trackit_role.dart';
import '../../services/app_state.dart';
import '../../widgets/common/trackit_decorations.dart';
import '../../widgets/common/trackit_page_layout.dart';
import '../../widgets/common/trackit_scaffold.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final role = app.roles.currentRole;

    String name = app.roles.displayName;
    String subtitle = app.roles.roleLabel;
    final lines = <String>[];

    if (role == TrackitRole.student) {
      final student = app.auth.currentStudent;
      if (student != null) {
        lines.addAll([
          'Student ID: ${student.studentId}',
          'Gmail: ${student.gmail}',
          'Phone: ${student.phone}',
        ]);
      }
    } else if (role == TrackitRole.officer) {
      final officer = app.auth.currentOfficer;
      if (officer != null) {
        final org = app.organizations.getById(officer.organizationId);
        lines.addAll([
          'Email: ${officer.email}',
          'Position: ${officer.position}',
          'Organization: ${org?.name ?? '—'}',
          if (officer.phone != null) 'Phone: ${officer.phone}',
        ]);
      }
    }

    return TrackitPageLayout(
      title: 'Settings',
      subtitle: '',
      showHero: false,
      topPadding: 8,
      body: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const TrackitSectionHeader(title: 'Account'),
          TrackitProfileCard(
            name: name,
            subtitle: subtitle,
            roleLabel: subtitle,
          ),
          TrackitInfoCard(title: 'Details', lines: lines),
          const TrackitSectionHeader(title: 'Preferences'),
          TrackitAppearanceCard(
            isDarkMode: app.isDarkMode,
            onChanged: app.setDarkMode,
          ),
          const SizedBox(height: 4),
          TrackitLogoutCard(
            onLogout: () async {
              await app.auth.logout();
              app.notifyAuthChanged();
              if (context.mounted) context.go('/login');
            },
          ),
        ],
      ),
    );
  }
}

class TrackitAppearanceCard extends StatelessWidget {
  const TrackitAppearanceCard({
    super.key,
    required this.isDarkMode,
    required this.onChanged,
  });

  final bool isDarkMode;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return TrackitSurfaceCard(
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  Colors.black.withValues(alpha: isDarkMode ? 0.5 : 0.08),
                  const Color(0xFFC62828).withValues(alpha: isDarkMode ? 0.45 : 0.12),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              isDarkMode ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
              color: isDarkMode ? Colors.white : const Color(0xFFC62828),
              size: 22,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Dark mode', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 2),
                Text(
                  isDarkMode ? 'Black & red gradient theme' : 'Light theme',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
            ),
          ),
          Switch.adaptive(
            value: isDarkMode,
            activeTrackColor: const Color(0xFFC62828).withValues(alpha: 0.55),
            activeThumbColor: const Color(0xFFC62828),
            onChanged: onChanged,
          ),
        ],
      ),
    );
  }
}

class TrackitLogoutCard extends StatelessWidget {
  const TrackitLogoutCard({super.key, required this.onLogout});

  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    return TrackitSurfaceCard(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onLogout,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AppTheme.red.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.logout_rounded, color: AppTheme.red, size: 22),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Log out', style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 2),
                      Text(
                        'Sign out of your TrackIT account',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: Theme.of(context).hintColor),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
