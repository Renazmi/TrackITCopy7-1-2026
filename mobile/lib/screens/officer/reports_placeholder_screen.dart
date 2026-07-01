import 'package:flutter/material.dart';

import '../../widgets/common/trackit_decorations.dart';
import '../../widgets/common/trackit_page_layout.dart';

class ReportsPlaceholderScreen extends StatelessWidget {
  const ReportsPlaceholderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return TrackitPageLayout(
      title: 'Reports',
      subtitle: 'View and manage your submitted reports.',
      heroTrailing: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.15),
          borderRadius: BorderRadius.circular(14),
        ),
        child: const Icon(Icons.description_outlined, color: Colors.white, size: 22),
      ),
      body: TrackitEmptyState(
        icon: Icons.description_outlined,
        title: 'Reports module',
        message:
            'Full report list and editing will arrive in the next mobile phase. Officers can only edit their own reports on the web app today.',
      ),
    );
  }
}
