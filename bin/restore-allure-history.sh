#!/bin/bash
set -u

# Copies the newest Allure history saved by an earlier run (see bin/publish-tests.sh)
# into allure-results/history so the report shows trends, flaky tests and retries.
# The id of the history used is written to allure-results/.allure-history-base so
# publish-tests.sh can tell if another run saved a newer one in the meantime.
# A missing or broken history never fails the run.

LIB="$(dirname "$0")/allure-history-lib.sh"
if [ ! -f "$LIB" ]; then
  echo "WARNING: $LIB not found, skipping Allure history restore"
  exit 0
fi
# shellcheck source=bin/allure-history-lib.sh
. "$LIB"

if [ -z "${RESULTS_OUTPUT_S3_PATH:-}" ]; then
  echo "WARNING: RESULTS_OUTPUT_S3_PATH is not set, skipping Allure history restore"
  exit 0
fi

RESULTS_DIR="$PWD/allure-results"
BASE_FILE="$RESULTS_DIR/.allure-history-base"
HISTORY_PATH=$(allure_history_path)
rm -f "$BASE_FILE"

echo "Restoring Allure history from $HISTORY_PATH"

LATEST_ID=$(read_latest_history_id "$HISTORY_PATH")
case $? in
  1)
    echo "WARNING: no Allure history found at $HISTORY_PATH (normal on the first run)"
    exit 0
    ;;
  2)
    echo "WARNING: could not read $HISTORY_PATH/latest, the report will have no trend"
    exit 0
    ;;
esac

if ! download_history "$HISTORY_PATH" "$LATEST_ID" "$RESULTS_DIR/history"; then
  echo "WARNING: could not download Allure history from $HISTORY_PATH/runs/$LATEST_ID, the report will have no trend"
  exit 0
fi

printf '%s\n' "$LATEST_ID" > "$BASE_FILE"
FILE_COUNT=$(find "$RESULTS_DIR/history" -type f | wc -l | tr -d ' ')
echo "Restored $FILE_COUNT Allure history file(s) from $HISTORY_PATH/runs/$LATEST_ID"
exit 0