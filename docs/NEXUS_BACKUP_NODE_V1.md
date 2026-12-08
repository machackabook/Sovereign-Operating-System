# NEXUS Backup Node — Baseline v1

## Roles

- Primary backup node: always-on home server/NAS, private LAN/VPN only.
- Secondary copy: independent disk or offsite object/SFTP target.
- Client nodes: send encrypted, versioned backups with per-device credentials.
- Verifier: periodically restores selected snapshots into an isolated test directory and records a receipt.

## Policy

1. Encrypt before transport; keys are not stored in the repository or backup payload.
2. Use a separate storage credential from the NEXUS node heartbeat credential.
3. Keep at least one backup copy offline or independently administered.
4. Retain snapshots according to an explicit schedule; protect the repository from client-side deletion.
5. Hash manifests and record source commit, snapshot ID, size, and verification outcome.
6. Mark backup VERIFIED only after an actual restore test. Upload success alone is STORED_UNVERIFIED.
7. Do not mount SMB/NFS across the public internet. Use VPN plus SFTP/WebDAV/object storage for remote operations.
8. Keep the backup server out of mining job execution by default; storage availability takes precedence over compute scheduling.

## Example restic/SFTP environment

    export RESTIC_REPOSITORY='sftp:backup-user@backup-host:/srv/restic/nexus-node'
    export RESTIC_PASSWORD_FILE='/etc/nexus/backup-password'
    restic snapshots
    restic backup /srv/nexus-data --tag nexus-node
    restic check

The password file must be provisioned out-of-band with restrictive permissions. Do not paste secrets into GitHub Actions logs or commit them.

## Restore verification

    restore_dir="$(mktemp -d)"
    restic restore latest --target "$restore_dir"
    test -d "$restore_dir"
    find "$restore_dir" -type f -print0 | xargs -0 sha256sum > restore-manifest.sha256

The restore must be compared against the expected source manifest before a verification receipt is issued. The example above demonstrates a restore operation; it is not a complete disaster-recovery policy.

## NEXUS integration

The node agent reports repository revision and device health. Backup status is a separate event family and must include snapshot ID, source node, source revision, manifest digest, storage target ID, retention policy ID, and restore-test receipt. Do not include storage passwords, encryption keys, private IPs, or location data.

## Activation gate

Provision the actual backup target, independent credential, retention schedule, immutable/offline copy, and tested restore path before advertising the node as BACKUP_READY.
