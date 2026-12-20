# Gideon (Standalone Phone Edition)

A standalone, installable Progressive Web App (PWA) version of Gideon that runs directly on an Android phone (e.g., Pixel 9 Pro in Chrome) without needing a laptop.

## Features
- **On-Device AI (WebLLM / WebGPU):** Runs `Llama-3.2-1B-Instruct` (~700 MB first download, or switchable to `Llama-3.2-3B-Instruct`, `Qwen2.5-1.5B-Instruct`, or `SmolLM2-360M-Instruct`) directly on the phone's GPU. No account or paid API key needed; works offline after first download.
- **Accuracy & Learning Safeguards:** Live Wikipedia grounding with clickable source badges, built-in misconception guards (e.g., Moon landing flag), Fact vs. Theory/Speculation separation, honest "I'm not sure" handling when unverified/offline, self-correction when told an answer is wrong, and check-your-understanding questions for learning.
- **Talking Corgi & Continuous Voice:** Animated Corgi SVG with blinking and lip-sync, British male voice preference, and a hands-free **Start Conversation** loop.
- **Phone Storage & Browser Skills:** Saved notes and invention plans in `localStorage` with Markdown (`.md`) download and Android Web Share, countdown timers with chime/vibration, live weather (Open-Meteo), math, and opening websites.

## Deploy to GitHub Pages
1. Create a new public repository on GitHub (e.g., `GuyD15/gideon-phone`).
2. Push the files in this folder to the `main` branch.
3. In the repository **Settings -> Pages**, set Source to **Deploy from a branch**, select `main` and `/ (root)`, and save.
4. Open `https://guyd15.github.io/gideon-phone/` in Chrome on Android and tap **Menu (⋮) -> Add to Home screen -> Install**.
