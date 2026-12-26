# PrintOS on a shared ThinkCentre

Use the existing Linux desktop. Keep TableOS as the priority and Bambu Handy as the way to check the printer away from home. The helper works before the P1S arrives. It has no printer credentials, login, outbound sync, web server or printer controls.

[Open the interactive plan](https://levimunk.com/printos/#ThinkCentre) · [Download the kit](https://levimunk.com/printos/thinkcentre-kit.zip)

## 1. Check the host today

Extract the kit into a new folder. Open a terminal inside the extracted `thinkcentre` folder. All commands work in fish and Bash. Use your normal Linux account with Python 3.9 or newer. Review the small Python file before running it.

```sh
python3 printos_host.py check --report
```

This prints a snapshot and creates a new `printos-check-*.json` there. Omit `--report` to print only. Import the file in PrintOS → ThinkCentre → Load report. It stays in the page until reload or sign-out. The file contains no usernames, hostnames, IPs, filenames, passwords or machine serials.

The check reads Linux memory, logical CPU count, free space, local TCP listener information and version numbers. If Docker is present, it queries only the standard local Docker socket and Compose CLI. A missing version can mean no installation, an inactive daemon, a rootless setup or insufficient permissions. Do not change permissions just for the check.

Run it again during a typical TableOS session. The suggested trial budget is at least 3 GiB of available RAM, two logical CPUs and 15 GiB free. These are planning margins for this shared machine, not vendor minimums. The disk reading is for the workspace, so check Docker's storage separately before pulling an image. Use `df -h`. Keep the desktop responsive and avoid testing new services during a game.

## 2. Make the first archive

```sh
python3 printos_host.py init
```

This creates `~/PrintOS/Inbox` and `~/PrintOS/Archive` if missing. Put a copy of a finished STL or 3MF directly into Inbox. Download a sample from the [viewer](https://levimunk.com/printos/#Viewer) if needed. Files in a browser vault on another device do not appear here automatically. Transfer them using your existing private file transfer method. Wait at least 30 seconds after saving the file.

```sh
python3 printos_host.py archive
```

Check the preview. If the files look right, run these commands.

```sh
python3 printos_host.py archive --apply
python3 printos_host.py verify
python3 printos_host.py archive
```

Expect one stored copy per unique file content, a verification line for each, and no new copies in the last preview. Reopen the stored STL in Bambu Studio. For a sliced .gcode.3mf, check the plate in [PrintOS](https://levimunk.com/printos/#Preflight) before using it.

The helper skips hidden files, subdirectories, symbolic links and recent changes. Use completed exports only. Copies get a readable prefix and a full SHA-256 checksum. The helper leaves the originals in place, refuses overwrites, and reserves 5 GiB free. Use a normal Linux filesystem supporting hard links. Keep unrelated files out of Archive. Verification compares content against the filename, not an external list of missing files. It cannot detect deletion of a whole file. Back up Archive and your PrintOS JSON to a second device and test opening a restored copy. A same-disk archive does not cover disk loss. Never put models, reports, backups or camera links in the public repository.

## 3. Optional local timer

First confirm the manual archive works and the first command below returns a suitable Python version. These instructions assume a Linux desktop with systemd user services. Check for existing units with the same names. Skip installation if they belong to another project. The copy commands preserve existing files, so review any existing installation before updating.

```sh
/usr/bin/python3 --version
mkdir -p -m 700 ~/PrintOS/host ~/.config/systemd/user
cp -n printos_host.py ~/PrintOS/host/
cp -n printos-archive.service printos-archive.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user start printos-archive.service
systemctl --user status printos-archive.service
journalctl --user -u printos-archive.service -n 15 --no-pager
```

A successful one-shot may show `inactive (dead)` with `status=0/SUCCESS`. Check the logs locally, as they include filenames. A full sweep rereads inbox files and matching copies. Move completed originals out of Inbox after verification if sweeps take too long. Once satisfied, opt into the timer.

```sh
systemctl --user enable --now printos-archive.timer
systemctl --user list-timers printos-archive.timer
```

The first run is about two minutes after activation, then about 15 minutes after each sweep. It uses the user manager. Expect gaps while asleep, powered off or signed out. No change to sleep, login, boot or network settings is required.

Pause before TableOS, let any running copy finish, then resume after the session.

```sh
systemctl --user stop printos-archive.timer
systemctl --user is-active printos-archive.service
```

```sh
systemctl --user start printos-archive.timer
```

To leave it off across logins, run `systemctl --user disable --now printos-archive.timer`. This preserves all copies.

## 4. When the P1S Combo arrives

1. Check the previous owner unbound it. Note hours and firmware privately. Complete the [arrival checklist](https://levimunk.com/printos/#Setup).
2. Start on trusted Wi-Fi with Bambu Studio and Handy. Leave LAN Only and Developer Mode off for this plan. Confirm Handy from mobile data. Try one small print and all four AMS slots.
3. Compare a sliced plate against the recorded spool inventory. Confirm actual outcome before logging and deducting filament. Use PrintOS as the only inventory ledger.
4. After about ten successful prints, decide if an extra notification or archive solves a recurring problem. Stop here if the stock tools cover it.

## 5. Optional Home Assistant trial

Reuse an existing Home Assistant installation when possible. Otherwise the included Compose file is a deliberately limited **local desktop trial** for a trusted Linux Docker Engine 28+ and Compose v2 or newer. Docker 28 is a precaution for localhost port publishing. Installing Docker, changing groups or granting daemon access is outside this kit. Confirm that you already have approved local Docker access. The helper and archive work without it.

Work from this kit directory, on the ThinkCentre, using the same local socket for every command. Inspect `docker --host unix:///var/run/docker.sock compose ls -a` and `docker --host unix:///var/run/docker.sock volume ls` first. Do not reuse an unrelated `printos-monitor` project or configuration volume. Ensure TCP 18123 is free. Keep the kit and configuration off public repositories.

```sh
docker --host unix:///var/run/docker.sock compose config --quiet
docker --host unix:///var/run/docker.sock compose pull monitor
docker --host unix:///var/run/docker.sock compose up -d monitor
docker --host unix:///var/run/docker.sock compose ps
```

Open http://127.0.0.1:18123 **on the ThinkCentre**. Create a private owner account there and store credentials in your password manager. The container has its own named config volume, bridge networking, one CPU limit, 1536 MiB memory limit, bounded logs and no automatic restart. This is a starting budget to test, not guaranteed capacity. The stable image tag can change on a future pull. Record the working version before updates. No host networking, privileged mode, USB, printer credentials or TableOS folders are included. Automatic discovery and Bluetooth are intentionally limited. No direct phone access to this UI is configured.

1. Follow the current [ha-bambulab instructions](https://github.com/greghesp/ha-bambulab#installation) for your Home Assistant version. Use its indicated Marketplace or HACS route. Review this community integration before granting it access.
2. Use the Bambu Cloud option and select the P1S. Enter credentials only in the local integration flow. If supported, add the local IP manually for direct telemetry. Never paste the LAN code or cookies into PrintOS. Keep Handy working. This is a monitoring policy, not an enforced read-only account.
3. Compare state, temperature and active tray during a supervised test. Check time remaining within the same update interval. Missing data is unknown, never idle. Do not create printer action automations.
4. In Settings → Automations & scenes, create an automation using the printer's **Print finished** device trigger. Use **Persistent notification: Create** with a short completion message. Test the action first, then confirm exactly one notice after a real job. This test appears inside Home Assistant. Keep Handy for phone alerts. Optionally add a separate error notification. Never cause a fault just to test it.
5. Compare idle and busy performance during a TableOS rehearsal. Stop the trial if interactive latency, memory use or fan noise increases noticeably. Check with `docker --host unix:///var/run/docker.sock stats --no-stream`. If the service is worth keeping, plan unattended operation separately after a successful backup and restore test.

### Pause and roll back

```sh
docker --host unix:///var/run/docker.sock compose stop monitor
```

Resume with `docker --host unix:///var/run/docker.sock compose start monitor`. To retire it, disable the automation, remove the integration from Home Assistant, and save a Home Assistant backup and its recovery key separately. Run the following from the same directory. It retains the named volume, which may still contain sensitive data.

```sh
docker --host unix:///var/run/docker.sock compose down
```

Do not add the volume-removal flag. Neither stopping the container nor stopping the archive timer changes the P1S network mode.

## 6. Future bridge to PrintOS

There is no live sync from this host yet. The next phase would use an outbound connection from the ThinkCentre with a dedicated, revocable credential scoped to that workshop. Keep the static GitHub site and local Home Assistant separate. No public ports or router changes. The bridge would publish only printer status, temperatures, active slot, ETA and a timestamp to a separate owner-scoped table. Exclude camera media, file contents, tokens and raw device identifiers. Show stale data after two missed heartbeats. Test owner isolation and revocation before enabling it.

Preview a completed job as a draft. Compare ten jobs against Handy, replay a duplicate and reconnect after an outage. Accept only one entry per printer and job. Keep manual approval for spool deductions. Use Nest directly for a second view. Defer AI detection and timelapses until a compatible feed, storage budget and false-alert test are available. No automatic start, pause, power control or remote commands.

## References

- [Home Assistant Container for Linux](https://www.home-assistant.io/installation/generic-x86-64-other/)
- [Bambu community integration, supported modes and firmware](https://github.com/greghesp/ha-bambulab)
- [Docker port publishing and localhost caveat](https://docs.docker.com/engine/network/port-publishing/)
- [Docker Linux access considerations](https://docs.docker.com/engine/install/linux-postinstall/)
- [Home Assistant persistent notifications](https://www.home-assistant.io/integrations/persistent_notification/)

