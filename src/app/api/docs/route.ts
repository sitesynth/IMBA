// Swagger UI for the partner API. Shadows the /api/:path* fallback rewrite,
// which served FastAPI's own docs page pointing at a non-existent /openapi.json.
const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IMBA Partner API: Swagger</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
</head>
<body style="margin:0">
<p style="font:14px sans-serif;margin:16px 20px 0"><a href="/api">&larr; IMBA API guide</a> &middot; <a href="/api/cabinet">Get an API key</a></p>
<div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: '/api/docs/openapi.json', dom_id: '#swagger-ui', deepLinking: true })</script>
</body>
</html>`

export function GET() {
  return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
