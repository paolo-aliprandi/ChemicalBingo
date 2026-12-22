// Pages drops ".html" with a redirect; Google's file verification wants a 200.
const VERIFY = '/googlece9dac65fef73aae.html';

export function onRequest({ request, next }) {
  if (new URL(request.url).pathname === VERIFY) {
    return new Response(`google-site-verification: ${VERIFY.slice(1)}`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  return next();
}
