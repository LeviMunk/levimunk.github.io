#!/usr/bin/env bash
# Installs only the local Oak & Rivet verification worker and its timer.
# It does not alter Docker, Mullvad, Tailscale, firewall, Gmail, or CRM data.
set -euo pipefail

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
env_file=/etc/oakrivet-reacher-worker.env
password_file=/etc/oakrivet-reacher-worker.password
reconfigure=false
case "${1:-}" in
  '') ;;
  --reconfigure) reconfigure=true ;;
  *) echo "Usage: $0 [--reconfigure]" >&2; exit 2 ;;
esac
install -d -o root -g root -m 0755 /opt/oakrivet-reacher-worker
install -o root -g root -m 0755 "$source_dir/reacher-worker.mjs" /opt/oakrivet-reacher-worker/reacher-worker.mjs
install -o root -g root -m 0644 "$source_dir/oakrivet-reacher-worker.service" /etc/systemd/system/oakrivet-reacher-worker.service
install -o root -g root -m 0644 "$source_dir/oakrivet-reacher-worker.timer" /etc/systemd/system/oakrivet-reacher-worker.timer

if [[ ! -e "$env_file" || "$reconfigure" == true ]]; then
  read -r -p "Supabase account email (press Enter for levivanstap@gmail.com): " owner_email
  owner_email=${owner_email:-levivanstap@gmail.com}
  [[ "$owner_email" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]] || { echo "That is not an email address; no credential files were changed." >&2; exit 1; }
  read -r -s -p "Supabase password for $owner_email (not your Gmail password; stored locally, not printed): " owner_password
  printf '\n'
  [[ -n "$owner_password" ]] || { echo "A password is required." >&2; exit 1; }
  publishable_key=$(sed -n "s/^const KEY='\\([^']*\\)';/\\1/p" "$source_dir/../crm.js" | head -n1)
  [[ -n "$publishable_key" ]] || { echo "Could not read the current publishable key from CRM source." >&2; exit 1; }
  umask 077
  printf '%s\n' "$owner_password" >"$password_file"
  printf '%s\n' \
    'LEVIOS_SUPABASE_URL=https://yfqtyuynsumvwhnmnswk.supabase.co' \
    "LEVIOS_PUBLISHABLE_KEY=$publishable_key" \
    "LEVIOS_EMAIL=$owner_email" \
    "LEVIOS_PASSWORD_FILE=$password_file" \
    'REACHER_URL=http://127.0.0.1:18080/v1/check_email' \
    'REACHER_BATCH_SIZE=5' >"$env_file"
  chown levi:levi "$env_file" "$password_file"
  chmod 0600 "$env_file" "$password_file"
  unset owner_password publishable_key
  echo "Created root-local worker credentials; they are excluded from Git."
fi

systemctl daemon-reload
echo "Installed. Configure credentials and pass an authorized mailbox test, then enable the timer with: systemctl enable --now oakrivet-reacher-worker.timer"
