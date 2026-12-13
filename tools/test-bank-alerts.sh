#!/bin/bash
# Posts test bank notifications on a connected phone (Wellth must have notification access), so
# the Hisab page shows "N payments from bank alerts". Review them in the app and tap Skip.
# Usage: tools/test-bank-alerts.sh [device-serial]
set -e
ADB="adb${1:+ -s $1}"
$ADB shell "cmd notification post -S bigtext -t 'Test Bank' wellth_t1 'Rs.149.00 debited from A/c XX0000 on 01-01-27 to VPA testcafe@okhdfc (UPI Ref No 999001)'"
$ADB shell "cmd notification post -S bigtext -t 'Test Card' wellth_t2 'INR 899.00 spent on IDFC FIRST Bank Credit Card XX0000 at TESTMART on 01-JAN-27'"
$ADB shell "cmd notification post -S bigtext -t 'Test Bank' wellth_t3 'Your OTP for txn of Rs 500 is 123456. Do not share.'"
$ADB shell "cmd notification post -S bigtext -t 'Test UPI' wellth_t4 '₹149 paid to Testcafe'"
echo "Posted 4 test alerts. Expect 2 payments on the Hisab page (the OTP is ignored, the repeat shown once)."
