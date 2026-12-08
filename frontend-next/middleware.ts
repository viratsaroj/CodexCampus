// ================================================================
// CodexCampus — Next.js Middleware
// Protects /explore, /dashboard, /add-to-vault, /admin
// Routes unauthenticated users to / with a ?auth=1 hint
// (which causes the layout to open the LoginModal).
// ================================================================
import { NextRequest, NextResponse } from 'next/server';

const PROTECTED = ['/explore', '/dashboard', '/add-to-vault', '/admin'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  // Check HttpOnly cookie (new sessions) or fall through to client-side check.
  // Note: JWT is in httpOnly cookie named cc_token set by the backend on login.
  const cookie = request.cookies.get('cc_token');
  if (!cookie?.value) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.searchParams.set('auth', '1');
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/explore/:path*', '/dashboard/:path*', '/add-to-vault/:path*', '/admin/:path*'],
};
