Original source of May Train: index.html/style.css/main.js/config.js (client, three.js) and worker.js (Cloudflare Worker + Durable Object multiplayer server). The root index.html is a standalone offline build: main.js bundled with three 0.170 as a classic script, CSS inlined. Without the server it runs in offline single-player mode with NPC plots.

Rebuild: npx esbuild src/main.js --bundle --format=iife --outfile=game.js (needs three@0.170.0), then inline game.js and style.css into src/index.html.
