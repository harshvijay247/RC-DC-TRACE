# RC-DC Trace

Find who sent and who replied to a meter or consumer number in WhatsApp group exports.

- `index.html`: web version (Vercel). Add export zips; they are read in your browser and not uploaded.
- `local-app/`: live WhatsApp login version, runs only on your own PC: `npm ci`, `npm start`, open http://localhost:3000. Uses an unofficial library, so the number can be banned.

Never commit chat exports, `auth/` or `data/`.
