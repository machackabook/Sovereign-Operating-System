# NCSV-1.6 integration boundary: mining hash repair

This repository contains `src/services/miningHashRepairService.ts`, a mining-named
hash repair and receipt dispatcher. It is related to mining integrity, but its
current implementation is not a Bitcoin proof-of-work verifier: it hashes a
sanitized text payload concatenated with a block identifier, derives a repair
factor, and generates a random nonce. Those operations must not be represented
as SHA-256d header validation, nonce recovery, proof-of-work repair, or reward
settlement.

## NCSV-1.6 contract

Use NCSV-1.6 only when an authorized source supplies a complete 80-byte Bitcoin
header and its consensus target. The NCSV engine evaluates nonce candidates,
records deterministic lane coverage, and replays the entire claimed range.
The existing service may consume independently verified NCSV receipts as
forensic inputs, but must not mutate the original header, target, nonce, or
receipt evidence.

## Required refactor before production use

1. Separate generic payload fingerprinting from Bitcoin SHA-256d verification.
2. Remove random nonce generation from any object labeled a mining receipt.
3. Remove the heuristic repair-factor path from consensus or settlement decisions.
4. Preserve original bytes; store sanitized views separately with transformation
   provenance.
5. Require independent replay and node validation before marking a candidate
   or settlement as verified.
6. Persist append-only receipt lineage and authenticated worker identity.

Status: integration contract only; existing hash-repair behavior has not been
rewritten in this change.


## Sovereign device-node integration

The OS bootstrap must use the shared [NEXUS Device Node Agent](https://github.com/Azazeleous/The-Mint/tree/feat/nexus-cryptic-mesh-v1/device/node_agent) and CRYPTIC node registry ([PR #57](https://github.com/Azazeleous/CRYPTIC/pull/57)).

- A downloaded repository is not self-authorizing. A local operator approves each device and enrolls it through the mesh gateway.
- Each device receives a unique credential, supplied through the OS secret store. Never place GitHub tokens, admin bearer tokens, wallet secrets, or node credentials in the repository.
- The node agent reports platform, architecture, capabilities, health, repository slug, and current Git commit on signed heartbeats.
- A new commit after `git pull` emits a `mesh.node.software_revision_changed` alert on the next heartbeat. Local policy must verify the device and staged release before promotion.
- OS update promotion requires a signed release manifest, compatibility check, local self-test, health confirmation, and rollback target. The heartbeat is evidence of observed version, not proof that an update is safe.
- Backup roles should use encrypted snapshots, independent storage credentials, hash manifests, retention rules, and restore tests. A snapshot is not a verified backup until a restore succeeds.
- Away-from-home access should use a managed WireGuard/Tailscale overlay. Keep SMB/NFS LAN/VPN-only; use HTTPS/WebDAV/SFTP or an object gateway for remote file access.
- OpenWrt relay/tethering, Bluetooth PAN, GPS, and BLE proximity remain separate opt-in network adapters. This repository does not enable them automatically.

The first node-network release is a control-plane foundation. Mining job transport, signed update manifests, VPN provisioning, router relay configuration, backup provisioning, and location/proximity adapters remain separate gated deliverables.
