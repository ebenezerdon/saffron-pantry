Saffron Pantry: Recipe Planner with Grocery Helper

Saffron Pantry is a delightful, modern web app that helps you plan your meals, organize recipes with favorites and tags, and turn your week into an effortless, consolidated grocery list. It is built by [Teda.dev](https://teda.dev), the simplest AI app builder for regular people, and designed to feel like a polished product from the very first load.

Features
- Beautiful landing page and a clean, focused application UI
- Add, edit, delete recipes with ingredients and steps
- Tag recipes and filter by tags and search
- Mark favorites and optionally filter by favorites only
- Weekly meal planner with quick add and per-meal sections
- Grocery helper that aggregates ingredients from your weekly plan
- Check off, edit, add, and remove grocery items
- Copy to clipboard and print your grocery list
- LocalStorage persistence so your data survives page reloads
- Accessible, responsive design with keyboard-friendly controls

Tech stack
- HTML5 + Tailwind CSS (CDN)
- jQuery 3.7.x for interactivity
- Modular JavaScript with a single global namespace (window.App)
- No server required; everything runs in the browser

Project structure
- index.html: Landing page
- app.html: Main application interface
- styles/main.css: Custom CSS
- scripts/helpers.js: Storage, dates, and ingredient aggregation helpers
- scripts/ui.js: UI rendering and event handlers (defines App.init and App.render)
- scripts/main.js: App bootstrapper

How to run
1. Download the project files.
2. Open index.html in your browser to explore the landing page.
3. Click "Open the app" or open app.html directly to start planning.

Data and privacy
- All your data lives in your browser’s localStorage. No servers or accounts needed.

Notes
- Weeks start on Monday for consistency.
- Ingredient aggregation is smart about simple numeric quantities and keeps non-numeric amounts readable.

License
- MIT
