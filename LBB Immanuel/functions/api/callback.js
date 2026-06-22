export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  
  const client_id = context.env.GITHUB_CLIENT_ID;
  const client_secret = context.env.GITHUB_CLIENT_SECRET;

  if (!code) {
    return new Response("Missing code parameter.", { status: 400 });
  }
  
  if (!client_id || !client_secret) {
    return new Response("Server error: OAuth credentials not configured in Cloudflare Pages environment.", { status: 500 });
  }

  try {
    // Exchange temporary code for access token
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "LBB-Immanuel-CMS"
      },
      body: JSON.stringify({
        client_id,
        client_secret,
        code
      })
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      return renderResponse("error", JSON.stringify({ error: tokenData.error_description || tokenData.error }));
    }

    // Success response formatted for Decap CMS popup window
    const targetPayload = {
      token: tokenData.access_token,
      provider: "github"
    };

    return renderResponse("success", JSON.stringify(targetPayload));

  } catch (err) {
    return renderResponse("error", JSON.stringify({ error: err.message }));
  }
}

function renderResponse(status, content) {
  // Returns HTML that uses postMessage to communicate the token to the parent window
  const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="utf-8">
      <title>Mengautentikasi...</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100vh;
          margin: 0;
          background: #f1f5f9;
          color: #334155;
          text-align: center;
        }
        .container {
          background: white;
          padding: 2rem;
          border-radius: 8px;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
        }
        h2 { margin-top: 0; color: #0f172a; }
        .spinner {
          border: 4px solid #e2e8f0;
          border-top: 4px solid #2563eb;
          border-radius: 50%;
          width: 40px;
          height: 40px;
          animation: spin 1s linear infinite;
          margin: 1.5rem auto;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h2>${status === 'success' ? 'Autentikasi Berhasil!' : 'Autentikasi Gagal'}</h2>
        <div class="spinner"></div>
        <p>${status === 'success' ? 'Menghubungkan ke dashboard admin...' : 'Terjadi kesalahan saat masuk.'}</p>
      </div>
      <script>
        (function() {
          const status = "${status}";
          const content = ${JSON.stringify(content)};
          
          function receiveMessage(e) {
            // Send token to opener window
            window.opener.postMessage("authorization:github:" + status + ":" + content, window.location.origin);
          }
          
          receiveMessage();
        })();
      </script>
    </body>
    </html>
  `;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8"
    }
  });
}
