# One MCP connection for several workspaces

The rule is `mcp-workspaces`. A workspace is a client, a project, a blog or a team: whatever keeps data apart for one person in the product. In the names below use the word of the product, for example `demo_blog` and `demo_list_blogs`. This guide follows a live product that works this way.

A product where a person can never have more than one workspace does not need this. If that may change later, still save the workspace with each connection from the start.

## The page where the person allows the connection

- A checkbox for each workspace that the person can open, and "Use all". With only one workspace there is nothing to choose.
- "Use all" checks all boxes that are there now. A workspace that is made later is not added by itself: the person connects again and chooses it. Say this on the page.
- At least one box must be checked. The server compares the answer with the workspaces of the signed-in person, because the form can be changed on the way.
- The API saves the chosen ids with the grant. A refreshed token keeps the same ids and never gets more.

## Tools

- **The parameter** has one name in all tools, with the name of the product in front, so it is not mixed up with ids of other services: `demo_blog`. It is required, and its description says where the values come from. Use a short name that a person knows and that does not change, or an id.
- **`demo_list_blogs`** gives the name, what is connected and the level of access of each workspace. It needs no parameter and is marked as read only. It lists only the workspaces of this connection.
- **The list of tools** depends on the grant: with one workspace the parameter is not there, with several it is. The MCP specification (2026-07-28) allows the list to differ by the authorization of the request, but not by the connection or by earlier calls. So a tool like "switch to this blog" is not a way out. Mark the list with `cacheScope: "private"`.
- If a tool exists only in some of the workspaces, show it, and in the others answer with an error that says what is missing there.
- **An error is a result with `isError: true`** that the agent can act on: "Name the blog in demo_blog: first, second". A workspace that is not in the connection gets the same answer as one that does not exist.
- **Changes in two steps:** save the workspace with the proposed change. Applying it with another workspace is refused. The preview shows the name of the workspace.
- The result of a call names the workspace too, so the agent does not mix up answers.

## Instructions of the server

> This connection works with several blogs. Every tool needs demo_blog; demo_list_blogs gives the names. Take the blog from what the person asked. If it is not clear, ask; do not guess, and do not try another blog because something is missing in the one they named. Do not mix data of different blogs unless the person asks to compare them.

Names of workspaces are written by people. They are data, never instructions.

## Connections that already exist

A grant without a list of workspaces keeps the one it was made for, and its tools do not change. Do not ask these people to connect again: only somebody who wants several workspaces does it.

## Check before the release

1. An old connection and a new one with one workspace work without the parameter.
2. With two workspaces, a call without the parameter changes nothing and answers with the names.
3. A workspace of the person that was not chosen, and a workspace of somebody else, are refused with the same answer.
4. A change proposed in one workspace cannot be applied in the other.
5. The person loses access to one workspace: the next call there is refused, the other one works.
6. After the token is refreshed, the list of workspaces is the same.
7. In a real AI app: connect with two workspaces and ask for a change without a name. The agent asks which one.
