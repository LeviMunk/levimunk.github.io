# Juniper Stag local production

## Clip rendering on macOS

Install FFmpeg with Homebrew if you do not already have it:

```sh
brew install ffmpeg
```

Save the local-render.py file from this directory. From Creative Studio export a render plan, then run:

```sh
python3 local-render.py ~/Downloads/juniper-render.json "/path/to/original.mp4" "/path/to/new-reel.mp4"
```

The helper trims the specified range, preserves optional audio and renders H.264/AAC MP4. Vertical and square modes use a center crop; inspect framing before publishing. It never overwrites existing files or uploads footage.

## Integration sequence

- Editing: Evaluate OpenCut and Diffusion Studio in isolated environments; use Kdenlive or LosslessCut for manual production in the meantime.
- Transcription: Evaluate whisper.cpp locally. Download an appropriate model only after checking storage requirements.
- Templates: Review Remotion's license before installing or deploying a rendering service.
- Library: Evaluate Immich separately; do not expose the server publicly without authentication and backups.
- Publishing: Evaluate Postiz as a separately hosted service with an authenticated server-side API. Connect Meta accounts through the provider's authorization flow. Never place access tokens in GitHub Pages source.
- Scene detection and automated cuts: Evaluate PySceneDetect and Auto-Editor using copies of footage. Preserve original media.

No external service is installed by this repository. This helper is a first local rendering implementation, not a multitrack video editor. Test with a short disposable clip before use.
