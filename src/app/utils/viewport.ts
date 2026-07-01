/**
 * Minimum viewport width for the admin experience when restriction is enabled.
 * Matches roughly an 18" display at 1680×1050 or 1920×1080 with browser chrome.
 */
export const ADMIN_MIN_VIEWPORT_WIDTH = 1680;

/** Set to true to block admin routes on viewports narrower than ADMIN_MIN_VIEWPORT_WIDTH. */
export const ADMIN_VIEWPORT_RESTRICTION_ENABLED = false;

const UNRESTRICTED_ROUTES = ['/login', '/home', '/vote'];

/** Admin routes require the minimum viewport; student-facing pages do not. */
export function isAdminViewportRestrictedUrl(url: string): boolean {
  const [pathPart, queryPart = ''] = url.split('?');
  const path = (pathPart || '/').replace(/\/+$/, '') || '/';

  // Students open /voting?eventId=…&token=… from a QR code on mobile.
  if (path === '/voting' && /(?:^|&)eventId=/.test(queryPart)) {
    return false;
  }

  return !UNRESTRICTED_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
}
