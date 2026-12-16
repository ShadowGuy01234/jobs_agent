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

- **Vercel / Netlify / Cloudflare Pages**: Set Root Directory to `frontend`, Build Command to `npm run build`, and Output Directory to `dist`.
- **GitHub Pages**: Included workflow at `.github/workflows/pages.yml` builds and publishes `frontend/dist/` automatically (enable *Settings → Pages → Source: GitHub Actions*).
