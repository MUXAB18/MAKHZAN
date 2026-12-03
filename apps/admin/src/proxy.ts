import { ApiClient, ApiError } from '@makhzan/api-client';
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/config/env';
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookies } from '@/lib/session-cookies';

const PUBLIC_PATHS = ['/login', '/forgot-password', '/reset-password'];

/** Redirect within the app; `nextUrl.clone()` keeps the `/admin` basePath that `new URL(path, url)` would drop. */
function redirectTo(request: NextRequest, pathname: string, search = '') {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  return NextResponse.redirect(url);
}

/**
 * Runs before every page: keeps the session fresh (rotates the refresh token once the short-lived
 * access cookie has expired) and sends anonymous visitors to /login. Authorization itself is
 * enforced by the API on every request; this is only routing convenience.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!access && refresh) {
    try {
      const { tokens } = await new ApiClient({
        baseUrl: env.apiUrl,
        timeoutMs: 8_000,
      }).auth.refresh(refresh);
      const cookies = sessionCookies(tokens);
      // Make the new tokens visible to this very request, then persist them in the browser.
      for (const { name, value } of cookies) request.cookies.set(name, value);
      const response = NextResponse.next({ request: { headers: request.headers } });
      for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
      return response;
    } catch (error) {
      // A transient failure (API unreachable) must not destroy a healthy session: keep the cookies
      // and let the page decide. Only an explicit rejection from the API ends the session.
      if (!(error instanceof ApiError)) return NextResponse.next();
      const response = isPublic
        ? NextResponse.next()
        : redirectTo(request, '/login', 'reason=expired');
      response.cookies.delete(ACCESS_COOKIE);
      response.cookies.delete(REFRESH_COOKIE);
      return response;
    }
  }

  if (!access && !isPublic) return redirectTo(request, '/login');
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.webp|robots.txt).*)'],
};
