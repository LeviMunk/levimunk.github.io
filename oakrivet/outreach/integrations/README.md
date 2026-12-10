# Local Reacher verification worker

This worker is for the current `oakrivet/outreach` CRM. It never sends email,
does not create Gmail drafts, and never changes network configuration.

It considers only unsent, unreplied, non-suppressed `Researched` prospects
whose contact was verified from an HTTPS official source. A result is stored
against the exact normalized email address. `unknown` is retried after one day;
other results are refreshed after 30 days. The worker processes at most five
addresses per run with a three-second pause between checks.

## Install

Run the installer from a clean checkout:

```bash
sudo bash oakrivet/outreach/integrations/install-reacher-worker-root.sh
```

On its first run the installer securely prompts for the owner email and
Supabase password, reads the current public key from the checked-out CRM,
and creates `/etc/oakrivet-reacher-worker.env` plus
`/etc/oakrivet-reacher-worker.password` (both mode `0600`, owner `levi`).
Neither file belongs in Git or is printed by the installer.

If the account details need correcting, rerun the installer with
`--reconfigure`. It validates the account email before replacing the two
local credential files.

After an authorized self-mailbox check passes:

```bash
sudo systemctl start oakrivet-reacher-worker.service
sudo systemctl enable --now oakrivet-reacher-worker.timer
systemctl list-timers oakrivet-reacher-worker.timer
journalctl -u oakrivet-reacher-worker.service -n 30 --no-pager
```

The systemd lock prevents overlapping runs. Disable it with
`sudo systemctl disable --now oakrivet-reacher-worker.timer`.
