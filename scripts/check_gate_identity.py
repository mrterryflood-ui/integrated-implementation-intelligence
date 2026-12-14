"""AI review, unverified by human. Not scientific acceptance, not clinical acceptance,
no patient benefit claimed or measured.

Identity, provenance and vintage pre-gate for IRON-ENG-001 receipts. Rule I1-I5.

v1 was a line-by-line port of the executed reference implementation
2026-12-08_S1406_G04_check_gate_identity_v1.cjs, which passed 9 of 9 self-tests
(one clean control and eight mutants each refused at its own code) under node
v22.23.2 on 2026-12-08.

v2 (sprint S1662, ledger G04) applies the five corrections proposed at S1606
(C-S1606-2 to C-S1606-5): a normalised vintage-window comparison; vintage and
county configuration that fail closed instead of failing open; VINTAGE_UNVERIFIED
for a pre-boundary receipt relabelled to the correct window without a reDerivedAt
at or after the boundary; a comment-insensitive body comparison for pointers and
third copies; and total top-level coverage instead of the declared scanRoots only.
Its decision logic was executed as a Node reference implementation over 30 probes
(22 adversarial, 8 legitimate controls): 13 adversarial probes were accepted at
v1 head, 0 at v2, with 0 false refusals.

THIS PYTHON FILE WAS STILL NOT EXECUTED: the authoring sandbox has no python
interpreter. Run "python3 scripts/check_gate_identity.py --selftest" before
relying on it; until that run is recorded, treat the port as unverified.

Dependency-free. Deterministic: no network, no clock, no randomness.
Exit: 0 pass, 1 refusals, 3 selftest failure, 2 usage or IO error.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

RULE_ID = 'IRON-ENG-001/identity-I1-I5'

CANONICAL_MISSING = 'CODE_CANONICAL_MISSING'
CANONICAL_DRIFT = 'CODE_CANONICAL_DRIFT'
POINTER_MISSING = 'CODE_POINTER_MISSING'
POINTER_UNBOUND = 'CODE_POINTER_UNBOUND'
POINTER_IS_COPY = 'CODE_POINTER_IS_COPY'
GATE_THIRD_COPY = 'CODE_GATE_THIRD_COPY'
COUNTY_UNRESOLVED = 'CODE_COUNTY_UNRESOLVED'
COUNTY_TRANSPOSED = 'CODE_COUNTY_TRANSPOSED'
ARTIFACT_HASH_MISMATCH = 'CODE_ARTIFACT_HASH_MISMATCH'
ARTIFACT_MISSING = 'CODE_ARTIFACT_MISSING'
PROVENANCE_MISSING = 'CODE_PROVENANCE_MISSING'
VINTAGE_UNRELABELLED = 'CODE_VINTAGE_UNRELABELLED'
UNSAFE_PATH = 'CODE_UNSAFE_PATH'
IDENTITY_UNREADABLE = 'CODE_IDENTITY_UNREADABLE'
MANIFEST_UNREADABLE = 'CODE_MANIFEST_UNREADABLE'
VINTAGE_UNVERIFIED = 'CODE_VINTAGE_UNVERIFIED'
VINTAGE_UNKNOWN_WINDOW = 'CODE_VINTAGE_UNKNOWN_WINDOW'
VINTAGE_CONFIG_MISSING = 'CODE_VINTAGE_CONFIG_MISSING'
COUNTY_SET_EMPTY = 'CODE_COUNTY_SET_EMPTY'
SCAN_ROOT_INVALID = 'CODE_SCAN_ROOT_INVALID'

TS = re.compile(
    r'^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$'
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def git_blob_sha1(data: bytes) -> str:
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


def parse_timestamp(value) -> datetime | None:
    if not isinstance(value, str):
        return None
    m = TS.match(value)
    if not m:
        return None
    hour, minute, second = int(m.group(4)), int(m.group(5)), int(m.group(6))
    if hour > 23 or minute > 59 or second > 59:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except ValueError:
        return None
    return parsed.astimezone(timezone.utc) if parsed.tzinfo else None


def norm_window(value) -> str | None:
    """Fold a vintage-window label to a comparable form: an en dash, an em dash,
    a 'to' and stray spaces denote the same window as the hyphenated spelling."""
    if not isinstance(value, str):
        return None
    text = value.strip().lower()
    if not text:
        return None
    for dash in ('\u2010', '\u2011', '\u2012', '\u2013', '\u2014', '\u2015', '\u2212'):
        text = text.replace(dash, '-')
    text = re.sub(r'\s+to\s+', '-', text)
    text = re.sub(r'\s*-\s*', '-', text)
    text = re.sub(r'\s+', '', text)
    return text or None


def strip_comments(data: bytes) -> str:
    """Source body with comments removed, so an appended comment cannot turn a
    copy into something that is not a copy."""
    text = data.decode('utf-8', 'replace')
    lines = [re.sub(r'(^|\s)#.*$', r'\1', line) for line in text.split('\n')]
    return re.sub(r'\s+', ' ', '\n'.join(lines)).strip()


def inside_root(root: Path, relative) -> Path | None:
    if not isinstance(relative, str) or not relative:
        return None
    candidate = Path(relative)
    if candidate.is_absolute() or '..' in candidate.parts:
        return None
    absolute = (root / candidate).resolve()
    try:
        absolute.relative_to(root.resolve())
    except ValueError:
        return None
    return absolute


def walk(directory: Path) -> list[Path]:
    found: list[Path] = []
    for base, dirs, files in os.walk(directory):
        dirs[:] = sorted(d for d in dirs if d not in ('.git', 'node_modules'))
        for name in sorted(files):
            found.append(Path(base) / name)
    return found


def check_identity(identity, root: Path, manifest=None) -> list[dict]:
    refusals: list[dict] = []

    def push(code: str, detail: str) -> None:
        refusals.append({'code': code, 'detail': detail})

    if not isinstance(identity, dict):
        push(IDENTITY_UNREADABLE, 'gate identity object required')
        return refusals
    canonical = identity.get('canonical') or {}
    canonical_abs = inside_root(root, canonical.get('path'))
    if canonical_abs is None:
        push(UNSAFE_PATH, 'canonical path unsafe or absent')
        return refusals
    if not canonical_abs.is_file():
        push(CANONICAL_MISSING, 'canonical gate not found at ' + str(canonical.get('path')))
        return refusals
    canonical_bytes = canonical_abs.read_bytes()
    canonical_blob = git_blob_sha1(canonical_bytes)
    canonical_digest = sha256_bytes(canonical_bytes)
    canonical_body = strip_comments(canonical_bytes)
    if canonical.get('blobSha1') != canonical_blob:
        push(CANONICAL_DRIFT, 'canonical blob %s != pinned %s' % (canonical_blob, canonical.get('blobSha1')))

    pointers = identity.get('pointers') or []
    allowed = {str(canonical_abs.relative_to(root.resolve()))}
    for pointer in pointers:
        path_value = pointer.get('path') if isinstance(pointer, dict) else None
        pointer_abs = inside_root(root, path_value)
        if pointer_abs is None:
            push(UNSAFE_PATH, 'pointer path unsafe or absent')
            continue
        allowed.add(str(pointer_abs.relative_to(root.resolve())))
        if not pointer_abs.is_file():
            push(POINTER_MISSING, str(path_value))
            continue
        data = pointer_abs.read_bytes()
        text = data.decode('utf-8', 'replace')
        if str(canonical.get('path')) not in text or str(canonical.get('blobSha1')) not in text:
            push(POINTER_UNBOUND, str(path_value) + ' does not record canonical path and pinned blob sha1')
        if sha256_bytes(data) == canonical_digest or strip_comments(data) == canonical_body:
            push(POINTER_IS_COPY, str(path_value) + ' carries the canonical gate body (comment-insensitive)')

    for scan_root in identity.get('scanRoots') or []:
        first = str(scan_root).replace('\\', '/').split('/')[0]
        if first and first != '.git' and not (root / first).is_dir():
            push(SCAN_ROOT_INVALID, 'declared scanRoot not a top-level directory: ' + str(scan_root))
    for top in sorted(p for p in root.iterdir() if p.is_dir() and p.name != '.git'):
        for file in walk(top):
            relative = str(file.relative_to(root.resolve()))
            if relative in allowed:
                continue
            data = file.read_bytes()
            if sha256_bytes(data) == canonical_digest or strip_comments(data) == canonical_body:
                push(GATE_THIRD_COPY, relative + ' carries the canonical gate body (comment-insensitive)')

    if manifest is not None:
        known_raw = identity.get('knownCounties')
        known = {str(c) for c in (known_raw or [])}
        if not isinstance(known_raw, list) or not known:
            push(COUNTY_SET_EMPTY, 'knownCounties must declare at least one county')
        vintage = identity.get('vintageBoundary')
        boundary = None
        mislabelled_norm = None
        correct_norm = None
        if not isinstance(vintage, dict):
            push(VINTAGE_CONFIG_MISSING, 'vintageBoundary object required')
            vintage = {}
        else:
            boundary = parse_timestamp(str(vintage.get('date', '')) + 'T00:00:00Z')
            mislabelled_norm = norm_window(vintage.get('mislabelledWindow'))
            correct_norm = norm_window(vintage.get('correctWindow'))
            if boundary is None or mislabelled_norm is None or correct_norm is None:
                push(VINTAGE_CONFIG_MISSING, 'vintageBoundary requires date, mislabelledWindow and correctWindow')
        receipts = manifest.get('receipts') if isinstance(manifest, dict) else None
        if not isinstance(receipts, list):
            push(MANIFEST_UNREADABLE, 'receipts array required')
        else:
            for receipt in receipts:
                county = None if receipt.get('countyFips') is None else str(receipt.get('countyFips'))
                if not county or (known and county not in known):
                    push(COUNTY_UNRESOLVED, 'receipt county unresolved: ' + str(county))
                    continue
                artifact_abs = inside_root(root, receipt.get('artifactPath'))
                if artifact_abs is None:
                    push(UNSAFE_PATH, 'receipt artifact path unsafe: ' + str(receipt.get('artifactPath')))
                    continue
                if not artifact_abs.is_file():
                    push(ARTIFACT_MISSING, county + ' artifact missing')
                    continue
                data = artifact_abs.read_bytes()
                if receipt.get('artifactSha256') != sha256_bytes(data):
                    push(ARTIFACT_HASH_MISMATCH, county + ' declared hash != bytes on disk')
                try:
                    embedded = json.loads(data.decode('utf-8'))
                except (ValueError, UnicodeDecodeError):
                    embedded = None
                embedded_county = None if not isinstance(embedded, dict) or embedded.get('countyFips') is None else str(embedded.get('countyFips'))
                if not embedded_county:
                    push(COUNTY_UNRESOLVED, county + ' artifact declares no county')
                elif embedded_county != county:
                    push(COUNTY_TRANSPOSED, 'receipt ' + county + ' bound to artifact bytes declaring ' + embedded_county)
                retrieved = parse_timestamp(receipt.get('retrievedAt'))
                if retrieved is None:
                    push(PROVENANCE_MISSING, county + ' retrievedAt missing or not timezone-aware')
                if not str(receipt.get('sourceId') or '').strip():
                    push(PROVENANCE_MISSING, county + ' sourceId missing')
                if not str(receipt.get('sourceVintageWindow') or '').strip():
                    push(PROVENANCE_MISSING, county + ' sourceVintageWindow missing')
                if retrieved is not None and boundary is not None and retrieved < boundary:
                    window = norm_window(receipt.get('sourceVintageWindow'))
                    if window is None:
                        push(VINTAGE_UNKNOWN_WINDOW, county + ' pre-boundary retrieval carries no readable window')
                    elif window == mislabelled_norm:
                        push(VINTAGE_UNRELABELLED, county + ' retrieved before ' + str(vintage.get('date')) + ' but labelled ' + str(receipt.get('sourceVintageWindow')) + ' (re-derive, do not relabel)')
                    elif window == correct_norm:
                        re_derived = parse_timestamp(receipt.get('reDerivedAt'))
                        if re_derived is None or re_derived < boundary:
                            push(VINTAGE_UNVERIFIED, county + ' pre-boundary retrieval claims ' + str(receipt.get('sourceVintageWindow')) + ' with no reDerivedAt at or after ' + str(vintage.get('date')))
                    else:
                        push(VINTAGE_UNKNOWN_WINDOW, county + ' pre-boundary retrieval carries unrecognised window ' + str(receipt.get('sourceVintageWindow')))
    return refusals


def _fixture(base: Path):
    root = Path(tempfile.mkdtemp(dir=base))
    canonical_rel = 'scripts/engineering_receipt_gate.py'
    canonical_body = b'POLICY_ID = "IRON-ENG-001"\nPOLICY_VERSION = "1.0.0"\n# canonical gate bytes for identity test\n'
    (root / 'scripts').mkdir(parents=True, exist_ok=True)
    (root / 'tools/iss-ebeas').mkdir(parents=True, exist_ok=True)
    (root / 'receipts').mkdir(parents=True, exist_ok=True)
    (root / canonical_rel).write_bytes(canonical_body)
    pin = git_blob_sha1(canonical_body)
    pointer_rel = 'tools/iss-ebeas/iron_gate.py'
    (root / pointer_rel).write_text(
        '# POINTER ONLY. canonical: ' + canonical_rel + '\n# pinned git blob sha1: ' + pin +
        '\nraise SystemExit("run ' + canonical_rel + '")\n'
    )
    (root / 'receipts/hinds.json').write_text(json.dumps({'countyFips': '28049', 'lateStageShare': '0.636672'}, indent=2))
    (root / 'receipts/harris.json').write_text(json.dumps({'countyFips': '48201', 'lateStageShare': '0.633944'}, indent=2))
    identity = {
        'canonical': {'path': canonical_rel, 'blobSha1': pin, 'policyId': 'IRON-ENG-001', 'policyVersion': '1.0.0'},
        'pointers': [{'path': pointer_rel, 'recordsCanonicalPath': canonical_rel}],
        'scanRoots': ['scripts', 'tools'],
        'knownCounties': ['28049', '48201'],
        'vintageBoundary': {'date': '2026-09-01', 'mislabelledWindow': '2019-2023', 'correctWindow': '2018-2022'},
    }
    manifest = {'policyId': 'IRON-ENG-001', 'receipts': [
        {'countyFips': '28049', 'artifactPath': 'receipts/hinds.json',
         'artifactSha256': sha256_bytes((root / 'receipts/hinds.json').read_bytes()),
         'retrievedAt': '2026-12-08T12:40:00Z', 'sourceId': 'state-cancer-profiles', 'sourceVintageWindow': '2019-2023'},
        {'countyFips': '48201', 'artifactPath': 'receipts/harris.json',
         'artifactSha256': sha256_bytes((root / 'receipts/harris.json').read_bytes()),
         'retrievedAt': '2026-12-08T12:41:00Z', 'sourceId': 'state-cancer-profiles', 'sourceVintageWindow': '2019-2023'},
    ]}
    return root, identity, manifest


def _run_case(base: Path, mutate, expected):
    root, identity, manifest = _fixture(base)
    if mutate:
        mutate(root, identity, manifest)
    refusals = check_identity(identity, root, manifest)
    codes = [r['code'] for r in refusals]
    ok = (not codes) if expected is None else (expected in codes)
    return {'case': mutate.__name__ if mutate else 'clean', 'expected': expected or 'clean', 'observed': codes, 'pass': ok}


def selftest() -> int:
    base = Path(tempfile.mkdtemp(prefix='gate-identity-selftest-'))
    results = []

    def clean(root, identity, manifest):
        pass

    def transposed(root, identity, manifest):
        (root / 'receipts/hinds.json').write_text(json.dumps({'countyFips': '48201', 'lateStageShare': '0.633944'}, indent=2))

    def missing_retrieved(root, identity, manifest):
        manifest['receipts'][0].pop('retrievedAt', None)

    def pre_boundary(root, identity, manifest):
        manifest['receipts'][0]['retrievedAt'] = '2026-08-15T09:00:00Z'

    def third_copy(root, identity, manifest):
        (root / 'tools/other').mkdir(parents=True, exist_ok=True)
        (root / 'tools/other/iron_gate.py').write_bytes((root / 'scripts/engineering_receipt_gate.py').read_bytes())

    def pointer_is_copy(root, identity, manifest):
        (root / 'tools/iss-ebeas/iron_gate.py').write_bytes((root / 'scripts/engineering_receipt_gate.py').read_bytes())

    def canonical_drift(root, identity, manifest):
        with open(root / 'scripts/engineering_receipt_gate.py', 'ab') as handle:
            handle.write(b'# drift after pinning\n')

    def county_outside_set(root, identity, manifest):
        manifest['receipts'][1]['countyFips'] = '99999'

    def pointer_unbound(root, identity, manifest):
        (root / 'tools/iss-ebeas/iron_gate.py').write_text('# pointer without pin\n')

    def pre_boundary_relabelled_correct(root, identity, manifest):
        manifest['receipts'][0]['retrievedAt'] = '2026-08-15T09:00:00Z'
        manifest['receipts'][0]['sourceVintageWindow'] = '2018-2022'

    def pre_boundary_trailing_space(root, identity, manifest):
        manifest['receipts'][0]['retrievedAt'] = '2026-08-15T09:00:00Z'
        manifest['receipts'][0]['sourceVintageWindow'] = '2019-2023 '

    def pre_boundary_en_dash(root, identity, manifest):
        manifest['receipts'][0]['retrievedAt'] = '2026-08-15T09:00:00Z'
        manifest['receipts'][0]['sourceVintageWindow'] = '2019\u20132023'

    def vintage_config_missing(root, identity, manifest):
        identity['vintageBoundary'].pop('date', None)
        manifest['receipts'][0]['retrievedAt'] = '2026-08-15T09:00:00Z'

    def pointer_body_with_comment(root, identity, manifest):
        canonical = (root / 'scripts/engineering_receipt_gate.py').read_bytes()
        pin = identity['canonical']['blobSha1']
        header = '# POINTER ONLY. canonical: scripts/engineering_receipt_gate.py\n# pinned git blob sha1: ' + pin + '\n'
        (root / 'tools/iss-ebeas/iron_gate.py').write_bytes(header.encode() + canonical + b'# appended note\n')

    def copy_outside_scan_roots(root, identity, manifest):
        (root / 'vendor').mkdir(parents=True, exist_ok=True)
        (root / 'vendor/iron_gate.py').write_bytes((root / 'scripts/engineering_receipt_gate.py').read_bytes())

    def county_set_empty(root, identity, manifest):
        identity['knownCounties'] = []

    def post_boundary_rederived(root, identity, manifest):
        manifest['receipts'][0]['sourceVintageWindow'] = '2018-2022'
        manifest['receipts'][0]['reDerivedAt'] = '2026-12-01T10:00:00Z'

    for mutate, expected in (
        (clean, None), (transposed, COUNTY_TRANSPOSED), (missing_retrieved, PROVENANCE_MISSING),
        (pre_boundary, VINTAGE_UNRELABELLED), (third_copy, GATE_THIRD_COPY),
        (pointer_is_copy, POINTER_IS_COPY), (canonical_drift, CANONICAL_DRIFT),
        (county_outside_set, COUNTY_UNRESOLVED), (pointer_unbound, POINTER_UNBOUND),
        (pre_boundary_relabelled_correct, VINTAGE_UNVERIFIED),
        (pre_boundary_trailing_space, VINTAGE_UNRELABELLED),
        (pre_boundary_en_dash, VINTAGE_UNRELABELLED),
        (vintage_config_missing, VINTAGE_CONFIG_MISSING),
        (pointer_body_with_comment, POINTER_IS_COPY),
        (copy_outside_scan_roots, GATE_THIRD_COPY),
        (county_set_empty, COUNTY_SET_EMPTY),
        (post_boundary_rederived, None),
    ):
        results.append(_run_case(base, mutate, expected))

    failures = [r for r in results if not r['pass']]
    print(json.dumps({'rule': RULE_ID, 'cases': len(results), 'failures': len(failures), 'results': results}, indent=2))
    return 0 if not failures else 3


def main() -> int:
    parser = argparse.ArgumentParser(description='IRON-ENG-001 identity and provenance pre-gate (rule I1-I5).')
    parser.add_argument('--identity', type=Path)
    parser.add_argument('--root', type=Path)
    parser.add_argument('--manifest', type=Path)
    parser.add_argument('--selftest', action='store_true')
    args = parser.parse_args()
    if args.selftest:
        return selftest()
    if not args.identity or not args.root:
        print(json.dumps({'rule': RULE_ID, 'error': 'usage: --identity <json> --root <dir> [--manifest <json>]'}))
        return 2
    try:
        identity = json.loads(args.identity.read_text())
    except (OSError, ValueError):
        print(json.dumps({'rule': RULE_ID, 'refusals': [{'code': IDENTITY_UNREADABLE, 'detail': 'cannot read gate identity'}]}))
        return 1
    manifest = None
    if args.manifest:
        try:
            manifest = json.loads(args.manifest.read_text())
        except (OSError, ValueError):
            print(json.dumps({'rule': RULE_ID, 'refusals': [{'code': MANIFEST_UNREADABLE, 'detail': 'cannot read manifest'}]}))
            return 1
    refusals = check_identity(identity, args.root.resolve(), manifest)
    print(json.dumps({
        'rule': RULE_ID,
        'passed': not refusals,
        'refusals': refusals,
        'boundary': 'Identity and provenance consistency are not proof that a source was read correctly, that a study ran, or that any patient outcome occurred.',
    }, indent=2))
    return 0 if not refusals else 1


if __name__ == '__main__':
    sys.exit(main())
