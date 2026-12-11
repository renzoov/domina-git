#!/usr/bin/env bash
# Una solución, para «node herramientas/escenarios.mjs vivo nada-roto-a-main» (no va en el zip). Corre dentro de recetario.
set -e
gh api "repos/$(gh repo view --json nameWithOwner -q .nameWithOwner)/rulesets" -X POST --input - >/dev/null <<'EOF'
{"name": "Proteger main", "target": "branch", "enforcement": "active",
 "conditions": {"ref_name": {"include": ["~DEFAULT_BRANCH"], "exclude": []}},
 "rules": [
  {"type": "pull_request", "parameters": {"required_approving_review_count": 0, "dismiss_stale_reviews_on_push": false, "require_code_owner_review": false, "require_last_push_approval": false, "required_review_thread_resolution": false}},
  {"type": "required_status_checks", "parameters": {"strict_required_status_checks_policy": false, "required_status_checks": [{"context": "enlaces"}]}}
 ]}
EOF
git switch -q limonada
sed -i 's/limonda.html/limonada.html/' index.html
git commit -qam "Arregla el enlace a la limonada"
git push -q
sleep 15
gh pr checks 1 --watch >/dev/null 2>&1 || true
gh pr merge 1 --squash --delete-branch >/dev/null
git switch -q main
git pull -q
sleep 10
