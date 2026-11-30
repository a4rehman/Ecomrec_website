import { NextResponse } from 'next/server';

export function middleware(request: Request) {
  const accept = request.headers.get('accept') ?? '';
  if (accept.includes('text/markdown')) {
    // Serve the static Markdown homepage when an agent prefers markdown
    const url = new URL('/index.md', request.url);
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  // Apply to the root path only
  matcher: '/',
};
