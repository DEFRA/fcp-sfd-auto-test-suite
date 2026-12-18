#!/bin/sh

DIRECTORY="$PWD/allure-report"

# Saves the Allure history for the next run (read by bin/restore-allure-history.sh).
# The single-file report has no history folder, so a normal report is generated into
# a temp folder just for its history. It is uploaded to runs/<run id>/ and only then
# is "latest" pointed at it (see bin/allure-history-lib.sh). If another run saved
# history since this one restored it, this run adds itself on top of that one instead.
# Failures only warn and never change the exit code.
save_history() {
   LIB="$(dirname "$0")/allure-history-lib.sh"
   if [ ! -f "$LIB" ]; then
      echo "WARNING: $LIB not found, Allure history not saved"
      return 0
   fi
   # shellcheck source=bin/allure-history-lib.sh
   . "$LIB"

   HISTORY_PATH=$(allure_history_path)
   HISTORY_RUN_ID=$(allure_history_run_id)
   HISTORY_DIR="$PWD/allure-results/history"
   # Id of the history restored at the start of this run, empty if none was.
   BASE_ID=$(cat "$PWD/allure-results/.allure-history-base" 2>/dev/null | tr -d '[:space:]')

   echo "Saving Allure history to $HISTORY_PATH/runs/$HISTORY_RUN_ID"
   if ! TMPDIR_HISTORY=$(mktemp -d); then
      echo "WARNING: could not create a temp folder, Allure history not saved"
      return 0
   fi

   ATTEMPT=1
   while :; do
      LATEST_ID=$(read_latest_history_id "$HISTORY_PATH")
      if [ $? -eq 2 ]; then
         echo "WARNING: could not read $HISTORY_PATH/latest, Allure history not saved"
         break
      fi

      if [ -n "$LATEST_ID" ] && [ "$LATEST_ID" != "$BASE_ID" ]; then
         echo "Newer Allure history found ($LATEST_ID), adding this run to it"
         if ! download_history "$HISTORY_PATH" "$LATEST_ID" "$HISTORY_DIR"; then
            echo "WARNING: could not download Allure history from $HISTORY_PATH/runs/$LATEST_ID, Allure history not saved"
            break
         fi
      fi
      BASE_ID=$LATEST_ID

      if ! npx allure generate "$PWD/allure-results" --clean -o "$TMPDIR_HISTORY/report" > /dev/null \
         || [ ! -d "$TMPDIR_HISTORY/report/history" ]; then
         echo "WARNING: could not generate the Allure history, previous history kept"
         break
      fi

      if ! aws s3 cp --only-show-errors "$TMPDIR_HISTORY/report/history" "$HISTORY_PATH/runs/$HISTORY_RUN_ID/" --recursive; then
         echo "WARNING: could not upload Allure history to $HISTORY_PATH/runs/$HISTORY_RUN_ID, previous history kept"
         break
      fi

      # Only move "latest" if no other run saved history while this one was uploading.
      LATEST_ID=$(read_latest_history_id "$HISTORY_PATH")
      if [ $? -eq 2 ]; then
         echo "WARNING: could not read $HISTORY_PATH/latest, previous history kept"
         break
      fi
      if [ "$LATEST_ID" = "$BASE_ID" ]; then
         if printf '%s\n' "$HISTORY_RUN_ID" | aws s3 cp --only-show-errors - "$HISTORY_PATH/latest"; then
            echo "Allure history saved to $HISTORY_PATH/runs/$HISTORY_RUN_ID"
         else
            echo "WARNING: could not update $HISTORY_PATH/latest, previous history kept"
         fi
         break
      fi

      if [ "$ATTEMPT" -ge 3 ]; then
         echo "WARNING: other runs kept saving Allure history, gave up after $ATTEMPT attempts, previous history kept"
         break
      fi
      ATTEMPT=$((ATTEMPT + 1))
   done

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