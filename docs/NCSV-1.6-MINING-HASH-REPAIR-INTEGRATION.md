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
