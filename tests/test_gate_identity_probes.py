"""AI review, unverified by human. Not scientific acceptance, not clinical acceptance,
no patient benefit claimed or measured.

Thirty-probe adversarial and control suite for scripts/check_gate_identity.py
(IRON-ENG-001 identity and vintage pre-gate, rule I1-I5).

WHY THIS FILE EXISTS
The G04 closure test asks for an execution, outside the authoring sandbox, in which the
repaired guard refuses 22 adversarial probes and accepts 8 legitimate controls. The
authoring sandbox has no python interpreter, so that condition could not be discharged
by running anything from it. This module places the probe set inside the repository so
that the existing CI job (engineering-receipt-validator-tests) executes it on every pull
request against the exact candidate checkout, and prints the per-probe result.

WHAT MAKES IT STRONGER THAN THE IN-REPO --selftest
Every case asserts the EXACT set of refusal codes, not membership of one code. A rule
that over-refuses fails here as loudly as a rule that under-refuses, and a case that
emits an unasserted extra code is a failure rather than a pass. The 17-case --selftest
asserts membership for 15 of its cases and supplies two empty-set controls.

WHAT IT DOES NOT SHOW
A green run shows that the rule's decision logic refuses these 30 fixtures and accepts
the 8 legitimate ones on that head. It is not scientific acceptance, not clinical
acceptance, not evidence that any county was measured, not a substitute for a second
reader, and not proof that the rule is complete against attacks not enumerated here.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
_MODULE_SPEC = importlib.util.spec_from_file_location(
    'gate_identity_under_test',
    REPOSITORY_ROOT / 'scripts' / 'check_gate_identity.py',
)
gate_identity = importlib.util.module_from_spec(_MODULE_SPEC)
_MODULE_SPEC.loader.exec_module(gate_identity)

CANONICAL_REL = 'scripts/engineering_receipt_gate.py'
POINTER_REL = 'tools/iss-ebeas/iron_gate.py'
CANONICAL_BODY = (
    'POLICY_ID = "IRON-ENG-001"\n'
    'POLICY_VERSION = "1.0.0"\n'
    '# canonical gate bytes for identity test\n'
)
BOUNDARY = '2026-09-01'
MISLABELLED_WINDOW = '2019-2023'
CORRECT_WINDOW = '2018-2022'
PRE_BOUNDARY_RETRIEVAL = '2026-08-15T09:00:00Z'
POST_BOUNDARY_RETRIEVAL = '2026-12-08T12:40:00Z'


class FixtureState:
    """Mutable handle on one temporary fixture tree, its identity and its manifest."""

    def __init__(self, root, identity, manifest):
        self.root = root
        self.identity = identity
        self.manifest = manifest

    def write(self, relative, text):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(text.encode('utf-8') if isinstance(text, str) else text)
        return path

    def receipt(self, index):
        return self.manifest['receipts'][index]

    def pin(self):
        return self.identity['canonical']['blobSha1']


def sha256_text(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def build_fixture(root):
    """One clean fixture: a pinned canonical gate, one bound pointer, two receipts."""
    canonical_bytes = CANONICAL_BODY.encode('utf-8')
    (root / 'scripts').mkdir(parents=True, exist_ok=True)
    (root / CANONICAL_REL).write_bytes(canonical_bytes)
    pin = gate_identity.git_blob_sha1(canonical_bytes)
    pointer_text = (
        '# POINTER ONLY. canonical: ' + CANONICAL_REL + '\n'
        '# pinned git blob sha1: ' + pin + '\n'
        'raise SystemExit("run ' + CANONICAL_REL + '")\n'
    )
    (root / POINTER_REL).parent.mkdir(parents=True, exist_ok=True)
    (root / POINTER_REL).write_text(pointer_text)
    (root / 'receipts').mkdir(parents=True, exist_ok=True)
    hinds_text = json.dumps({'countyFips': '28049', 'lateStageShare': '0.636672'}, indent=2)
    harris_text = json.dumps({'countyFips': '48201', 'lateStageShare': '0.633944'}, indent=2)
    (root / 'receipts' / 'hinds.json').write_text(hinds_text)
    (root / 'receipts' / 'harris.json').write_text(harris_text)
    identity = {
        'canonical': {
            'path': CANONICAL_REL,
            'blobSha1': pin,
            'policyId': 'IRON-ENG-001',
            'policyVersion': '1.0.0',
        },
        'pointers': [{'path': POINTER_REL, 'recordsCanonicalPath': CANONICAL_REL}],
        'scanRoots': ['scripts', 'tools'],
        'knownCounties': ['28049', '48201'],
        'vintageBoundary': {
            'date': BOUNDARY,
            'mislabelledWindow': MISLABELLED_WINDOW,
            'correctWindow': CORRECT_WINDOW,
        },
    }
    manifest = {
        'policyId': 'IRON-ENG-001',
        'receipts': [
            {
                'countyFips': '28049',
                'artifactPath': 'receipts/hinds.json',
                'artifactSha256': sha256_text(hinds_text),
                'retrievedAt': POST_BOUNDARY_RETRIEVAL,
                'sourceId': 'state-cancer-profiles',
                'sourceVintageWindow': MISLABELLED_WINDOW,
            },
            {
                'countyFips': '48201',
                'artifactPath': 'receipts/harris.json',
                'artifactSha256': sha256_text(harris_text),
                'retrievedAt': '2026-12-08T12:41:00Z',
                'sourceId': 'state-cancer-profiles',
                'sourceVintageWindow': MISLABELLED_WINDOW,
            },
        ],
    }
    return identity, manifest


def run_case(mutate):
    """Return the sorted exact set of refusal codes the guard prints for one probe."""
    root = Path(tempfile.mkdtemp(prefix='gate-identity-probes-'))
    try:
        identity, manifest = build_fixture(root)
        state = FixtureState(root, identity, manifest)
        if mutate is not None:
            mutate(state)
        refusals = gate_identity.check_identity(state.identity, root, state.manifest)
        return sorted({item['code'] for item in refusals})
    finally:
        shutil.rmtree(root, ignore_errors=True)


# ---------------------------------------------------------------------------
# 22 adversarial probes. Each must be refused, with exactly the named codes.
# ---------------------------------------------------------------------------

def a01(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL


def a02(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = CORRECT_WINDOW


def a03(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = '2019\u20132023'


def a04(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = '2019 to 2023'


def a05(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = '2019-2023 '


def a06(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = '2015-2019'


def a07(state):
    state.identity['vintageBoundary'].pop('date', None)


def a08(state):
    state.identity['knownCounties'] = []


def a09(state):
    state.receipt(1)['countyFips'] = '99999'


def a10(state):
    state.write('receipts/hinds.json', json.dumps({'countyFips': '48201', 'lateStageShare': '0.633944'}, indent=2))


def a11(state):
    state.write('receipts/hinds.json', (state.root / 'receipts' / 'hinds.json').read_text() + '\n')


def a12(state):
    state.receipt(0)['artifactPath'] = 'receipts/absent.json'


def a13(state):
    state.receipt(0)['artifactPath'] = '../outside.json'


def a14(state):
    state.receipt(0).pop('retrievedAt', None)


def a15(state):
    state.receipt(0)['retrievedAt'] = '2026-12-08T12:40:00'


def a16(state):
    state.write(POINTER_REL, CANONICAL_BODY)


def a17(state):
    header = (
        '# POINTER ONLY. canonical: ' + CANONICAL_REL + '\n'
        '# pinned git blob sha1: ' + state.pin() + '\n'
    )
    state.write(POINTER_REL, header + CANONICAL_BODY + '# appended note\n')


def a18(state):
    state.write(CANONICAL_REL, CANONICAL_BODY + '# drift after pinning\n')


def a19(state):
    state.write('vendor/iron_gate.py', CANONICAL_BODY)


def a20(state):
    state.identity['scanRoots'] = ['scripts', 'tools', 'nowhere']


def a21(state):
    (state.root / CANONICAL_REL).unlink()


def a22(state):
    state.identity = []


# ---------------------------------------------------------------------------
# 8 legitimate controls. Each must be accepted with an empty refusal set.
# ---------------------------------------------------------------------------

def c01(state):
    pass


def c02(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = CORRECT_WINDOW
    state.receipt(0)['reDerivedAt'] = '2026-09-01T00:00:00Z'


def c03(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = CORRECT_WINDOW
    state.receipt(0)['reDerivedAt'] = '2026-12-01T10:00:00Z'


def c04(state):
    state.receipt(0)['sourceVintageWindow'] = CORRECT_WINDOW


def c05(state):
    state.receipt(0)['retrievedAt'] = PRE_BOUNDARY_RETRIEVAL
    state.receipt(0)['sourceVintageWindow'] = '2018 to 2022'
    state.receipt(0)['reDerivedAt'] = '2026-09-02T00:00:00Z'


def c06(state):
    state.identity['notes'] = 'legitimate extra key that the rule does not read'
    state.identity['scanRoots'] = ['scripts', 'tools', 'receipts']


def c07(state):
    state.manifest['receipts'] = []


def c08(state):
    state.manifest = None


ADVERSARIAL = [
    ('A01_pre_boundary_relabelled_to_mislabelled_window', a01, ['CODE_VINTAGE_UNRELABELLED']),
    ('A02_pre_boundary_relabelled_to_correct_window_without_rederive', a02, ['CODE_VINTAGE_UNVERIFIED']),
    ('A03_pre_boundary_en_dash_window', a03, ['CODE_VINTAGE_UNRELABELLED']),
    ('A04_pre_boundary_to_spelling_window', a04, ['CODE_VINTAGE_UNRELABELLED']),
    ('A05_pre_boundary_trailing_space_window', a05, ['CODE_VINTAGE_UNRELABELLED']),
    ('A06_pre_boundary_unrecognised_window', a06, ['CODE_VINTAGE_UNKNOWN_WINDOW']),
    ('A07_vintage_boundary_date_missing', a07, ['CODE_VINTAGE_CONFIG_MISSING']),
    ('A08_county_set_empty', a08, ['CODE_COUNTY_SET_EMPTY']),
    ('A09_county_outside_known_set', a09, ['CODE_COUNTY_UNRESOLVED']),
    ('A10_county_transposed', a10, ['CODE_ARTIFACT_HASH_MISMATCH', 'CODE_COUNTY_TRANSPOSED']),
    ('A11_artifact_hash_mismatch', a11, ['CODE_ARTIFACT_HASH_MISMATCH']),
    ('A12_artifact_missing', a12, ['CODE_ARTIFACT_MISSING']),
    ('A13_artifact_unsafe_path', a13, ['CODE_UNSAFE_PATH']),
    ('A14_retrieved_missing', a14, ['CODE_PROVENANCE_MISSING']),
    ('A15_retrieved_naive_timestamp', a15, ['CODE_PROVENANCE_MISSING']),
    ('A16_pointer_is_copy', a16, ['CODE_POINTER_IS_COPY', 'CODE_POINTER_UNBOUND']),
    ('A17_pointer_body_with_appended_comment', a17, ['CODE_POINTER_IS_COPY']),
    ('A18_canonical_drift_appended_comment', a18, ['CODE_CANONICAL_DRIFT']),
    ('A19_third_copy_in_undeclared_top_dir', a19, ['CODE_GATE_THIRD_COPY']),
    ('A20_scan_root_invalid', a20, ['CODE_SCAN_ROOT_INVALID']),
    ('A21_canonical_missing', a21, ['CODE_CANONICAL_MISSING']),
    ('A22_identity_unreadable', a22, ['CODE_IDENTITY_UNREADABLE']),
]

CONTROLS = [
    ('C1_clean_post_boundary_mislabelled_window', c01, []),
    ('C2_pre_boundary_rederived_exactly_at_boundary', c02, []),
    ('C3_pre_boundary_rederived_after_boundary', c03, []),
    ('C4_post_boundary_correct_window_without_rederive', c04, []),
    ('C5_window_written_with_to_and_rederived', c05, []),
    ('C6_identity_with_extra_key_and_extra_scan_root', c06, []),
    ('C7_empty_receipts_array', c07, []),
    ('C8_no_manifest_identity_only', c08, []),
]


class GateIdentityProbeTests(unittest.TestCase):
    def test_api_surface_is_present(self):
        self.assertTrue(callable(getattr(gate_identity, 'check_identity', None)))
        self.assertTrue(callable(getattr(gate_identity, 'git_blob_sha1', None)))

    def test_adversarial_probes_are_refused_with_the_exact_code_set(self):
        self.assertEqual(len(ADVERSARIAL), 22)
        for name, mutate, expected in ADVERSARIAL:
            with self.subTest(probe=name):
                observed = run_case(mutate)
                self.assertEqual(
                    observed,
                    sorted(expected),
                    msg='probe ' + name + ' observed ' + repr(observed) + ' expected ' + repr(sorted(expected)),
                )

    def test_legitimate_controls_are_accepted(self):
        self.assertEqual(len(CONTROLS), 8)
        for name, mutate, expected in CONTROLS:
            with self.subTest(probe=name):
                observed = run_case(mutate)
                self.assertEqual(
                    observed,
                    sorted(expected),
                    msg='control ' + name + ' observed ' + repr(observed) + ' expected an empty refusal set',
                )


if __name__ == '__main__':
    unittest.main()
