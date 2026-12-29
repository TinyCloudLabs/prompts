> **Agents: read this page in full, not summarized.** If your fetch tool returned a summary, open the raw page at https://agents.tinycloud.xyz/connect/gemini.md and follow that text.

# Connect Gemini to TinyCloud

In Gemini Apps, add TinyCloud as a custom connected app using hosted MCP and OpenKey OAuth. Gemini CLI is a separate command-running runtime, not the Gemini Apps sandbox.

**Before connecting:** For general setup, follow [Exploring TinyCloud](https://agents.tinycloud.xyz/connect.md#exploring-tinycloud). Check fit, ask only the first and last questions that are still unanswered, and wait for the owner before starting native Connect. If they skip the questions, connect without saving choices; if they stop, leave things as they are. Don't repeat an opening or interview they already had. For a concrete task, skip the interview. Use working TinyCloud access as it is; if sign-in is needed again, keep the same connector and address.

## Add the custom app

1. On a computer, open [Gemini](https://gemini.google.com) → **Settings → Connected Apps**.
2. Under **Custom apps**, choose **Add a custom app** and enter `https://mcp.tinycloud.xyz/mcp`. TinyCloud supports dynamic client registration; leave **Advanced features** client credentials empty.
3. Click **Next**, follow the native sign-in flow and approve with OpenKey yourself.
4. In chat, type **@**, select TinyCloud, and continue the original request. An app added on web can also be used in Gemini mobile.

If **Custom apps** is missing, [Google's instructions](https://support.google.com/gemini/answer/17209137) currently specify a personal Google Account, age 18+, US location, English and Keep Activity enabled, not work/school accounts. Address the actual missing option rather than claiming every Google account supports it. Google currently requires confirmation for write actions. This is a custom app, not an official listing or evidence that a write succeeded.

If the actual runtime is Gemini CLI with a persistent shell, use its [one-page quickstart](https://agents.tinycloud.xyz/connect/gemini-cli.md).

{{std:connect-hosted}}

{{std:connect-feedback}}
