export function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const client_id = context.env.GITHUB_CLIENT_ID;

  if (!client_id) {
    return new Response("Error: GITHUB_CLIENT_ID is not configured in Cloudflare Pages environment variables.", { status: 500 });
  }

  // Redirect to GitHub OAuth screen
  const redirectUrl = `https://github.com/login/oauth/authorize?client_id=${client_id}&scope=repo,user&redirect_uri=${encodeURIComponent(url.origin + '/api/callback')}`;
  
  return Response.redirect(redirectUrl, 302);
}
