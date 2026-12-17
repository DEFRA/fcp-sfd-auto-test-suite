#!/bin/sh

DIRECTORY="$PWD/allure-report"

# Saves the Allure history for the next run (read by bin/restore-allure-history.sh).
# The single-file report has no history folder, so a normal report is generated into
# a temp folder just for its history. Failures only warn and never change the exit code.
save_history() {
   RESULTS_PATH="${RESULTS_OUTPUT_S3_PATH%/}"
   HISTORY_PATH="${RESULTS_PATH%/*}/_allure-history/${PROFILE:-default}"

   echo "Saving Allure history to $HISTORY_PATH"
   if ! TMPDIR_HISTORY=$(mktemp -d); then
      echo "WARNING: could not create a temp folder, Allure history not saved"
      return 0
   fi

   if npx allure generate "$PWD/allure-results" --clean -o "$TMPDIR_HISTORY/report" > /dev/null \
      && [ -d "$TMPDIR_HISTORY/report/history" ] \
      && aws s3 cp --quiet "$TMPDIR_HISTORY/report/history" "$HISTORY_PATH/" --recursive; then
      echo "Allure history saved to $HISTORY_PATH"
   else
      echo "WARNING: could not save Allure history to $HISTORY_PATH, the next report will have no trend for this run"
   fi

   rm -rf "$TMPDIR_HISTORY"
   return 0
}

echo "Publishing test results to S3"

if [ -n "$RESULTS_OUTPUT_S3_PATH" ]; then
   if [ -d "$DIRECTORY" ]; then
      aws s3 cp --quiet "$DIRECTORY" "$RESULTS_OUTPUT_S3_PATH" --recursive
      PUBLISH_EXIT_CODE=$?
      echo "Test results published to $RESULTS_OUTPUT_S3_PATH"
      if [ $PUBLISH_EXIT_CODE -eq 0 ]; then
         save_history
      fi
   else
      echo "$DIRECTORY is not found"
      exit 1
   fi
else
   echo "RESULTS_OUTPUT_S3_PATH is not set"
   exit 1
fi
