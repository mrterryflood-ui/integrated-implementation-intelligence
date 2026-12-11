#!/usr/bin/env python3
"""DIS recovery preparation worker: preflight or encrypted consistent export.

REVIEW CANDIDATE. No source activation, role mutation, DB restore, application
cutover, provider API mutation, or automatic deletion is implemented here.
Export refuses the original production endpoint; it requires a separately
approved, immutable current-data child branch with a read-only endpoint.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import secrets
import signal
import struct
import subprocess
import sys
import tarfile
import tempfile
import time
from datetime import datetime, timezone
from urllib.parse import urlparse, unquote, parse_qsl
from urllib.request import Request, urlopen
from urllib.error import HTTPError

MAGIC = b"DISBK01\n"
CHUNK = 1024 * 1024
MAX_ARCHIVE = 512 * 1024 * 1024
ORIGINAL_HOST = "ep-floral-cake-b86py2xn.c-14.us-east-1.aws.neon.tech"
PROJECT = "shy-term-41145132"
ORIGINAL_BRANCH = "br-restless-fire-b8qxk6ah"
BUCKET = "privateoriginals-23xrka0j"
ENDPOINT = "https://t3.storageapi.dev"
SOURCE_CA_BUNDLE = Path("/etc/ssl/certs/ca-certificates.crt")
EXPECTED_FINGERPRINT = "3dbb6e4ba9f1aee59dbdbee45f4020210aafc7f3013dc090a8d925b8f2d80e06"
START = time.monotonic()


class RecoveryHold(RuntimeError):
    pass


def require(test, code):
    if not test:
        raise RecoveryHold(code)


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def digest(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def emit(event, **fields):
    print(json.dumps({"schema": "dis-recovery-worker-v1", "at": timestamp(),
                      "event": event, **fields}, sort_keys=True), flush=True)


def remaining():
    # A local client deadline; the separate provider quota is mandatory too.
    left = 5400 - (time.monotonic() - START)
    require(left > 0, "LOCAL_90_MINUTE_LIMIT")
    return max(1, int(left))


def key_bytes():
    value = os.environ.get("DIS_RECOVERY_ARCHIVE_KEY", "")
    require(len(value) == 64, "KEY_FORMAT")
    try:
        key = bytes.fromhex(value)
    except ValueError:
        raise RecoveryHold("KEY_FORMAT") from None
    require(hashlib.sha256(key).hexdigest() == EXPECTED_FINGERPRINT,
            "DURABLE_KEY_FINGERPRINT_MISMATCH")
    return key


def context_digest(context):
    # AAD is authenticated but visible in the stored file. Keep full provenance
    # inside the encrypted tar; only its canonical digest belongs in the header.
    return hashlib.sha256(json.dumps(context, sort_keys=True,
                                     separators=(",", ":")).encode()).hexdigest()


def encrypt_file(src, dst, key, context):
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    require(Path(src).stat().st_size <= MAX_ARCHIVE, "ARCHIVE_SIZE_LIMIT")
    nonce = secrets.token_bytes(12)
    header = json.dumps({"version": 1, "keyVersion": "v1-20261208-r2",
                         "algorithm": "AES-256-GCM", "nonce": nonce.hex(),
                         "keyFingerprint": hashlib.sha256(key).hexdigest(),
                         "createdAt": timestamp(), "contextSha256": context_digest(context)},
                        sort_keys=True, separators=(",", ":")).encode()
    enc = Cipher(algorithms.AES(key), modes.GCM(nonce)).encryptor()
    enc.authenticate_additional_data(header)
    with Path(src).open("rb") as incoming, Path(dst).open("xb") as outgoing:
        outgoing.write(MAGIC + struct.pack(">I", len(header)) + header)
        for block in iter(lambda: incoming.read(CHUNK), b""):
            outgoing.write(enc.update(block))
        outgoing.write(enc.finalize())
        outgoing.write(enc.tag)
    os.chmod(dst, 0o600)


def decrypt_file(src, dst, key):
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    with Path(src).open("rb") as incoming:
        require(incoming.read(8) == MAGIC, "ARCHIVE_MAGIC")
        size_bytes = incoming.read(4)
        require(len(size_bytes) == 4, "ARCHIVE_HEADER_LENGTH")
        size = struct.unpack(">I", size_bytes)[0]
        require(0 < size < 65536, "ARCHIVE_HEADER_SIZE")
        header = incoming.read(size)
        require(len(header) == size, "ARCHIVE_HEADER_TRUNCATED")
        metadata = json.loads(header)
        require(metadata.get("algorithm") == "AES-256-GCM" and metadata.get("version") == 1,
                "ARCHIVE_VERSION")
        require(metadata.get("keyFingerprint") == hashlib.sha256(key).hexdigest(),
                "ARCHIVE_KEY_FINGERPRINT")
        body_start = incoming.tell()
        incoming.seek(-16, 2)
        body_end = incoming.tell()
        require(0 <= body_end - body_start <= MAX_ARCHIVE, "ARCHIVE_BODY_SIZE")
        tag = incoming.read(16)
        dec = Cipher(algorithms.AES(key), modes.GCM(bytes.fromhex(metadata["nonce"]), tag)).decryptor()
        dec.authenticate_additional_data(header)
        incoming.seek(body_start)
        created = False
        try:
            with Path(dst).open("xb") as outgoing:
                created = True
                os.chmod(dst, 0o600)
                while incoming.tell() < body_end:
                    outgoing.write(dec.update(incoming.read(min(CHUNK, body_end - incoming.tell()))))
                outgoing.write(dec.finalize())
        except BaseException:
            if created:
                Path(dst).unlink(missing_ok=True)
            raise
    return metadata


def storage():
    import boto3
    from botocore.config import Config
    require(os.environ.get("DIS_RECOVERY_S3_ENDPOINT") == ENDPOINT, "WRONG_ARCHIVE_ENDPOINT")
    require(os.environ.get("DIS_RECOVERY_S3_BUCKET") == BUCKET, "WRONG_ARCHIVE_BUCKET")
    return boto3.client("s3", endpoint_url=ENDPOINT,
                        region_name=os.environ["DIS_RECOVERY_S3_REGION"],
                        aws_access_key_id=os.environ["DIS_RECOVERY_S3_ACCESS_KEY_ID"],
                        aws_secret_access_key=os.environ["DIS_RECOVERY_S3_SECRET_ACCESS_KEY"],
                        config=Config(signature_version="s3v4", connect_timeout=15,
                                      read_timeout=60, retries={"max_attempts": 2},
                                      s3={"addressing_style": "virtual"}))


def upload_and_verify(client, source, object_key, key, work, plain_hash):
    require(object_key.startswith("recovery/20261208/"), "WRONG_ARCHIVE_PREFIX")
    with Path(source).open("rb") as body:
        client.put_object(Bucket=BUCKET, Key=object_key, Body=body,
                          ContentType="application/octet-stream", IfNoneMatch="*")
    fetched = work / "downloaded.aesgcm"
    with fetched.open("xb") as output:
        client.download_fileobj(BUCKET, object_key, output)
    require(digest(fetched) == digest(source), "CIPHERTEXT_READBACK_MISMATCH")
    restored = work / "authenticated-readback.tar"
    decrypt_file(fetched, restored, key)
    require(digest(restored) == plain_hash, "PLAINTEXT_READBACK_MISMATCH")
    public_url = f"https://{BUCKET}.t3.storageapi.dev/{object_key}"
    denied = None
    try:
        with urlopen(Request(public_url, method="GET"), timeout=15) as response:
            denied = response.status
    except HTTPError as exc:
        denied = exc.code
    require(denied in (403, 404), "ARCHIVE_ANONYMOUS_ACCESS_NOT_DENIED")
    return {"objectKey": object_key, "ciphertextSha256": digest(source),
            "plaintextSha256": plain_hash, "bytes": Path(source).stat().st_size,
            "anonymousStatus": denied, "downloadDecryptHashMatch": True,
            "keyFingerprint": EXPECTED_FINGERPRINT}


def source_ca_bundle():
    require(SOURCE_CA_BUNDLE.is_file()
            and os.access(SOURCE_CA_BUNDLE, os.R_OK)
            and SOURCE_CA_BUNDLE.stat().st_size > 0,
            "SOURCE_CA_BUNDLE_UNAVAILABLE")
    return str(SOURCE_CA_BUNDLE)


def connection_fields(url, *, source=False):
    """Parse once; never pass a raw URI or unreviewed libpq options onward."""
    require(isinstance(url, str) and url.startswith(("postgres://", "postgresql://"))
            and len(url) <= 16384 and not any(ord(c) < 32 or ord(c) == 127 for c in url),
            "DATABASE_URL_FORMAT")
    try:
        parsed = urlparse(url)
        port = parsed.port or 5432
        query = parse_qsl(parsed.query, keep_blank_values=True, strict_parsing=True)
        user = unquote(parsed.username or "", errors="strict")
        password = unquote(parsed.password or "", errors="strict")
        database = unquote(parsed.path.lstrip("/"), errors="strict")
    except (ValueError, UnicodeError):
        raise RecoveryHold("DATABASE_URL_FORMAT") from None
    require(not parsed.fragment and port == 5432 and user and password
            and not any(ord(c) < 32 or ord(c) == 127 for c in user + password + database),
            "DATABASE_CONNECTION_FIELDS")
    require(len({key for key, _ in query}) == len(query)
            and all(key in ("sslmode", "channel_binding") for key, _ in query),
            "DATABASE_QUERY_OVERRIDE_FORBIDDEN")
    options = dict(query)
    require(options.get("sslmode", "require") in ("require", "verify-full")
            and options.get("channel_binding", "prefer") in ("prefer", "require"),
            "DATABASE_TLS_QUERY_UNSUPPORTED")
    if source:
        expected = os.environ.get("DIS_RECOVERY_SOURCE_EXPECTED_HOST")
        require(expected and parsed.hostname == expected, "SOURCE_HOST_BINDING")
        require(parsed.hostname != ORIGINAL_HOST and parsed.hostname.endswith(".neon.tech"),
                "ORIGINAL_ENDPOINT_FORBIDDEN")
        require("-pooler" not in parsed.hostname, "POOLED_EXPORT_FORBIDDEN")
        require(database == "neondb", "SOURCE_DATABASE_BINDING")
    else:
        require(parsed.hostname == "postgres.railway.internal" and database == "railway",
                "DESTINATION_MUST_BE_APPROVED_PRIVATE_DATABASE")
    return {"host": parsed.hostname, "port": port, "dbname": database, "user": user,
            "password": password, "channel_binding": options.get("channel_binding", "prefer")}


def db_connect(url, *, source=False):
    import psycopg
    fields = connection_fields(url, source=source)
    # Explicit host does not cancel an inherited PGHOSTADDR or PGSERVICE. The
    # worker is single-purpose: image metadata is allowed, libpq defaults are not.
    require(not any(name.startswith("PG") and name not in ("PGDATA", "PG_MAJOR", "PG_VERSION")
                    for name in os.environ), "INHERITED_LIBPQ_CONFIGURATION")
    tls = {"sslmode": "verify-full", "sslrootcert": source_ca_bundle()} if source else {"sslmode": "require"}
    return psycopg.connect(**fields, **tls, connect_timeout=15,
                           application_name="dis-current-copy-recovery" if source else "dis-recovery-preflight",
                           autocommit=True)


def destination_preflight():
    with db_connect(os.environ["DIS_RECOVERY_DESTINATION_URL"]) as db:
        version = int(db.execute("SHOW server_version_num").fetchone()[0])
        require(180000 <= version < 190000, "DESTINATION_NOT_PG18")
        ssl = db.execute("SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()").fetchone()
        require(ssl and ssl[0], "DESTINATION_TLS_NOT_ACTIVE")
        count = db.execute("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace "
                           "WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') "
                           "AND n.nspname NOT LIKE 'pg_toast%'").fetchone()[0]
        require(count == 0, "DESTINATION_CONTAINS_TABLES_REVIEW_REQUIRED")
        return {"serverVersionNum": version, "tls": True, "userTableCount": count}


def native_env(url, work):
    ca_bundle = source_ca_bundle()
    fields = connection_fields(url, source=True)
    host, port = fields["host"], str(fields["port"])
    database, user, password = fields["dbname"], fields["user"], fields["password"]
    escape = lambda s: s.replace("\\", "\\\\").replace(":", "\\:")
    passfile = work / "source.pgpass"
    descriptor = os.open(passfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w") as output:
        output.write(":".join(map(escape, (host, port, database, user, password))) + "\n")
    # Do not give pg_dump the archive key, bucket credentials, destination URL,
    # loader overrides or ambient libpq configuration. PATH selects the reviewed
    # image's PG18 tools; no account home/service/password file is inherited.
    env = {"PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
           "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
           "PGHOST": host, "PGPORT": port, "PGDATABASE": database,
           "PGUSER": user, "PGPASSFILE": str(passfile), "PGSSLMODE": "verify-full",
           "PGSSLROOTCERT": ca_bundle,
           "PGCHANNELBINDING": fields["channel_binding"],
           "PGAPPNAME": "dis-current-copy-recovery", "PGCONNECT_TIMEOUT": "15"}
    return env


def native(command, env, work, name):
    # All raw stderr stays in a private file and then inside the encrypted tar.
    # Never emit libpq exceptions or pg_dump SQL/data/credentials into host logs.
    with (work / (name + ".stderr")).open("wb") as errors:
        result = subprocess.run(command, env=env, stdout=subprocess.DEVNULL, stderr=errors,
                                timeout=min(remaining(), 1800), check=False)
    require(result.returncode == 0, name.upper() + "_FAILED")


def export_catalog(db):
    from psycopg import sql
    roles = db.execute("SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,"
                       "rolreplication,rolbypassrls,rolconnlimit,rolconfig FROM pg_roles ORDER BY rolname").fetchall()
    members = db.execute("SELECT r.rolname,m.rolname,a.admin_option,a.inherit_option,a.set_option "
                         "FROM pg_auth_members a JOIN pg_roles r ON r.oid=a.roleid "
                         "JOIN pg_roles m ON m.oid=a.member ORDER BY 1,2").fetchall()
    extensions = db.execute("SELECT extname,extversion,n.nspname FROM pg_extension e "
                            "JOIN pg_namespace n ON n.oid=e.extnamespace ORDER BY extname").fetchall()
    tables = db.execute("SELECT n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,"
                        "pg_get_userbyid(c.relowner),c.relacl::text FROM pg_class c "
                        "JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') "
                        "AND n.nspname NOT IN ('pg_catalog','information_schema') "
                        "AND n.nspname NOT LIKE 'pg_toast%' ORDER BY 1,2").fetchall()
    policies = db.execute("SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check "
                          "FROM pg_policies ORDER BY schemaname,tablename,policyname").fetchall()
    reconciled = []
    for schema, table, kind, rls, forced, owner, acl in tables:
        remaining()
        table_id = sql.Identifier(schema, table)
        count = db.execute(sql.SQL("SELECT count(*) FROM ONLY {}").format(table_id)).fetchone()[0]
        query = sql.SQL("COPY (SELECT to_jsonb(t)::text FROM ONLY {} AS t "
                        "ORDER BY to_jsonb(t)::text COLLATE \"C\") TO STDOUT").format(table_id)
        h = hashlib.sha256()
        with db.cursor().copy(query) as rows:
            for block in rows:
                h.update(block)
        reconciled.append({"schema": schema, "table": table, "kind": kind, "rows": count,
                           "contentSha256": h.hexdigest(), "rls": rls, "forcedRls": forced,
                           "owner": owner, "acl": acl})
    sequences = db.execute("SELECT schemaname,sequencename,sequenceowner,data_type,start_value,"
                           "min_value,max_value,increment_by,cycle,cache_size,last_value "
                           "FROM pg_sequences ORDER BY schemaname,sequencename").fetchall()
    return {"roles": roles, "roleMemberships": members, "extensions": extensions,
            "tables": reconciled, "policies": policies, "sequences": sequences}


def export_source(work, provenance):
    require(provenance.get("projectId") == PROJECT, "SOURCE_PROJECT_PROVENANCE")
    require(provenance.get("parentId") == ORIGINAL_BRANCH, "SOURCE_PARENT_PROVENANCE")
    require(provenance.get("branchId") != ORIGINAL_BRANCH and provenance.get("parentLsn"),
            "CURRENT_COPY_PROVENANCE_REQUIRED")
    require(provenance.get("originalEndpointsDisabled") is True, "ORIGINAL_ENDPOINTS_NOT_FROZEN")
    require(provenance.get("quotaReadbackSeconds", 0) in range(1, 6301), "SOURCE_QUOTA_NOT_PROVEN")
    try:
        expiry = datetime.fromisoformat(provenance["copyExpiresAt"].replace("Z", "+00:00"))
        seconds_to_expiry = (expiry - datetime.now(timezone.utc)).total_seconds()
    except (KeyError, TypeError, ValueError):
        raise RecoveryHold("SOURCE_COPY_EXPIRY_NOT_PROVEN") from None
    require(60 < seconds_to_expiry <= 6600, "SOURCE_COPY_EXPIRY_OUTSIDE_WINDOW")
    source_url = os.environ["DIS_RECOVERY_SOURCE_URL"]
    with db_connect(source_url, source=True) as db:
        require(db.execute("SELECT current_database()").fetchone()[0] == "neondb", "SOURCE_DATABASE_BINDING")
        unexpected = db.execute("SELECT datname FROM pg_database WHERE datallowconn AND NOT datistemplate "
                                "AND datname NOT IN ('postgres','neondb')").fetchall()
        require(not unexpected, "ADDITIONAL_SOURCE_DATABASES_NEED_EXPORT_REVIEW")
        require(db.execute("SELECT pg_is_in_recovery()").fetchone()[0] is True,
                "SOURCE_MUST_BE_PHYSICAL_READ_ONLY_ENDPOINT")
        db.execute("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")
        require(db.execute("SHOW transaction_read_only").fetchone()[0] == "on", "SOURCE_TRANSACTION_NOT_READ_ONLY")
        snapshot = db.execute("SELECT pg_export_snapshot()").fetchone()[0]
        env = native_env(source_url, work)
        native(["pg_dump", "--format=custom", "--snapshot=" + snapshot,
                "--file=" + str(work / "database.dump")], env, work, "pg_dump")
        native(["pg_dumpall", "--globals-only", "--no-role-passwords",
                "--file=" + str(work / "globals.sql")], env, work, "pg_dumpall")
        native(["pg_dump", "--schema-only", "--snapshot=" + snapshot,
                "--file=" + str(work / "schema.sql")], env, work, "pg_schema")
        catalog = export_catalog(db)
        db.execute("COMMIT")
    (work / "catalog.json").write_text(json.dumps(catalog, sort_keys=True, default=str))
    (work / "provenance.json").write_text(json.dumps(provenance, sort_keys=True))
    files = ["database.dump", "globals.sql", "schema.sql", "catalog.json", "provenance.json",
             "pg_dump.stderr", "pg_dumpall.stderr", "pg_schema.stderr"]
    manifest = {name: {"sha256": digest(work / name), "bytes": (work / name).stat().st_size}
                for name in files}
    (work / "manifest.json").write_text(json.dumps(manifest, sort_keys=True))
    archive = work / "current-source.tar"
    with tarfile.open(archive, "w") as tar:
        for name in files + ["manifest.json"]:
            tar.add(work / name, arcname=name, recursive=False)
    return archive, {"tables": len(catalog["tables"]),
                     "totalRowsAcrossPhysicalTables": sum(x["rows"] for x in catalog["tables"]),
                     "extensionCount": len(catalog["extensions"]),
                     "catalogSha256": digest(work / "catalog.json")}


def main():
    phase = os.environ.get("DIS_RECOVERY_PHASE", "preflight")
    require(phase in ("preflight", "export"), "PHASE_NOT_IMPLEMENTED")
    # Check the installed trust store before any preflight I/O or source access.
    # libpq verify-full does not select the Debian CA bundle automatically.
    source_ca_bundle()
    key = key_bytes()
    native_version = subprocess.run(["pg_dump", "--version"], capture_output=True,
                                    text=True, check=True, timeout=10).stdout.strip()
    require(" 18." in native_version, "PG18_CLIENT_REQUIRED")
    signal.signal(signal.SIGALRM, lambda *_: (_ for _ in ()).throw(RecoveryHold("LOCAL_90_MINUTE_LIMIT")))
    signal.alarm(5400)
    os.umask(0o077)
    client = storage()
    destination = destination_preflight()
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + secrets.token_hex(8)
    with tempfile.TemporaryDirectory(prefix="dis-recovery-") as temp:
        work = Path(temp)
        if phase == "preflight":
            plain = work / "synthetic.bin"
            plain.write_bytes(b"DIS recovery synthetic custody canary\n" + secrets.token_bytes(4096))
            summary = {"synthetic": True}
            provenance = {"phase": "preflight", "destinationService": "9082e8c0-6d3c-454e-b346-401cc7f804dc"}
        else:
            provenance = json.loads(os.environ["DIS_RECOVERY_SOURCE_PROVENANCE_JSON"])
            plain, summary = export_source(work, provenance)
        encrypted = work / "archive.aesgcm"
        encrypt_file(plain, encrypted, key, provenance)
        object_key = f"recovery/20261208/{run_id}/{phase}.aesgcm"
        receipt = upload_and_verify(client, encrypted, object_key, key, work, digest(plain))
        # Retain even the tiny encrypted canary until its explicit cleanup review;
        # there is no delete API call in this worker.
        emit("CUSTODY_PREFLIGHT_PASS" if phase == "preflight" else "CURRENT_EXPORT_ARCHIVED",
             phase=phase, nativeClient=native_version, destination=destination,
             reconciliation=summary, archive=receipt,
             sourceDisableReceipt="EXTERNAL_PROVIDER_CONTROL_REQUIRED",
             dataRestore="NOT_EXECUTED", applicationCutover="NOT_EXECUTED")
    signal.alarm(0)


if __name__ == "__main__":
    try:
        main()
    except BaseException as exc:
        # SQL exceptions, URLs, statements, subprocess stderr and data MUST NOT
        # be logged. Review codes are intentionally closed constants.
        code = str(exc) if isinstance(exc, RecoveryHold) else type(exc).__name__
        emit("HOLD", code=code, dataRestore="NOT_EXECUTED", applicationCutover="NOT_EXECUTED")
        sys.exit(1)
