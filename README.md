# Gideon (Standalone Edition for Computers & Phones)

A standalone, installable Progressive Web App (PWA) version of Gideon that runs directly in the browser on computers and phones (Chrome or Edge recommended). Share it with anyone using this link: https://guyd15.github.io/gideon-phone/

## Features
- **On-Device AI (WebLLM / WebGPU):** Runs `Llama-3.2-1B-Instruct` (~700 MB first download, or switchable to `Llama-3.2-3B-Instruct`, `Qwen2.5-1.5B-Instruct`, or `SmolLM2-360M-Instruct`) directly on the phone's GPU. No account or paid API key needed; works offline after first download.
- **Accuracy & Learning Safeguards:** Live Wikipedia grounding with clickable source badges, built-in misconception guards (e.g., Moon landing flag), Fact vs. Theory/Speculation separation, honest "I'm not sure" handling when unverified/offline, self-correction when told an answer is wrong, and check-your-understanding questions for learning.
- **Talking Corgi & Continuous Voice:** Animated Corgi SVG with blinking and lip-sync, British male voice preference, and a hands-free **Start Conversation** loop.
- **Phone Storage & Browser Skills:** Saved notes and invention plans in `localStorage` with Markdown (`.md`) download and Android Web Share, countdown timers with chime/vibration, live weather (Open-Meteo), math, and opening websites.

## Deploy to GitHub Pages
1. Create a new public repository on GitHub for the Gideon web app.
2. Push the files in this folder to the `main` branch.
3. In the repository **Settings -> Pages**, set Source to **Deploy from a branch**, select `main` and `/ (root)`, and save.
4. Open `https://guyd15.github.io/gideon-phone/` in Chrome or Edge. On Android tap **Menu (⋮) -> Add to Home screen -> Install**; on iPhone use Safari **Share -> Add to Home Screen**; on a computer use the install icon in the address bar.

## Changing Gideon's voice

Say or type: "use a female voice", "use a male voice", "sound Australian", "sound British", "sound American", "speak faster", "speak slower", "change your voice", "use your default voice", or "what voices can you use". Gideon picks from the voices installed on your device, confirms the change aloud in the new voice, and remembers it (and the speed) in the browser's storage. If the requested accent or gender isn't available, Gideon says so and lists what is available. Settings has a voice picker with a Preview Voice button.

## Sharing Gideon

Tap **Share** in the header (or **Share Gideon** in Settings) to send the link `https://guyd15.github.io/gideon-phone/` with your phone's share sheet, or to copy it to the clipboard on a computer. Each person who opens the link gets their own copy in their own browser: notes, plans, settings, and name are stored only in that browser's `localStorage` and are never shared between people.

On a first visit Gideon shows a small, optional "What should Gideon call you?" hint. The name can be changed or cleared anytime under **Settings -> Your Name**. If no name is entered, Gideon uses friendly neutral greetings.

The layout adapts to the screen: on computers (900px wide and up) the large corgi and **Start Conversation** sit on the left with the chat on the right; on phones everything stacks vertically.

## Multiple messages and faster replies

- Messages typed or spoken while Gideon is thinking or talking appear in the chat immediately and wait in a queue. When the current turn finishes, Gideon answers all queued messages together, in order, so none are lost.
- In conversation mode the microphone keeps listening while Gideon thinks and talks. Speaking or typing a new message interrupts Gideon's speech, and transcripts that are just Gideon's own voice are ignored. The recognizer restarts automatically after it ends or errors, with a watchdog that revives it if it stops silently.
- Replies stream into the chat as they are generated, and Gideon starts speaking each sentence as soon as it is complete. Accuracy checks still run on the finished reply.
- Wikipedia lookups share a 2.8 second time budget and are skipped for greetings and small talk. The AI prompt uses the last 6 messages and up to 180 tokens for normal replies (260 for learning or theory questions).

The on-device AI needs WebGPU. Browsers or devices without WebGPU still answer with Wikipedia grounding and the built-in skills.
