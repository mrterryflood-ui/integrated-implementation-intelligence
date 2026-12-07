"""Read report links carried by retained originals; preserve contemporary receipts.

Retrieved definitions are current observations, not proof of historic availability.
This script performs public GET requests only and does not alter the archive.
"""
from pathlib import Path
from zipfile import ZipFile
from html import unescape
import concurrent.futures
import datetime
import hashlib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request


APPROVED_HOSTS = frozenset(('statecancerprofiles.cancer.gov', 'seer.cancer.gov'))
MAX_SOURCE_BYTES = 8 * 1024 * 1024
REQUEST_TIMEOUT_SECONDS = 20
TRANSFER_DEADLINE_SECONDS = 30


def approved_source_url(url):
    """Archive links are data, not authority to access local or other sources."""
    if not isinstance(url, str) or len(url) > 8192 or any(
            ord(char) <= 32 or ord(char) == 127 or char == '\\' for char in url):
        raise ValueError('Malformed public-source URL')
    parsed = urllib.parse.urlsplit(url)
    if (parsed.scheme != 'https' or parsed.netloc.lower() not in APPROVED_HOSTS
            or parsed.fragment or '#' in url):
        raise ValueError('Public source must use an approved publisher HTTPS origin')
    return url


class NoSourceRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Refuse before urllib can issue any request to the redirect destination.
        raise ValueError('Public-source redirects are disabled; review the final URL')


def bounded_source_bytes(response, deadline):
    declared = response.headers.get('Content-Length')
    if declared is not None and (not declared.isdigit() or int(declared) > MAX_SOURCE_BYTES):
        raise ValueError('Public source exceeds the byte limit or declares an invalid length')
    chunks, size = [], 0
    while True:
        if time.monotonic() >= deadline:
            raise TimeoutError('Public-source transfer deadline exceeded')
        # HTTPResponse.read1 performs at most one underlying read; read(n) can
        # wait indefinitely for n bytes from a peer sending a slow trickle.
        chunk = response.read1(min(65536, MAX_SOURCE_BYTES + 1 - size))
        if time.monotonic() >= deadline:
            raise TimeoutError('Public-source transfer deadline exceeded')
        if not chunk:
            break
        size += len(chunk)
        if size > MAX_SOURCE_BYTES:
            raise ValueError('Public source exceeds the byte limit')
        chunks.append(chunk)
    if declared is not None and size != int(declared):
        raise ValueError('Public-source body does not match its declared length')
    return b''.join(chunks)


def retrieve(key, url, destination):
    receipt = {'id': key, 'url': url, 'retrieved_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'historical_definition_availability_proven': False}
    try:
        approved_source_url(url)
        deadline = time.monotonic() + TRANSFER_DEADLINE_SECONDS
        opener = urllib.request.build_opener(NoSourceRedirects())
        with opener.open(url, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            if approved_source_url(response.url) != url or response.status != 200:
                raise ValueError('Unexpected public-source URL or HTTP status')
            raw = bounded_source_bytes(response, deadline)
            receipt.update(http_status=response.status, final_url=response.url,
                           content_type=response.headers.get('content-type'), bytes=len(raw))
            suffix = '.csv' if 'export' in key else '.html'
            path = destination / (key + suffix)
            path.write_bytes(raw)
            receipt.update(path=path.name, sha256=hashlib.sha256(raw).hexdigest())
    except urllib.error.HTTPError as error:
        receipt.update(http_status=error.code, error=str(error))
    except Exception as error:
        receipt.update(error=repr(error))
    return receipt


def retrieval_jobs(archive_path):
    jobs = []
    with ZipFile(archive_path) as archive:
        for stem in ('hinds_all', 'hinds_late', 'harris_all', 'harris_late'):
            with archive.open('originals/' + stem + '.html') as original:
                raw = original.read(MAX_SOURCE_BYTES + 1)
            if len(raw) > MAX_SOURCE_BYTES:
                raise ValueError('Archived report exceeds the byte limit')
            html = raw.decode()
            links = re.findall(r'<a[^>]+href=[\"\']([^\"\']+)[\"\'][^>]*>(.*?)</a>', html, re.S)
            exports = {unescape(url) for url, label in links if 'Export Data' in label}
            if len(exports) != 1:
                raise ValueError('Ambiguous export link in original ' + stem)
            url = urllib.parse.urljoin('https://statecancerprofiles.cancer.gov', exports.pop())
            jobs.append((stem + '_export', approved_source_url(url)))
    jobs.extend([
        ('standard20', 'https://seer.cancer.gov/stdpopulations/stdpop.20ages.html'),
        ('standard19', 'https://seer.cancer.gov/stdpopulations/stdpop.19ages.html')])
    return jobs


def main(argv=None):
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('archive')
    parser.add_argument('--out', required=True)
    args = parser.parse_args(argv)
    destination = Path(args.out)
    destination.mkdir(parents=True, exist_ok=True)
    jobs = retrieval_jobs(args.archive)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        receipts = list(pool.map(lambda job: retrieve(*job, destination), jobs))
    (destination / 'export_and_standard_retrieval_receipt.json').write_text(json.dumps(receipts, indent=2) + '\n')
    print(json.dumps(receipts, indent=2))


if __name__ == '__main__':
    main()
