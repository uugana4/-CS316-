#!/usr/bin/env bash
# Лаб 3: Story Point, Sprint талбаруудыг «Урам Backlog» самбарт нэмж утга онооно.
# Ажиллуулах: ~/Projects/uram хавтаснаас  bash scripts/plan-sprint1.sh
# Дахин ажиллуулж болно (байгаа талбарыг дахин үүсгэхгүй).
set -euo pipefail

OWNER="uugana4"
NUM=2

# ID  SP  Sprint
PLAN="
US-01 3 Sprint 1
US-02 5 Sprint 1
US-03 8 Sprint 1
US-04 2 Sprint 1
US-05 2 Sprint 1
US-06 1 Sprint 1
US-07 5 Sprint 1
US-08 3 Sprint 2
US-09 13 Sprint 2
US-10 3 Sprint 2
US-11 8 Sprint 2
US-12 3 Sprint 2
US-13 3 Sprint 2
US-14 3 Sprint 2
US-15 5 Sprint 2
"

# jq суулгаагүй байж болох тул gh-ийн өөрийн --jq-г ашиглана
fq() { gh project field-list "$NUM" --owner "$OWNER" --format json --jq "$1"; }

echo "== Талбарууд"
if [ -z "$(fq '.fields[] | select(.name=="Story Points") | .id')" ]; then
  gh project field-create "$NUM" --owner "$OWNER" --name "Story Points" --data-type NUMBER >/dev/null
  echo "   Story Points үүслээ"
else echo "   Story Points аль хэдийн байна"; fi
if [ -z "$(fq '.fields[] | select(.name=="Sprint") | .id')" ]; then
  gh project field-create "$NUM" --owner "$OWNER" --name "Sprint" --data-type SINGLE_SELECT \
    --single-select-options "Sprint 1,Sprint 2" >/dev/null
  echo "   Sprint үүслээ"
else echo "   Sprint аль хэдийн байна"; fi

PID=$(gh project view "$NUM" --owner "$OWNER" --format json --jq .id)
SP_FIELD=$(fq '.fields[] | select(.name=="Story Points") | .id')
SPR_FIELD=$(fq '.fields[] | select(.name=="Sprint") | .id')
OPT1=$(fq '.fields[] | select(.name=="Sprint") | .options[] | select(.name=="Sprint 1") | .id')
OPT2=$(fq '.fields[] | select(.name=="Sprint") | .options[] | select(.name=="Sprint 2") | .id')

# мөр бүр: "US-01<tab>item-id"
ITEMS=$(gh project item-list "$NUM" --owner "$OWNER" --format json --limit 100 \
  --jq '.items[] | (.content.title | split(" ")[0]) + "\t" + .id')

echo "== Утга оноож байна"
TOTAL1=0; TOTAL2=0
while read -r ID SP SPRINT_WORD SPRINT_NO; do
  [ -z "${ID:-}" ] && continue
  ITEM=$(printf '%s\n' "$ITEMS" | awk -F'\t' -v id="$ID" '$1==id {print $2; exit}')
  if [ -z "$ITEM" ]; then echo "   $ID самбарт олдсонгүй!"; exit 1; fi
  if [ "$SPRINT_NO" = "1" ]; then OPT=$OPT1; TOTAL1=$((TOTAL1+SP)); else OPT=$OPT2; TOTAL2=$((TOTAL2+SP)); fi
  gh project item-edit --id "$ITEM" --project-id "$PID" --field-id "$SP_FIELD" --number "$SP" >/dev/null
  gh project item-edit --id "$ITEM" --project-id "$PID" --field-id "$SPR_FIELD" --single-select-option-id "$OPT" >/dev/null
  echo "   $ID  $SP SP  Sprint $SPRINT_NO"
done <<< "$PLAN"

echo ""
echo "Sprint 1: $TOTAL1 SP (хүчин чадал 36)   Sprint 2: $TOTAL2 SP   Нийт: $((TOTAL1+TOTAL2)) SP"
