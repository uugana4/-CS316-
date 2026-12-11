#!/usr/bin/env bash
# Sprint 2: шинэ issue үүсгэж, самбарын SP / Sprint / Status талбарыг тохируулна (jq хэрэггүй)
set -euo pipefail
OWNER=uugana4; REPO=uugana4/-CS316-; PNUM=2

PID=$(gh project view "$PNUM" --owner "$OWNER" --format json --jq .id)
FIELDS=$(gh project field-list "$PNUM" --owner "$OWNER" --format json)
read -r SP_ID SPRINT_ID S2_OPT STATUS_ID TODO_OPT < <(node -e '
const f = JSON.parse(process.argv[1]).fields;
const by = (n) => f.find((x) => x.name === n);
const sprint = by("Sprint"), status = by("Status");
console.log(by("Story Points").id, sprint.id, sprint.options.find((o) => o.name === "Sprint 2").id,
  status.id, status.options.find((o) => o.name === "Todo").id);' "$FIELDS")

item_of() { gh project item-add "$PNUM" --owner "$OWNER" --url "$1" --format json --jq .id; }
plan() {
  local item; item=$(item_of "$1")
  gh project item-edit --project-id "$PID" --id "$item" --field-id "$SP_ID" --number "$2" >/dev/null
  gh project item-edit --project-id "$PID" --id "$item" --field-id "$SPRINT_ID" --single-select-option-id "$S2_OPT" >/dev/null
  gh project item-edit --project-id "$PID" --id "$item" --field-id "$STATUS_ID" --single-select-option-id "$TODO_OPT" >/dev/null
  echo "Sprint 2 ($2 SP): $1"
}
descope() {
  local item; item=$(item_of "$1")
  gh project item-edit --project-id "$PID" --id "$item" --field-id "$SPRINT_ID" --clear >/dev/null
  echo "Backlog: $1"
}
url_of() {
  gh issue list --repo "$REPO" --state all --limit 100 --json title,url \
    --jq ".[] | select(.title | startswith(\"$1 \")) | .url" | head -1
}
issue_url() { gh issue view "$1" --repo "$REPO" --json url --jq .url; }

for u in US-08 US-09 US-13 US-14 US-15; do descope "$(url_of "$u")"; done
plan "$(issue_url 33)" 2
plan "$(issue_url 26)" 2
for pair in "US-10 3" "US-11 8" "US-12 3"; do set -- $pair; plan "$(url_of "$1")" "$2"; done

US16=$(gh issue create --repo "$REPO" --label user-story --label "priority: high" \
  --title "US-16 Нэвтрэх түүх харах" \
  --body "Хүлээн авах шалгуур: docs/backlog.md → US-16. Лаб 10: нэвтрэх түүх.")
plan "$US16" 3
US17=$(gh issue create --repo "$REPO" --label user-story --label "priority: high" \
  --title "US-17 Гарах — токеныг сервер дээр хүчингүй болгох" \
  --body "Хүлээн авах шалгуур: docs/backlog.md → US-17. Лаб 10: гарах.")
plan "$US17" 3
IT=$(gh issue create --repo "$REPO" \
  --title "Integration тест: систем бүхэлдээ (Лаб 10)" \
  --body "Бүртгэл → нэвтрэх → алхалт → сорил → урамшуулал авах → дэлгүүр баталгаажуулах → үлдэгдэл/түүх → гарах → 401. Бодит Postgres, CI-д ажиллана.")
plan "$IT" 2
gh issue edit 26 --repo "$REPO" --add-label user-story --title "US-18 Нэвтрэх оролдлогын хязгаар (rate limit)"
echo "Дууслаа"
