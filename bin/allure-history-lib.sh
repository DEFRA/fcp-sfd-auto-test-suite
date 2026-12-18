# Shared by bin/restore-allure-history.sh (bash) and bin/publish-tests.sh (sh), so it
# must stay POSIX sh. It is sourced, so its variables are global: keep the ah_ prefix.
#
# Layout in S3, next to the run folders:
#   <results root>/_allure-history/<profile>/runs/<run id>/   history saved by one run
#   <results root>/_allure-history/<profile>/latest           id of the newest complete history
#
# A run uploads its own history folder first and only then points "latest" at it, so a
# failed or partial upload never replaces a good history. Nothing is ever deleted.

allure_history_path() {
  ah_results_path="${RESULTS_OUTPUT_S3_PATH%/}"
  printf '%s\n' "${ah_results_path%/*}/_allure-history/${PROFILE:-default}"
}

# The run id is the last segment of RESULTS_OUTPUT_S3_PATH.
allure_history_run_id() {
  ah_results_path="${RESULTS_OUTPUT_S3_PATH%/}"
  printf '%s\n' "${ah_results_path##*/}"
}

# Prints the run id in $1/latest.
# Returns 0 if found, 1 if there is no history yet, 2 on any other error.
read_latest_history_id() {
  ah_err_file=$(mktemp) || return 2
  if ah_id=$(aws s3 cp --no-progress "$1/latest" - 2>"$ah_err_file"); then
    rm -f "$ah_err_file"
    ah_id=$(printf '%s' "$ah_id" | tr -d '[:space:]')
    if [ -z "$ah_id" ]; then
      echo "$1/latest is empty" >&2
      return 2
    fi
    printf '%s\n' "$ah_id"
    return 0
  fi
  if grep -Eq '\(404\)|NoSuchKey|does not exist' "$ah_err_file"; then
    rm -f "$ah_err_file"
    return 1
  fi
  cat "$ah_err_file" >&2
  rm -f "$ah_err_file"
  return 2
}

# Downloads the history saved by run $2 under $1 into folder $3, replacing it.
# Downloads next to $3 first and then renames, so a failed or partial download
# leaves $3 as it was.
download_history() {
  ah_parent=$(dirname "$3")
  mkdir -p "$ah_parent" || return 1
  ah_tmp=$(mktemp -d "$ah_parent/.history-download.XXXXXX") || return 1
  if aws s3 cp --only-show-errors "$1/runs/$2/" "$ah_tmp/" --recursive && [ -n "$(ls -A "$ah_tmp")" ]; then
    if rm -rf "$3" && mv "$ah_tmp" "$3"; then
      return 0
    fi
  fi
  rm -rf "$ah_tmp"
  return 1
}