# Duo Booth

A zero-signup photo booth for two people in two places, or one person alone.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your Supabase keys (see below)
npm run dev
```

Open http://localhost:3000. The camera needs `localhost` or https.

### Try it in 2 minutes (no backend)
Without Supabase keys the app uses a same-browser signaling fallback, so you can
test the whole two-person flow: open `/` , press **Open a Booth**, then open the
same `/booth/xxx-xxx` link in a **second tab** and allow the camera in both.
(Two tabs share one webcam on most machines; use a second device on the same
Supabase project to see real separate cameras.)

### Connect real devices
1. Create a free Supabase project. Nothing to configure: Realtime Broadcast and
   Presence work with the anon key and no tables.
2. Put `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
3. Optional: add a TURN server (`NEXT_PUBLIC_TURN_*`) for people behind strict
   networks. Without TURN, roughly 10 to 20 percent of pairs can't connect.
4. Deploy (Vercel works as is) and send the link.

## How two people join
- Host presses **Open a Booth** and shares the link, the 6 character code
  (`k9x-2m4`), or the WhatsApp / Share buttons.
- The partner opens the link, or pastes link/code into **Join** on the home page.
- Either person can press the shutter. Backdrop, filter, strength and timer are
  shared; mirror, grid and viewfinder style are personal.
- Solo: **Solo / Test Mode** (`/booth/solo`) gives full single-person photos with
  every backdrop, filter, frame and sticker.

## Backdrops
- **My room**: no processing at all (fastest).
- **Blur / plain colors / scenes**: on-device person cutout (MediaPipe
  selfie segmenter), then the person is composited onto the backdrop locally and
  the finished opaque picture is what gets streamed (WebRTC drops transparency).
- **Split screen**: each person has their own half and backdrop.
- **Same booth**: a scene continues across both halves, so you look like you are
  standing in one place. 8 painted scenes, 8 colors.

## Latency
- Video is peer-to-peer (WebRTC), 600x900 at 30 fps, 2.5 Mbps cap, playout delay
  hints set to 0, `maintain-framerate` degradation.
- The top bar shows live round-trip time in ms and whether the link is direct or
  relayed.
- The shutter is clock-synced: the guest estimates the host's clock with
  ping/pong samples, then both screens count down to the same absolute time.
- The final photos are separate full-resolution JPEG stills sent over a
  DataChannel (not frames from the compressed video), so they stay sharp.

## After the shot
The editor opens with: 6 frame styles (Classic, Noir, 35mm film, Kraft, Blush,
Midnight), strip or 2x2 grid, 15 film filters you can still change, effects
(light leak, glow, grain, dust, vignette, date stamp), 20 drawn stickers, 24
emoji, text stickers, a footer note, date and city-to-city distance badge.
Photos are stored ungraded, so filters and frames stay editable. Export is a
full-resolution PNG, with Web Share on phones.

## Heart hands
Toggle **Heart hands** in the dock. Solo: make a finger heart or a heart with
both hands. Duo: both of you make a heart, or either makes a two-hand heart.

## Layout
```
app/                       routes (/, /booth/[roomId])
components/booth/          UI (BoothClient, Dock, Panels, Editor, ...)
hooks/                     camera, shoot sequence, duo session, heart trigger
lib/canvas/                film shader, half compositor, pipeline, backdrops,
                           frames, effects, stickers, strip composer
lib/mediapipe/             segmentation + hand detection
lib/webrtc/                signaling (Supabase / local), peer, clock, protocol
lib/booth/                 settings, room ids, timing, audio
```

MediaPipe models and wasm load at runtime from the jsDelivr and Google Storage
CDNs (first use of a backdrop or Heart hands downloads a few MB).
