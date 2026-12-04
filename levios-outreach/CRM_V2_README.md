# LeviOS Outreach CRM v2

Canonical site: https://levimunk.com/levios-outreach/
Source: LeviMunk/levimunk.github.io, directory `levios-outreach/`.

## Architecture

- `index.html` / `crm.html` + `crm.js`: primary responsive cloud CRM.
- Supabase project: `yfqtyuynsumvwhnmnswk`.
- Owner-only tables with RLS: `outreach_crm_prospects`, `outreach_crm_messages`, `outreach_crm_events`, `outreach_crm_settings`.
- `legacy.html` + `app.js` + `cloud.js`: preserved encrypted browser-local legacy workspace and one-time migration button. Never delete prior vault records.
- `gmail-bridge` Edge Function: Gmail OAuth, create draft, threaded follow-up draft, read-only Gmail Sent/reply reconciliation. No send-email operation.

## Data meaning

- A prospect is not an email. A prospect may have up to three sequence messages, each with an immutable subject/body/CTA snapshot, Gmail draft ID, actual Gmail sent message/thread IDs, and verification timestamps.
- `status=draft` means Gmail draft created, not sent. Only confirmed messages bearing Gmail's actual `SENT` label, matching recipient/subject/time, may be set to `status=sent`.
- Legacy draft-open events are staged as `planned`, never as verified sends.
- Replies must be confirmed in the same Gmail thread after a verified sent message; opt-outs must suppress future outreach. Do not create drafts for suppressed/replied/closed contacts or protected Wisconsin markets.
- All send actions remain manual in Gmail.
- Current follow-up intervals: 4 business days after initial verified send, 7 business days after first follow-up verified send (adjustable in owner settings).
- Follow-ups are prepared only when due and after Gmail reconciliation, with the CRM signature appended explicitly. Gmail API drafts do not inherit the Gmail web signature.
- Automated due-draft preparation runs **on CRM Gmail sync** if enabled in settings; this is not unattended scheduling.

## Research and email rules

- No experimental outreach to Wisconsin.
- Official-site email evidence required for new Gmail drafts.
- Industry service mapping: HVAC missed-call recovery; dental routine rebooking; gyms member re-engagement; law firms rapid administrative inquiry acknowledgment; restaurants honest review invitations; real estate listing/showing follow-up; med spas appointment recovery.
- Standard initial introduction: "I'm a business technology consultant based in Appleton, Wisconsin."
- Standard CTA: "If you're interested, I'd be happy to send over a short, two-minute video showing you how it works."
- No forced links, no generic alternative-challenge closing, no invented observed business failures. Name/signoff/opt-out are provided through the compliance signature.

## Migration

1. Sign into the new CRM with the LeviOS Supabase account.
2. Open `legacy.html` in the SAME browser and unlock the old encrypted vault with the existing passphrase.
3. Navigate to Acquisition -> Settings & history -> **Migrate to cloud CRM**.
4. Review record counts and Gmail Sent reconciliation. Migration deduplicates prospect IDs and company/email, preserves opt-outs and historical message snapshots. It never deletes the encrypted original.
5. Open new CRM Settings and enter the complete verified mailing-address + opt-out signature before creating Gmail drafts.

## Current limitations

- Private legacy vault data is encrypted client-side and cannot be migrated by server-side tools without owner unlocking it.
- The Gmail connection exists in Supabase, but a signed-in browser end-to-end draft/reconciliation test is still required.
- The user's ChatGPT account is at five active scheduled-task slots; the attempted dedicated unattended sequence-watch automation was not created. No existing automations were altered. Until unattended scheduling is separately configured, run **Verify Gmail Sent & replies** in the CRM.
- The source repository must never contain plaintext prospect email data, authentication credentials, or Gmail tokens.
