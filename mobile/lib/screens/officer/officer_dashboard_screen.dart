import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../models/event_item.dart';
import '../../models/report.dart';
import '../../services/app_state.dart';
import '../../widgets/common/trackit_decorations.dart';
import '../../widgets/common/trackit_event_tile.dart';
import '../../widgets/common/trackit_page_layout.dart';
import '../../widgets/common/trackit_scaffold.dart';

class OfficerDashboardScreen extends StatelessWidget {
  const OfficerDashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final data = app.dashboard.buildOfficerDashboard();

    if (data == null) {
      return TrackitPageLayout(
        title: 'Dashboard',
        subtitle: 'Loading your officer dashboard…',
        showHero: false,
        topPadding: 8,
        body: TrackitEmptyState(
          icon: Icons.error_outline_rounded,
          title: 'Could not load dashboard',
          message:
              'Your session is active as ${app.roles.displayName}, but officer profile data is still loading. Pull down to refresh or log in again.',
        ),
        onRefresh: () async {
          await app.auth.initialize();
          app.notifyAuthChanged();
        },
      );
    }

    final metrics = data.metrics;

    return TrackitPageLayout(
      title: 'Dashboard',
      subtitle: '',
      showHero: false,
      topPadding: 8,
      onRefresh: () => app.refreshDashboards(),
      body: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(child: TrackitSectionHeader(title: 'Campus events')),
              TextButton(
                onPressed: () => context.go('/officer/events'),
                child: const Text('View all'),
              ),
            ],
          ),
          if (data.campusEvents.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Text('No scheduled events.', style: Theme.of(context).textTheme.bodyMedium),
            )
          else
            ...data.campusEvents.map((event) {
              final status = app.events.effectiveStatus(event);
              final badge = switch (status) {
                EventStatus.current => 'Ongoing',
                EventStatus.upcoming => 'Upcoming',
                EventStatus.previous => 'Ended',
              };
              final color = switch (status) {
                EventStatus.current => AppTheme.green,
                EventStatus.upcoming => AppTheme.blue,
                EventStatus.previous => AppTheme.textMuted,
              };
              return TrackitEventTile(event: event, badgeLabel: badge, badgeColor: color);
            }),
          const TrackitSectionHeader(title: 'Campus snapshot'),
          TrackitSurfaceCard(
            child: Column(
              children: [
                _snapshotRow(context, 'Registered organizations', '${metrics.organizationsCount}'),
                _snapshotRow(context, 'Active org officers', '${metrics.totalOfficers}'),
                _snapshotRow(context, 'Student check-ins today', '${metrics.checkInsToday}'),
                _snapshotRow(context, 'Messages on record', '${metrics.messagesCount}'),
              ],
            ),
          ),
          if (data.eventsToday.isNotEmpty) ...[
            const SizedBox(height: 8),
            TrackitSurfaceCard(
              accentColor: AppTheme.blue,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    "Today's schedule",
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                  ),
                  const SizedBox(height: 10),
                  ...data.eventsToday.map(
                    (ev) => Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Text(
                        ev.whenTime.isEmpty
                            ? ev.title
                            : '${ev.title} · ${_formatTime(ev.whenTime)}',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 13),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          Row(
            children: [
              const Expanded(child: TrackitSectionHeader(title: 'Recent reports')),
              TextButton(
                onPressed: () => context.go('/officer/reports'),
                child: const Text('View all'),
              ),
            ],
          ),
          if (data.recentReports.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text('No reports yet.', style: Theme.of(context).textTheme.bodyMedium),
            )
          else
            TrackitSurfaceCard(
              child: Column(
                children: data.recentReports.map((r) => _reportRow(context, r)).toList(),
              ),
            ),
        ],
      ),
    );
  }

  Widget _snapshotRow(BuildContext context, String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 13)),
          ),
          Text(
            value,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontSize: 16),
          ),
        ],
      ),
    );
  }

  Widget _reportRow(BuildContext context, Report report) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(report.title, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontSize: 14)),
          const SizedBox(height: 4),
          Text(
            '${report.officerName} · ${DateFormat.MMMd().format(DateTime.fromMillisecondsSinceEpoch(report.createdAt))}',
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }

  String _formatTime(String timeStr) {
    final parts = timeStr.split(':');
    if (parts.length < 2) return timeStr;
    final date = DateTime(1970, 1, 1, int.parse(parts[0]), int.parse(parts[1]));
    return DateFormat.jm().format(date);
  }
}
