# Keep an agent refining

Checked in December 2026. These features change often, so read the linked page if something doesn't match.

## Codex: Persistent mode

Codex keeps improving its work without waiting for another prompt. [OpenAI's guide](https://learn.chatgpt.com/docs/long-running-work)

- **Desktop app:** turn on Persistent mode in Settings > General. In the model picker, choose GPT-6.3 Astra, then select the ∞ button.
- **Command line:** type `/goal` followed by the request. `/persistent` turns on the same mode. On models without it, `/goal` starts the older Goal mode, which also works here.
- Send feedback while it runs. It takes the note and carries on.
- It can use far more tokens than a normal chat, so set a round limit.

## Claude Code: /goal

Claude keeps working until a separate model agrees that the condition is met. [Anthropic's guide](https://code.claude.com/docs/en/goal)

- Type `/goal` followed by the request. It starts right away.
- **The checking model reads only the conversation.** It can't open the sheet, so the yes or no answers have to be written out every round.
- `/goal` alone shows progress, and `/goal clear` stops it.

## Either one

- Starting a long run doesn't grant new permissions. Allow the build and compare commands first, or it will stop to ask.
- Keep the computer awake.
- Give each model its own chat, and don't let two chats edit the same files.

## Any other agent

Ask for five rounds at a time with the same request, and look at the history strip between batches.
