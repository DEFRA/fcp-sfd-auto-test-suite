#!/bin/bash
set -u

# Copies the Allure history saved by the last run (see bin/publish-tests.sh) into
# allure-results/history so the report shows trends, flaky tests and retries.
# History is kept per profile next to the run folders:
#   <RESULTS_OUTPUT_S3_PATH without its last segment>/_allure-history/<profile>
# A missing or broken history never fails the run.

if [ -z "${RESULTS_OUTPUT_S3_PATH:-}" ]; then
  echo "WARNING: RESULTS_OUTPUT_S3_PATH is not set, skipping Allure history restore"
  exit 0
fi

RESULTS_PATH="${RESULTS_OUTPUT_S3_PATH%/}"
HISTORY_PATH="${RESULTS_PATH%/*}/_allure-history/${PROFILE:-default}"
HISTORY_DIR="$PWD/allure-results/history"

echo "Restoring Allure history from $HISTORY_PATH"

if ! mkdir -p "$HISTORY_DIR"; then
  echo "WARNING: could not create $HISTORY_DIR, skipping Allure history restore"
  exit 0
fi

if ! aws s3 cp --quiet "$HISTORY_PATH/" "$HISTORY_DIR/" --recursive; then
  echo "WARNING: could not restore Allure history from $HISTORY_PATH (normal on the first run), the report will have no trend"
  exit 0
fi

FILE_COUNT=$(find "$HISTORY_DIR" -type f | wc -l | tr -d ' ')
if [ "$FILE_COUNT" -eq 0 ]; then
  echo "WARNING: no Allure history found at $HISTORY_PATH (normal on the first run)"
else
  echo "Restored $FILE_COUNT Allure history file(s) from $HISTORY_PATH"
fi
exit 0
