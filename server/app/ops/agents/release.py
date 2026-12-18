"""AGENT 08: app store and release readiness. Once a week reads the app's own configuration from the repository and
checks the things the stores reject apps for: account deletion, a privacy policy page, permissions with a reason,
version numbers, and whether the latest automated checks passed. It never builds, uploads or publishes a release."""
import hashlib
import json
import re

from ..config import ops_settings
from ..core import AgentDef, Ctx, register
from ..probes import http, repo_file

TARGET_SDK_PAGE = "https://developer.android.com/google/play/requirements/target-sdk"


def run(ctx: Ctx) -> None:
    raw, where = repo_file("app.json")
    if not raw:
        ctx.check("App configuration", "error", f"Could not read app.json: {where}", service="release")
        ctx.summary = "app.json unreadable"
        return
    expo = json.loads(raw).get("expo", {})
    android, ios = expo.get("android", {}), expo.get("ios", {})
    ctx.check("App version", "ok", f"{expo.get('version', '?')} (Android versionCode {android.get('versionCode', 'not set')}, "
              f"iOS build {ios.get('buildNumber', 'not set')}); read from {where}", service="release")
    eas_raw, _ = repo_file("eas.json")
    try:
        eas = json.loads(eas_raw) if eas_raw else {}
    except ValueError:
        eas = {}
    remote = (eas.get("cli") or {}).get("appVersionSource") == "remote"
    auto = bool(((eas.get("build") or {}).get("production") or {}).get("autoIncrement"))
    if remote and auto:
        # EAS keeps the build numbers on its servers and raises them on every production build; app.json's are ignored
        ctx.check("Android version code", "ok", "Managed by EAS: eas.json uses appVersionSource 'remote' with autoIncrement "
                  "on production builds, so every Play upload gets a higher number", service="release")
    elif not android.get("versionCode"):
        ctx.check("Android version code", "warn", "Not set in app.json and not managed by EAS: each Play upload needs a higher "
                  "number (set appVersionSource 'remote' and autoIncrement in eas.json)", service="release")
    plist = ios.get("infoPlist", {})
    missing = [k for k in ("NSCameraUsageDescription", "NSPhotoLibraryUsageDescription") if not plist.get(k)]
    ctx.check("iOS permission reasons", "fail" if missing else "ok",
              f"Missing: {', '.join(missing)}" if missing else "Camera and photo library reasons are written", service="release")
    perms = android.get("permissions")
    ctx.check("Android permissions", "ok", ", ".join(perms) if perms else "Default Expo permissions (none added)", service="release")
    # store policies
    from .data_guardian import _routes
    routes = _routes()
    if ("DELETE", "/me") in routes:
        ctx.check("Account deletion (store requirement)", "ok", "Server endpoint exists", fp="store_account_delete", service="release")
    else:
        ctx.check("Account deletion (store requirement)", "fail", "No account deletion; Google Play and the App Store require it",
                  service="release")
        ctx.finding("store_account_delete", "release", "high", "Store requirement: users must be able to delete their account",
                    {"profile_button": "Profile > 'Privacy: delete all my photos & data' only shows a message; nothing is sent"},
                    "Not built yet", "Build a real deletion request (and a web page for it, which Play also asks for).")
    pages = [p for p in ("privacy", "terms") if repo_file(f"src/app/{p}.tsx")[0]]
    ctx.check("Privacy policy page", "ok" if "privacy" in pages else "fail",
              "Found" if "privacy" in pages else "The sign-in screen mentions a Privacy Policy but there is no page or link",
              fp="privacy_page" if "privacy" in pages else None, service="release")
    if "privacy" not in pages:
        ctx.finding("privacy_page", "release", "high", "No privacy policy page", {"where_mentioned": "login screen text"},
                    recommendation="Add a privacy policy page and link it from sign-in and the store listing.")
    result, _ = repo_file("src/app/tryon/result.tsx")
    has_report = bool(result and re.search(rb"[Rr]eport ?(this|image|result|AiResult)|flag", result))
    ctx.check("Report button on AI results (store requirement)", "ok" if has_report else "warn",
              "Present" if has_report else "Google Play asks apps with AI-generated images to let users report them",
              service="release")
    # latest automated checks
    r = http("GET", f"https://api.github.com/repos/{ops_settings.github_repo}/actions/runs?per_page=10",
             headers={"Accept": "application/vnd.github+json"})
    if r.ok:
        runs = json.loads(r.body).get("workflow_runs", [])
        main = next((x for x in runs if x.get("head_branch") in ("main", "master") and x.get("status") == "completed"), None)
        if main:
            good = main.get("conclusion") == "success"
            ctx.check("Latest checks on main", "ok" if good else "fail", f"{main.get('name')}: {main.get('conclusion')} "
                      f"({main.get('head_sha', '')[:7]}, {main.get('updated_at', '')[:10]})", fp="ci_main" if good else None,
                      service="release")
            if not good:
                ctx.finding("ci_main", "release", "high", "Automated checks are failing on main",
                            {"workflow": main.get("name"), "commit": main.get("head_sha", "")[:7]},
                            recommendation="Fix before the next release; the agent never releases on its own.")
        else:
            ctx.check("Latest checks on main", "warn", "No finished run on main yet", service="release")
    else:
        ctx.check("Latest checks on main", "error", f"GitHub not reachable: {r.error}", service="release")
    # Play policy page: has it changed since last week?
    p = http("GET", TARGET_SDK_PAGE, retries=1)
    if p.ok:
        text = re.sub(rb"<[^>]+>", b" ", p.body)
        m = re.search(rb"target API level (\d+)", text)
        h = hashlib.sha256(re.sub(rb"\s+", b" ", text).strip()).hexdigest()[:16]
        changed = ctx.state.get("play_policy_hash") not in (None, h)
        ctx.check("Google Play target API rule", "warn" if changed else "ok",
                  (f"Page mentions target API level {m.group(1).decode()}" if m else "Page read") +
                  ("; it CHANGED since the last check, read it" if changed else ""), service="release")
        ctx.state["play_policy_hash"] = h
    else:
        ctx.check("Google Play target API rule", "error", f"Could not read the policy page: {p.error}", service="release")
    for name, key, env in (("Google Play Console (crashes, vitals, reviews)", ops_settings.play_service_account,
                            "GOOGLE_PLAY_SERVICE_ACCOUNT_JSON"),
                           ("App Store Connect", ops_settings.appstore_key, "APP_STORE_CONNECT_KEY")):
        ctx.check(name, "not_connected", f"No integration built yet; would need {env}", service="release")
    ctx.check("Publishing", "ok", "Manual only: the agent cannot build, upload or publish a release", service="release")
    fails = sum(c["status"] == "fail" for c in ctx.checks)
    ctx.summary = f"{fails} store blockers" if fails else "No store blocker found"


register(AgentDef(
    id="release", number=8, name="App Store and Release Readiness",
    description="Once a week reads the app's configuration and checks the things the stores reject apps for: account deletion, "
                "privacy policy, permission reasons, version numbers, a report button on AI images and whether the latest "
                "automated checks passed. It never builds or publishes a release.",
    schedule={"type": "weekly", "day": 0, "at": "10:00"}, fn=run, timeout=120, permissions=[],
    watches=["Store policy", "Versions", "Permissions", "Automated checks", "Play policy changes"]))
