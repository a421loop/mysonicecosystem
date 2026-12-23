# Sonic Archive Ecosystem

A garden for listening back to your own sound recordings. Each morning a new patch grows from recordings you made around this date in earlier years. A bee flies between the flowers and plays them. You can gather the ones you want to keep, write about them, make your own patches, and walk through it all in 3D.

It runs in your browser. Your recordings never leave your computer: the tool reads them from a folder you choose and nothing is uploaded anywhere.

Live version: https://a421loop.github.io/mySonicEcosystem/


## Can other people use it?

Yes. Anyone can open the link above and use it with their own recordings. Each person's garden lives in their own browser, built from their own folder. Nobody sees anyone else's recordings, patches or writing.


## Which browser

Use Chrome, Edge or Brave on a computer.

- Chrome and Edge work as they are.
- Brave needs one setting turned on first (see below).
- Firefox and Safari cannot open folders directly. They ask to "upload" the files instead. Nothing actually leaves your computer, but the tool then keeps its own copy of every recording inside the browser, it cannot save anything into your folder, and it cannot see new recordings until you choose the folder again. If you can, use Chrome, Edge or Brave.
- Phones and tablets are not supported yet.


## Brave: turn on folder access

Brave switches folder access off by default. Without it, Brave asks to "Upload N files" instead of opening your folder.

1. In the address bar, go to `brave://flags/#file-system-access-api`
2. Set "File System Access API" to Enabled.
3. Click Relaunch at the bottom of the page.

That is the only browser setting you need.


## Set up your folder

Make one folder for your recordings, for example `sonic ecosystem`. Inside it, sort recordings by what made them:

```
sonic ecosystem/
  Phones/        phones, Zoom recorders and other close recorders
  Laptop/        laptops, iPads and anything else
  Patches/       made by the tool, leave it to the tool
```

The tool decides which basket a recording goes in from its folder name. A folder whose name contains phone, recorder, zoom or close counts as close recorders. Everything else counts as laptop, iPad, other. Folders inside those folders are fine.

It reads these file types: m4a, mp3, wav, aac, ogg, flac, opus, 3gp, webm, mp4, amr.

Dates matter, because each day's patch is made from recordings from around the same date in earlier years. The tool finds a recording's date in this order:

1. From the file name, if it has one, like `20251215_kettle.wav` or `15-12-2025 rain.m4a`
2. From inside the file, where recorders and phones store it
3. From the date the file was last changed

If dates look wrong, putting the date in the file name is the surest fix.


## First time

1. Open the live version in Chrome, Edge or Brave (with the setting above).
2. The setup page opens. Tap Recordings folder and choose your `sonic ecosystem` folder. Choose the top folder, not one inside it.
3. When the browser asks, allow it to view and edit files. Edit is needed so the tool can save into Patches.
4. Tap anywhere to wake the bee.

You will know folder access works when settings shows "Check for new recordings" under Recordings folder.

Each time you come back, your first tap may bring up the permission question again. Click Allow, or "Allow on every visit" if your browser offers it.


## What the tool writes to your folder

Everything goes into `Patches`:

- `Patches/daily/<date>/` has a `patch.md` listing what you were offered that day, how often you heard each one, what you gathered and what was deleted, plus `what the bee played.wav`, a recording of what the bee played.
- `Patches/Handmade/<patch name>/` holds anything you record or add inside a patch you made.

It never changes or deletes your own recordings.


## Using it

- The bee plays the flowers on its own. A bud opens into a flower once it has been heard all the way through.
- Tap a flower to open its card: send the bee to it, gather it, redraw it, make it private, say who is in it, or add it to another patch. The card also shows its trail: where it was planted, where it was heard and which patches it was added to.
- Drag an open flower into the basket to gather it. Tap the basket to write about what you gathered.
- Private recordings are scribbled over. Pick up the torch and shine it on one to hear it.
- The star marks a patch as a favourite. In the overview, the star shows only favourites.
- Type @name in the overview search to see every patch with that person in it.
- The footsteps icon opens the Sonic Garden, the same garden in 3D.

The ? icon in the tool explains everything in more detail.


## Settings

- How the bee chooses: in order (least played first) or wander (random).
- Wander to other patches: after 3 recordings in a patch are heard to the end, the bee flies to another patch at random and the view follows. Turn it off to stay in one patch all day.
- While you write: loop the recordings you are writing about, or stay quiet.
- Check for new recordings: reads your folder again without reopening the tool.


## If something is wrong

- It asks to "Upload N files": the browser cannot open folders. Use Chrome or Edge, or turn on the Brave setting above, and make sure you are on the live version, not a copy opened somewhere else.
- No sound: tap anywhere once. Browsers do not allow sound until you have tapped the page.
- The bee cannot reach a recording: your browser lost permission to the folder. Tap once and allow it again, or check the file is still there.
- New recordings do not show up: open settings and tap Check for new recordings.
- No patch today: the tool needs recordings from around today's date in earlier years.

Your garden (what you heard, gathered, wrote and made) is stored in this browser. Clearing the browser's site data, or using another browser or computer, starts a fresh garden. Your recordings and the Patches folder stay safe either way.
