# Purple Piano — How It Works

## What It Does
A one-octave purple piano that fills the screen, with big keys for small hands. Four soft sounds (Cuddle, Cloud, Twinkle, Bubble) change how it plays.

## Architecture

```
fingers / mouse ─► PianoKeyboard ─┐
A–K, W–U keys ─► window listeners ┼─► usePiano: source → held note
Enter / Space ─► PianoKeyboard ───┘        │              │
                                           ▼              ▼
PresetPicker ─► usePersistentState ─► SoftSynth      pressed keys
                ("purple-piano:preset")    │           (re-render)
                                           ▼
     oscillators ─► low-pass ─► envelope ─► fade ─► limiter ─► headroom ─► speakers
```

## Frontend
- **State**: the chosen sound is saved under `trail:purple-piano:preset` and sanitized on read. Held notes live in a ref, keyed by source (`pointer-<id>`, key code or `tap-<n>` for assistive tech), so fingers are independent and chords work.
- **Pointers**: the keyboard captures each pointer and looks up the key under it, so sliding a finger plays along the keys. `touch-none` stops scrolling and zooming over the keys.
- **Shortcuts**: `A S D F G H J K` play the white keys, `W E T Y U` the black ones (by physical position). Enter or Space holds a focused key down until released.
- **Accessibility**: every key and button has a name and a visible focus ring, inset on the keys so it never blends into a neighbour; its colour differs on white, black and pressed keys to keep at least 3:1 contrast. Windows High Contrast draws the keys with system colours.
- **Sound picker**: picks on pointer down, because browsers send no `click` for a second finger. The sound can change while a key is held; the held note keeps its old sound.
- **Responsive**: landscape shows all 8 white keys in one row. Portrait splits the octave at E–F, where there is no black key, and stacks the two groups; at 375px the narrowest white key is about 70px wide.
- **Full screen**: the page always fills the window. The corner button uses the Fullscreen API to hide the browser too. iPhone browsers don't support it, so the button is hidden there.
- **Sounds**: partials, envelope, low-pass cutoff and an optional pitch glide, all in `data.ts`. Notes are quiet, and a limiter plus headroom keeps all 13 keys at once from clipping. A quick tap still sounds for 0.18 s.
- **Theme**: `theme.module.css` gives the standard tokens purple values inside this prototype only, for light and dark. The site header is left out to make room for keys; the theme is chosen in the gallery.
- **No control panel**: the only setting is a choice of four sounds, so there is nothing to tune, reset or randomize.

## API
None.

## AI Usage
None.

## Key Dependencies
- Web Audio API, Pointer Events and Fullscreen API (built in)
- Shared: `usePersistentState`, `components/ui/button`

## Component Tree
```
PurplePianoPage (page.tsx, server)
└─ PurplePiano (client)
   ├─ Back link
   ├─ PresetPicker
   ├─ FullscreenButton
   └─ PianoKeyboard
      └─ PianoKey × 13
```

## Error Handling
- **Audio start**: browsers keep audio suspended until a gesture. A finger landing doesn't count, only lifting it does, so on a phone the very first touch sounds on release. Any tap on the page (such as picking a sound) starts audio, and keys then sound on touch. Notes a finger slides off or loses before audio starts are dropped, so they don't all play at once. Opening the audio device can add 0.3–0.7 s to the first note.
- **Testing on a phone**: `next dev` blocks other devices by default, so the page loads but the keys don't respond. Use `npm run build` and `npm run start` instead.
- **No Web Audio**: keys still move, silently.
- **Stuck notes**: everything is released when the window loses focus or is hidden, and when a pointer is cancelled.
- **Full screen refused**: ignored; the piano already fills the window.
- **Silent mode**: an iPhone's silent switch may mute the piano.

## File Structure
```
purple-piano/
├─ page.tsx               thin server page + <title>
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ types.ts
├─ data.ts                keys, shortcuts, sound presets
├─ notes.ts               pure logic: lookups, pitch, sanitize
├─ soft-synth.ts          Web Audio engine
├─ use-piano.ts           held notes + computer keyboard
├─ theme.module.css       purple token values
├─ purple-piano.tsx       layout + saved sound
├─ piano-keyboard.tsx     pointer handling + key layout
├─ piano-key.tsx
├─ preset-picker.tsx
└─ fullscreen-button.tsx
```
