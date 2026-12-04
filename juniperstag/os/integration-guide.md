# Editing and publishing integrations

## Render a sequence locally
The sequence editor is a local browser tool. It does not upload source media. Export juniper-sequence.json, place all referenced clips in a single folder with unique filenames, download render-sequence.py, and run on macOS:

```sh
brew install ffmpeg
python3 render-sequence.py ~/Downloads/juniper-sequence.json "/path/to/clips" "/path/to/new-reel.mp4"
```

Inspect the result before publishing. The renderer uses center crops, 30 fps, normalized stereo audio (silence for clips without audio), simple hard cuts and optional per-clip titles. Preview is approximate; it is not a frame-accurate professional editor. The plan contains filenames and editing instructions, not the media itself. Keep your original clips. No output overwrite is allowed.

## Full editor
Evaluate https://github.com/diffusionstudio/editor using its upstream installation instructions and verify the selected release/license before installing. The browser sequence editor here is independent of that project. OpenCut is available at https://github.com/OpenCut-app/OpenCut; its classic repository is archived. Neither upstream editor is installed by this site.

## Postiz
Official self-hosting repository: https://github.com/gitroomhq/postiz-docker-compose
Official application: https://github.com/gitroomhq/postiz-app
Documentation: https://docs.postiz.com/

Postiz needs a continuously running host, persistent database, storage and background workers. Review the official Compose configuration and pin the selected release before deployment. Configure a secured HTTPS origin, secrets, backups and provider OAuth redirects as instructed upstream. Do not deploy the compose stack into the existing Supabase database. Do not put API keys, OAuth client secrets or Meta tokens into the website repository. A local-only test instance is not a reliable production scheduler.

Until a service is provisioned and authorized, use Creative Studio's Publishing handoff to copy the caption and export the brief, then manually upload the final video and schedule in Meta Business Suite or your Postiz account. The JSON is an internal brief, not a Postiz import format. Set the exact publishing time and verify the account and media in the destination. Mark Published only after confirming publication.

Official CLI media workflow: https://docs.postiz.com/cli/media-upload
Future integration: a server-side adapter using a protected credential, verified channel IDs, explicit approval, provider post IDs, idempotency and error reconciliation. No automatic publishing is currently enabled.
