#!/usr/bin/env python3
"""Verify the recorded Cargo manifest and lockfile digests."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'docs/cargo-lock-manifest.json').read_text())
for entry in manifest['files']:
    data = (root / entry['path']).read_bytes()
    if len(data) != entry['bytes'] or hashlib.sha256(data).hexdigest() != entry['sha256']:
        raise SystemExit(f"Digest mismatch: {entry['path']}")
print('Cargo manifest and lockfile digests match')
