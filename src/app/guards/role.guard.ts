import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AccessModule } from '../config/role-access.config';
import { AccessControlService } from '../services/access-control.service';

export const roleGuard: CanActivateFn = (route) => {
  const access = inject(AccessControlService);
  const router = inject(Router);
  const module = route.data['accessModule'] as AccessModule | undefined;

  if (!module) {
    return true;
  }

  const role = access.getCurrentRole();
  if (!role) {
    return router.createUrlTree([access.getLoginRouteForModule(module)]);
  }

  if (!access.canAccessModule(module)) {
    return router.createUrlTree([access.getDefaultRoute(role)]);
  }

  return true;
};
