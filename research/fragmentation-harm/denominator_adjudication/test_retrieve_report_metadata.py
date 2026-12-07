"""Offline regressions for archive-driven publisher acquisition; no real network."""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch
import urllib.error
import urllib.request
from zipfile import ZipFile

import retrieve_report_metadata as retrieval


EXPORT_URL = 'https://statecancerprofiles.cancer.gov/incidencerates/index.php?output=1&statefips=48'
STANDARD_URL = 'https://seer.cancer.gov/stdpopulations/stdpop.20ages.html'
STEMS = ('hinds_all', 'hinds_late', 'harris_all', 'harris_late')


class Response:
    def __init__(self, url, body=b'County,Rate\nSynthetic,12\n', status=200, headers=None):
        self.url, self.status = url, status
        self.headers = {'content-type': 'text/csv', **(headers or {})}
        self.body = io.BytesIO(body)
        self.reads = 0

    def read1(self, amount):
        self.reads += 1
        return self.body.read(amount)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.body.close()


class MetadataRetrievalTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='metadata-retrieval-test-')
        self.root = Path(self.directory.name)
        self.addCleanup(self.directory.cleanup)

    def archive(self, body=None):
        path = self.root / 'synthetic.zip'
        if body is None:
            body = b'<a href="/incidencerates/index.php?output=1&amp;statefips=48">Export Data</a>'
        with ZipFile(path, 'w') as archive:
            for stem in STEMS:
                archive.writestr('originals/' + stem + '.html', body)
        return path

    def test_valid_original_workflow_keeps_six_outputs_and_hashed_receipts(self):
        archive = self.archive()
        destination = self.root / 'out'
        body = b'SYNTHETIC OFFLINE SOURCE BYTES\n'
        opener = Mock()
        opener.open.side_effect = lambda url, timeout: Response(url, body)
        with patch.object(retrieval.urllib.request, 'build_opener', return_value=opener), contextlib.redirect_stdout(io.StringIO()):
            retrieval.main([str(archive), '--out', str(destination)])
        receipts = json.loads((destination / 'export_and_standard_retrieval_receipt.json').read_text())
        self.assertEqual(len(receipts), 6)
        self.assertEqual({item['id'] for item in receipts}, {stem + '_export' for stem in STEMS} | {'standard19', 'standard20'})
        self.assertEqual(opener.open.call_count, 6)
        for call in opener.open.call_args_list:
            self.assertEqual(call.kwargs['timeout'], 20)
        for receipt in receipts:
            self.assertEqual((destination / receipt['path']).read_bytes(), body)
            self.assertEqual(receipt['sha256'], hashlib.sha256(body).hexdigest())
            self.assertEqual(receipt['bytes'], len(body))
            self.assertEqual(receipt['http_status'], 200)
            self.assertFalse(receipt['historical_definition_availability_proven'])

    def test_valid_exact_origins_keep_public_source_bytes(self):
        for url in (EXPORT_URL, STANDARD_URL):
            with self.subTest(url=url):
                response = Response(url, b'valid', headers={'Content-Length': '5'})
                opener = Mock()
                opener.open.return_value = response
                with patch.object(retrieval.urllib.request, 'build_opener', return_value=opener):
                    receipt = retrieval.retrieve('valid_export', url, self.root)
                self.assertNotIn('error', receipt)
                self.assertEqual((self.root / 'valid_export.csv').read_bytes(), b'valid')

    def test_unapproved_urls_are_rejected_before_opener_creation_or_output_write(self):
        marker = self.root / 'synthetic-marker.txt'
        marker.write_text('SYNTHETIC LOCAL FILE - NO PRIVATE DATA')
        urls = (
            marker.as_uri(), 'http://statecancerprofiles.cancer.gov/report',
            'https://example.test/export', 'https://127.0.0.1/private',
            'https://statecancerprofiles.cancer.gov.example.test/report',
            'https://synthetic@statecancerprofiles.cancer.gov/report',
            'https://statecancerprofiles.cancer.gov:443/report',
            'https://seer.cancer.gov/report#fragment', 'https://seer.cancer.gov/report#',
            'https://seer.cancer.gov\\@example.test/report',
            ' https://seer.cancer.gov/report', 'https://seer.cancer.gov/\nreport',
            'https://[malformed/report', 'https://seer.cancer.gov/' + 'a' * 8192,
        )
        destination = self.root / 'blocked_export.csv'
        destination.write_bytes(b'EXISTING ORIGINAL')
        for url in urls:
            with self.subTest(url=url[:100]), patch.object(retrieval.urllib.request, 'build_opener') as factory:
                receipt = retrieval.retrieve('blocked_export', url, self.root)
                self.assertIn('error', receipt)
                self.assertNotIn('path', receipt)
                factory.assert_not_called()
                self.assertEqual(destination.read_bytes(), b'EXISTING ORIGINAL')

    def test_archive_absolute_file_and_offsite_links_fail_before_transport(self):
        for href in ('file:///synthetic-only/no-private-file', 'https://example.test/data', '//example.test/data'):
            with self.subTest(href=href), patch.object(retrieval.urllib.request, 'build_opener') as factory:
                archive = self.archive(('<a href="' + href + '">Export Data</a>').encode())
                with self.assertRaises(ValueError):
                    retrieval.retrieval_jobs(archive)
                factory.assert_not_called()

    def test_redirect_handler_never_dispatches_redirect_destination(self):
        for code in (301, 302, 303, 307, 308):
            for target in (STANDARD_URL, 'https://example.test/private', 'file:///synthetic-marker'):
                with self.subTest(code=code, target=target):
                    handler = retrieval.NoSourceRedirects()
                    handler.parent = Mock()
                    req = urllib.request.Request(EXPORT_URL)
                    req.timeout = 20
                    with self.assertRaises((ValueError, urllib.error.HTTPError)):
                        getattr(handler, 'http_error_' + str(code))(
                            req, io.BytesIO(b''), code, 'Redirect', {'location': target})
                    handler.parent.open.assert_not_called()

    def test_unexpected_final_url_and_status_are_rejected_before_body_read(self):
        for url, status in ((STANDARD_URL, 200), ('file:///synthetic-marker', 200), (EXPORT_URL, 302), (EXPORT_URL, 500)):
            with self.subTest(url=url, status=status):
                response = Response(url, status=status)
                opener = Mock()
                opener.open.return_value = response
                with patch.object(retrieval.urllib.request, 'build_opener', return_value=opener):
                    receipt = retrieval.retrieve('rejected_export', EXPORT_URL, self.root)
                self.assertIn('error', receipt)
                self.assertEqual(response.reads, 0)
                self.assertFalse((self.root / 'rejected_export.csv').exists())

    def test_actual_bytes_are_bounded_without_trusting_content_length(self):
        for headers in ({}, {'Content-Length': '9'}, {'Content-Length': 'many'}, {'Content-Length': '-1'}, {'Content-Length': '2'}):
            with self.subTest(headers=headers):
                response = Response(EXPORT_URL, b'123456789', headers=headers)
                opener = Mock()
                opener.open.return_value = response
                with patch.object(retrieval, 'MAX_SOURCE_BYTES', 8), patch.object(retrieval.urllib.request, 'build_opener', return_value=opener):
                    receipt = retrieval.retrieve('oversize_export', EXPORT_URL, self.root)
                self.assertIn('error', receipt)
                self.assertFalse((self.root / 'oversize_export.csv').exists())

    def test_exact_byte_limit_is_accepted_and_truncation_is_rejected(self):
        for body, declared, accept in ((b'12345678', '8', True), (b'1234', '8', False)):
            with self.subTest(declared=declared, body=body):
                response = Response(EXPORT_URL, body, headers={'Content-Length': declared})
                opener = Mock()
                opener.open.return_value = response
                with patch.object(retrieval, 'MAX_SOURCE_BYTES', 8), patch.object(retrieval.urllib.request, 'build_opener', return_value=opener):
                    receipt = retrieval.retrieve('boundary_export', EXPORT_URL, self.root)
                self.assertEqual('error' not in receipt, accept)
                if accept:
                    self.assertEqual((self.root / 'boundary_export.csv').read_bytes(), body)
                else:
                    self.assertEqual((self.root / 'boundary_export.csv').read_bytes(), b'12345678')

    def test_total_deadline_and_network_timeout_preserve_error_receipts(self):
        response = Response(EXPORT_URL, b'synthetic')
        opener = Mock()
        opener.open.return_value = response
        with patch.object(retrieval.urllib.request, 'build_opener', return_value=opener), patch.object(retrieval.time, 'monotonic', side_effect=[0, 0, 31]):
            receipt = retrieval.retrieve('deadline_export', EXPORT_URL, self.root)
        self.assertIn('deadline exceeded', receipt['error'])
        self.assertFalse((self.root / 'deadline_export.csv').exists())
        for error in (TimeoutError('Synthetic timeout'), urllib.error.HTTPError(EXPORT_URL, 503, 'Synthetic unavailable', {}, None)):
            opener.open.side_effect = error
            with patch.object(retrieval.urllib.request, 'build_opener', return_value=opener):
                receipt = retrieval.retrieve('timeout_export', EXPORT_URL, self.root)
            self.assertIn('error', receipt)
            self.assertFalse((self.root / 'timeout_export.csv').exists())
            if isinstance(error, urllib.error.HTTPError):
                self.assertEqual(receipt['http_status'], 503)

    def test_malformed_ambiguous_and_oversized_archive_reports_fail_closed(self):
        for body in (b'no export', b'<a href="/one">Export Data</a><a href="/two">Export Data</a>', b'\xff'):
            with self.subTest(body=body), self.assertRaises((ValueError, UnicodeDecodeError)):
                retrieval.retrieval_jobs(self.archive(body))
        with patch.object(retrieval, 'MAX_SOURCE_BYTES', 16), self.assertRaisesRegex(ValueError, 'Archived report exceeds'):
            retrieval.retrieval_jobs(self.archive(b'a' * 17))


if __name__ == '__main__':
    unittest.main()
