"""Autonomous operations: eight monitoring agents, an orchestrator and the admin Command Center API.

Everything here only reads app data, except the actions listed in policy.py. Group C actions (money, user data,
production code, auth policy) are never run without an admin's approval recorded in ops_actions."""
