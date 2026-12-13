# Phone tests (Maestro)

Flows that drive the installed release app on a connected phone and check the main screens work.

Run all: `maestro test .maestro/`  ·  one: `maestro test .maestro/my_foods.yaml`

Rules for these flows:
- Never use `clearState` or `clearKeychain`: the phone has real records, and clearing them deletes them.
- A flow that adds something removes it again before it ends.
- Bank-alert flows need test notifications, so they are run by `tools/test-bank-alerts.sh` (adb), not here.
