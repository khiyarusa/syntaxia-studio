# Failure Modes and Recovery

Every failure gets: detection, friendly message (EN/FA), one-click recovery,
and a test. Covered: corrupted project file, interrupted build, full disk,
no internet during package install, antivirus blocking the exe, WebView2
missing, update interrupted mid-install, grammar that cannot parse its own
examples, stdlib version mismatch, gallery outage, clock/timezone weirdness,
extremely long lines, binary files opened as projects, duplicate language
names, keyword collisions with stdlib. Rule: the user never loses work and
never sees a raw stack trace.
