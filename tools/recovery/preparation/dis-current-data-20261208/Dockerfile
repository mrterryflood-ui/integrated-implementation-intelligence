# Review candidate only. No service has been created from this Dockerfile.
# Official GitHub Packages tag 18 / 18.7, observed 2026-12-08; see README.
# The image has not been built or rehearsed by this candidate.
FROM ghcr.io/railwayapp-templates/postgres-ssl:18@sha256:58db2cf85929b832458a19d6b6f2cde349726cc4bcddc04fcef529cca9de5d63
USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-cryptography python3-boto3 python3-psycopg ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --chmod=0555 worker.py /opt/dis-recovery/worker.py
# This is an explicit client-only worker image. It does not run the database
# template's volume/bootstrap wrapper, start a database, or mount the DB volume.
ENTRYPOINT ["/usr/bin/tini", "-g", "--"]
CMD ["python3", "/opt/dis-recovery/worker.py"]
