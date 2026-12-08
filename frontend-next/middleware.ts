// ================================================================
// CodexCampus — Next.js Middleware
// Protects /explore, /dashboard, /add-to-vault, /admin, /department
// Routes unauthenticated users to / with a ?auth=1 hint
// (which causes the layout to open the LoginModal).
// ================================================================
import { NextRequest, NextResponse } from 'next/server';

const PROTECTED = ['/explore', '/dashboard', '/add-to-vault', '/admin', '/department'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  // 1. Check HttpOnly cookie set by the backend on login.
  const cookie = request.cookies.get('cc_token');
  if (cookie?.value) return NextResponse.next();

  // 2. Check the readable access cookie written by the auth store (client-side).
  //    This covers the common case where the backend HttpOnly cookie was lost
  //    (e.g. cross-origin SameSite restrictions) but the user is still logged in.
  const accessCookie = request.cookies.get('cc_access');
  if (accessCookie?.value) return NextResponse.next();

  // 3. Fallback: Accept a Bearer token from the Authorization header.
  const authHeader = request.headers.get('authorization') ?? '';
  if (authHeader.startsWith('Bearer ') && authHeader.length > 8) {
    return NextResponse.next();
  }

  // No valid session found — redirect to home with ?session=expired so the
  // Navbar can open the login modal with a one-time notice.
  const url = request.nextUrl.clone();
  url.pathname = '/';
  url.searchParams.set('session', 'expired');
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/explore/:path*', '/dashboard/:path*', '/add-to-vault/:path*', '/admin/:path*', '/department/:path*'],
};
