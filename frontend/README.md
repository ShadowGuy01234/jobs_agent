# Herald — Frontend Showcase

Zero-backend static portfolio showcase, interactive LangGraph simulation, and Telegram Command Center demo for [Herald](https://github.com/ShadowGuy01234/jobs_agent).

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```

Outputs a portable static bundle to `frontend/dist/` (`base: './'`), deployable anywhere with no backend:

- **Oracle VPS + Caddy (CI/CD)**: Automated via `.github/workflows/deploy.yml` and [Caddyfile](../Caddyfile) — builds `frontend/dist` in GitHub Actions, syncs it to the VPS, and reloads Caddy. See [docs/DEPLOYMENT_AND_ORACLE.md](../docs/DEPLOYMENT_AND_ORACLE.md).
- **Vercel / Netlify / Cloudflare Pages**: Set Root Directory to `frontend`, Build Command to `npm run build`, and Output Directory to `dist`.
