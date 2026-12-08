---
name: dsh-d2-diagrams
description: Draw and revise editable D2 diagrams.
whenToUse: "需要从文字绘制或修改流程图、架构图、时序图或 ER 图 / Create or revise a flowchart, architecture, sequence, or ER diagram."
when_to_use: "需要从文字绘制或修改流程图、架构图、时序图或 ER 图 / Create or revise a flowchart, architecture, sequence, or ER diagram."
license: MIT
---

# D2 图解

Use this when the user wants an actual diagram file, not just advice. Use a charting tool instead for numeric plots. For an existing diagram, preserve its semantics and change only the requested part.

1. Identify the nodes and direction of each link. If a relationship is not established, mark it as proposed rather than inventing it. Use brief labels in the user's language.
2. In a write-enabled workspace, save a `.d2` source file with stable ASCII IDs and quoted display labels. Do not overwrite the user's source without authorization. See [the editable example](examples/sign-in.d2). Prefer a few legible nodes over a crowded overview.
3. Check `d2 --version` via the existing DSH shell permissions. If D2 is missing, offer the editable source and link the [official CLI releases](https://github.com/d2lang/d2/releases); say the render was not verified. Do not install software automatically, start an MCP server, or switch permission modes.
4. With D2 0.10.1 or newer, use `d2 validate diagram.d2` then `d2 diagram.d2 diagram.svg` on the local source. Resolve diagnostics before delivery. Open the rendered SVG or a local preview and check label legibility, layout and arrow direction. If preview is unavailable, distinguish “compiled” from “visually reviewed”. Prefer SVG; export PNG only if requested, with the appropriate renderer and fonts verified.
5. Give the user both the editable source and the rendered file. For a read-only session, explain the limit and provide source in chat; do not claim that files were written.

Keep renders self-contained: no remote icon/image URLs, external imports, raw HTML, or secrets. For Chinese labels, check the actual preview for missing glyphs before claiming the diagram is ready.

D2 syntax and upstream Skill: [D2 project](https://github.com/d2lang/d2). This is an independent DSH workflow, not a copy of the upstream Skill.
