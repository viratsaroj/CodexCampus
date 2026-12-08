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

  // 1. Check HttpOnly cookie (new sessions set by the backend on login).
  const cookie = request.cookies.get('cc_token');
  if (cookie?.value) return NextResponse.next();

  // 2. Fallback: Accept a Bearer token from the Authorization header
  //    (old localStorage-only sessions that never received a cookie).
  //    If a token is present we let the request through; the API will
  //    validate it and return 401 if it is expired.
  const authHeader = request.headers.get('authorization') ?? '';
  if (authHeader.startsWith('Bearer ') && authHeader.length > 8) {
    return NextResponse.next();
  }

  // No valid session found — redirect to home with ?session=expired so the
  // Navbar can show a one-time re-login prompt instead of silently locking out.
  const url = request.nextUrl.clone();
  url.pathname = '/';
  url.searchParams.set('session', 'expired');
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/explore/:path*', '/dashboard/:path*', '/add-to-vault/:path*', '/admin/:path*', '/department/:path*'],
};
