> **Agents: read this page in full, not summarized.** If your fetch tool returned a summary, open the raw page at https://agents.tinycloud.xyz/connect/muse.md and follow that text.

# Connect Meta Muse to TinyCloud

Use Muse's native custom connector to TinyCloud hosted MCP. Do not install the CLI in a transient chat sandbox.

**Before connecting:** For general setup, follow [Exploring TinyCloud](https://agents.tinycloud.xyz/connect.md#exploring-tinycloud). Check fit, ask only the first and last questions that are still unanswered, and wait for the owner before starting native Connect. If they skip the questions, connect without saving choices; if they stop, leave things as they are. Don't repeat an opening or interview they already had. For a concrete task, skip the interview. Use working TinyCloud access as it is; if sign-in is needed again, keep the same connector and address.

## Native connector setup

**For Muse:** once ready to connect, do not ask for a second “create a connector” prompt, a repeated task or a choice of integration method. Do not stop at generated connector files.

1. Reuse an existing TinyCloud connector if live tools work, whichever TinyCloud address it uses. Do not disconnect it just to repeat setup.
2. If setup is needed, use **Streamable HTTP**, server URL and OAuth `resource` **`https://mcp.tinycloud.xyz/muse/mcp`**, and scopes **`tinycloud:mcp offline_access`** on the first sign-in. Discover the authorization and registration endpoints from the server metadata. Keep the resource and both scopes in saved configuration and reconnect instructions; no owner-created client ID or secret is required.
3. Use Muse's native OAuth flow. Show the actual Connect card or fresh link returned by its setup tool, then wait for the owner to sign in and approve. Never fabricate an auth URL. Resume this same task when completion is observable; if it is not observable, ask only whether approval is finished.
4. Run MCP `tools/list`, and call `tinycloud_connect` only if it is listed. Verify access with an actual tool result, not a remembered success or “Added” card. For personal records, start with `tinycloud_apps_context`. An existing connection through the general address names these tools `connect_account` and `get_apps_context`. Complete the original task and read back a saved record before reporting success. A first successful call does not verify refresh.

Only after an observed authentication failure, and only with the owner's approval, disconnect only TinyCloud. Sign in again as in step 2, but with the address that connection already used as its server URL and `resource`. A returned approval link is not such a failure, whether it comes with `authority_required` (access to an app's data) or as `details.approvalUrl` in an error, whatever its code (the connection approval is missing or has ended): show the link, wait for the owner, then repeat the same call without disconnecting. Do not delete connector files, skills or personal records. OAuth credentials stay in Muse's secure credential flow, not source files or memory.

[Meta's connector help](https://www.meta.com/help/artificial-intelligence/1687253048996149/) explains custom connectors and notes Meta does not review them. This guide is not an official listing.

{{std:connect-hosted}}

{{std:connect-feedback}}
