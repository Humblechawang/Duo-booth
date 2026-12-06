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
2. Put the project's URL and **publishable** key (or legacy anon key) in
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
   Never use a `service_role` or secret key in a `NEXT_PUBLIC_*` variable.
3. Restart `npm run dev` after changing `.env.local`.
4. Optional: configure a TURN server for people behind restrictive networks.
   TURN credentials in `NEXT_PUBLIC_TURN_*` are visible to visitors, so use
   short-lived credentials from your TURN provider rather than a permanent secret.
5. To connect from another device, deploy the app to an HTTPS URL (Vercel works)
   and set the same Supabase URL and publishable/anon key in the deployment's
   environment variables. A `localhost` link only works on the device running
   the development server.

## How two people join
- Host presses **Open a Booth** and shares the link, the 6 character code
  (`k9x-2m4`), or the WhatsApp / Share buttons.
- The partner opens the link, or pastes link/code into **Join** on the home page.
- Both people can talk while the booth is open. Allow microphone access, then
  use the microphone and speaker controls in the booth; camera still works if
  microphone access is denied.
- Either person can press the shutter. Backdrop, filter, strength, timer and
  print frame are shared; mirror, grid, viewfinder style and solo layout are
  personal. Choose a print frame in the booth before the countdown; try all
  edits in the live editor before downloading.
- Solo: **Solo / Test Mode** (`/booth/solo`) offers a single portrait, a twin
  print that repeats each pose, or **Two takes**, where each moment is captured
  once on the left and again on the right. The two-take mode pauses 6 seconds
  between sides so you can move and pose. Pick 1 to 6 moments, a side-by-side or
  top-and-bottom composition, and a frame before starting.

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
Midnight), 1 to 6 captured moments, photo strip, contact grid or scrapbook print,
side-by-side or top-and-bottom portraits, 15 film filters, effects (light leak,
glow, grain, dust, vignette, date stamp), drawn stickers and emoji you can add
without a placement limit, multiline text stickers, freehand drawing, a footer
note, date and city-to-city distance badge. Download creates a full-resolution PNG up to 4096 pixels on its
longest side; the exact dimensions depend on the number and arrangement of shots.
Photos are stored ungraded, so filters and frames stay editable. Web Share is
available on supported phones.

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
