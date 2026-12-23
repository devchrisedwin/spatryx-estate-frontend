import { handleShareRequest } from './src/lib/shareMiddleware';

export const config = {
  runtime: 'nodejs',
  matcher: [
    '/',
    '/services',
    '/services/:slug',
    '/listings/:slug',
    '/properties/:slug',
    '/help',
    '/privacy',
    '/terms',
    '/login',
    '/register',
    '/verify-otp',
    '/payment/return',
    '/account/requests',
  ],
};

export default function middleware(request: Request): Promise<Response> {
  return handleShareRequest(request);
}
