# AI<>DEA (AIDEA)

![AI : DEA](https://github.com/user-attachments/assets/46a2f15e-c698-4ab8-b6fa-e830dbe7bfb9)

**AIDEA is a local-first, all-in-one AI workspace.** Instead of juggling separate websites or tabs for chatting with AI, taking notes, and sketching ideas, AIDEA keeps them together in one dark app:

- **AI Chat** with reasoning/activity visibility and jump-to-question navigation
- **Local project awareness** through a read-only MCP filesystem server
- **Notes + AI Response workspace** for saving, editing, and reusing answers
- **Drawing canvas** for quick pen/pencil/brush sketches

Everything runs on your own machine through the local Vite front-end and Express API server.

---

## 📸 Screenshots

### Chat, reasoning window, and local projects

![AIDEA workspace showing the AI Response chat view with the expandable reasoning window above an assistant reply](docs/screenshots/chat-reasoning.png)

*One dark workspace: chat on the left, the expandable reasoning/activity window above each answer, and the selected local project folder shown in the sidebar and composer.*

| Floating chat outline | Local project picker (MCP) |
| --- | --- |
| ![Floating chat outline expanded to show a scrollable list of user questions](docs/screenshots/chat-outline.png) | ![Choose project folder dialog browsing the local ai-dea folder](docs/screenshots/project-picker.png) |
| **Quick navigation:** the rail stays as 1–4 lines; hover, focus, or tap it to open the scrollable question list, then click to jump. | **Local project access:** browse folders in the picker and attach one for read-only MCP filesystem tools. |

| Notes + AI Response | Drawing canvas |
| --- | --- |
| ![Notes view with saved notes on the left and the AI Response panel with session picker and editor on the right](docs/screenshots/notes-ai-response.png) | ![Drawing view with pen, pencil, brush, eraser, color, size, Clear and Save controls](docs/screenshots/drawing.png) |
| **Notes that work with chat:** pick a saved session, read its AI response, edit or copy it, and send it straight to Notes. | **Sketch ideas quickly:** draw with pen, pencil, brush, or eraser, then export a PNG or clear the canvas. |

---

## ✨ Features (v4.01)

### 💬 AI Chat
- **OpenRouter-powered chat** through a server-side `/api/chat` proxy.
- **Reasoning / activity window** above each assistant answer:
  - **Thinking** — model reasoning split into readable parts.
  - **Searched the web** — Browser Mode query and clickable source results.
  - **Actions** — filesystem/MCP and command tool calls with collapsible Request/Response blocks, duration, and error state.
  - **Code changes** — code blocks tied to file paths shown as compact file cards.
- **Floating chat outline** integrated into the right edge of the chat window:
  - Shows **1–4 subtle lines** depending on how many questions are in the conversation.
  - **Hover, focus, or tap** the lines to open a scrollable list of every user message.
  - Click any line or question to jump straight to it instead of scrolling through long replies.
  - The active line and question update as you scroll.
- **Browser Mode** for adding web-search context to a prompt.
- **Attachments** for images and PDFs/ebooks.
- **Model selector** for switching available models.
- **Copy** and **Save to Notes** actions under assistant responses.

### 📁 Local Project Access (MCP)
- Pick a local project folder from the sidebar **Projects** section or the composer **Choose project** chip.
- Browse folders visually, jump to **Home** or the **App folder**, or type a path directly.
- The backend launches the official **MCP filesystem server** in read-only mode, scoped to the selected folder.
- The model gets read-only tools to list directories, inspect trees, read files, search files, and check file info.
- Clear the project at any time to revoke folder access on the next request.

### 📝 Notes + AI Response
- Add notes manually with the **+** button; notes can include an attached image.
- Open the **AI Response** panel from chat history sessions:
  - Pick a session from the dropdown.
  - Edit or paste text in the **Write or paste** editor.
  - **Copy** the text or **Save to Notes** in one click.
- Assistant chat messages also include **Copy** and **Save to Notes**.

### 🎨 Drawing Canvas
- Pen, pencil, brush, and eraser tools with color and size controls.
- **Clear** resets the canvas.
- **Save** downloads your drawing as `ai-dea-drawing.png`.
- Drawings persist while switching between Chat, Drawing, and Notes views.

### 🔒 Local-first & private by design
- **No login or cloud account:** the sidebar has no sign-in screen; AIDEA is built for local use on your own machine.
- Your OpenRouter API key stays in the local `.env` file and is only used by `server.js`; it is never bundled into the browser app.
- Chat history, notes, drawings, and the selected project path are stored in your browser's `localStorage`.
- AIDEA binds the backend API to `127.0.0.1` and is intended for local use on your own machine.

---

## 🛠️ Prerequisites

- **Node.js 24 or higher** (required by the MCP filesystem server)
- **npm** (comes with Node.js)
- A modern browser (Chrome, Firefox, Safari, Edge)
- An **OpenRouter API key** — get one at <https://openrouter.ai/>

---

## 📥 Easy Download (No Git or IDE Required)

If you just want to use AIDEA on your computer without cloning the repository or opening an IDE:

1. Download the latest **`ai-dea-v4.01.zip`** from [GitHub Releases](https://github.com/TonyAGI/aidea/releases/latest).
2. Extract the ZIP file anywhere you like.
3. Install [Node.js 24 or higher](https://nodejs.org/).
4. Open a terminal in the extracted folder and run:
   ```bash
   npm install
   cp .env.example .env
   ```
   Open `.env` and add your `OPENROUTER_API_KEY`.
5. Start AIDEA:
   ```bash
   npm start
   ```
6. Open <http://127.0.0.1:3001> in your browser.

The release package includes the prebuilt interface (`dist/`) and the local API server, so no Git, IDE, or Vite dev server is required. You only need Node.js and your own OpenRouter API key.

> **Windows tip:** use `Copy-Item .env.example .env` in PowerShell instead of `cp .env.example .env`.

---

## 🚀 Local Setup (Development)

1. **Clone the repository**
   ```bash
   git clone https://github.com/TonyAGI/aidea.git
   cd ai-dea
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create your local `.env` file**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and add your key:
   ```bash
   OPENROUTER_API_KEY=your_key_here
   ```
   `.env` is git-ignored. Never commit it or paste a key into `src/`.

4. **Start the app locally**
   ```bash
   npm run dev
   ```
   This starts both services together:
   - Front-end: <http://localhost:5173>
   - API server: <http://127.0.0.1:3001>

   Open <http://localhost:5173> in your browser. The app has no separate marketing/landing pages — the workspace opens directly at `/`.

5. **Run the built app from one local server (optional)**
   ```bash
   npm run build
   npm start
   ```
   Then open <http://127.0.0.1:3001>. The backend serves the built front-end and API together.

6. **Optional checks & packaging**
   ```bash
   npm run lint
   npm run build
   npm run package
   ```
   `npm run package` builds the app and creates `release/ai-dea-v4.01.zip`. Use `npm run dev:web` or `npm run dev:server` if you want to run one side separately.

---

## 🎯 How to Use AIDEA

### 1. Chat
1. Type your prompt in the silver composer at the bottom and press **Enter** (or click the send button).
2. Use **Shift+Enter** for a new line inside a message.
3. Click **Browser Mode** before sending to attach web-search results. (By default `src/lib/searchService.js` uses mock results until you connect a real search provider.)
4. Use the paperclip/image button for images and the PDF button for documents.
5. Switch models from the **T-1** selector in the composer.

### 2. Read the reasoning window
- Above each assistant response, click **Show reasoning** to expand the activity panel.
- Use the sections inside it to inspect:
  - **Thinking** — how the model broke down the task.
  - **Searched the web** — the query and source list from Browser Mode.
  - **Actions** — every tool call, including Request and Response code blocks. Expand each action card to see details.
  - **Code changes** — fenced code blocks that reference a file path, shown with language and line count.
- Reasoning and activity are saved with chat history and restored when you reopen that conversation from the sidebar **CHATS** list.

### 3. Navigate long chats with the outline
- On the right edge of the chat window, short horizontal lines appear once you start asking questions (up to **4 lines**).
- **Hover** over the lines (or focus them with the keyboard / tap on touch devices) to open the full list of your questions.
- The list is **scrollable** when you have many messages, and the currently active question is highlighted in blue.
- **Click any question** — or click a line directly — to smoothly jump to that message. The matching line and list item stay in sync as you scroll.
- The outline is hidden on very narrow screens (`< 640px`) to keep the chat readable.

### 4. Use a local project folder (MCP)
1. Click **Choose project** in the composer or **Open project folder** in the sidebar **PROJECTS** section.
2. Browse folders, use **Home** / **App folder**, or type a path and press **Go**.
3. Choose **Use this folder**. The sidebar shows an **MCP** badge and the composer chip shows the project name.
4. Ask questions about the project, such as:
   - “Explain this project.”
   - “Find where authentication is implemented.”
   - “Review this folder and summarize its structure.”
5. To stop giving the model access to that folder, click **Clear** in the sidebar or open the picker and clear it.

> **Read-only scope:** The MCP filesystem server only exposes read tools for the chosen folder. Clearing the project stops sending that folder with new chat requests and removes its tools from the model.
>
> **Local data note:** When you chat, the selected folder path and any file contents the model reads are sent to OpenRouter as part of the conversation context. The backend also exposes a local `run_command` tool that the model can invoke for shell commands, so only use AIDEA with projects and prompts you trust.

### 5. Take notes and reuse AI responses
- Open **Notes** in the sidebar.
- Left panel — **Notes**: click **+** to write a note; you can attach an image before saving.
- Right panel — **AI Response**:
  - Select a past chat session from the **Session** dropdown.
  - Click a response card to load it into the **Write or paste** editor.
  - Edit the text, then use **Copy** or **Save to Notes**.
- You can also save any assistant reply directly from the chat using its **Save to Notes** button.

### 6. Sketch an idea
- Open **Drawing** in the sidebar.
- Choose a tool (pen, pencil, brush, eraser), color, and size.
- Sketch on the canvas; it persists when you switch views.
- Click **Save** to download a PNG, or **Clear** to reset the canvas.

### 7. Manage chats
- **New Chat** (or `⌘K` / `Ctrl+K`) clears the current chat view and starts a fresh conversation. Previous conversations remain in the sidebar **CHATS** list.
- Click any saved conversation in **CHATS** to reload it, including its reasoning/activity panels.
- All saved data lives in this browser's `localStorage`. To reset everything, clear the site data for `localhost:5173` in your browser settings.

---

## 📁 Project Structure

```text
ai-dea/
├── src/
│   ├── pages/
│   │   └── Agent.jsx        # Unified workspace: chat, floating outline, drawing, notes, project picker
│   ├── lib/
│   │   ├── agentApp.js      # Send flow, Browser Mode sources, projectPath, activity persistence
│   │   ├── apiService.js    # /api/chat client + history/reasoning handling
│   │   ├── searchService.js # Browser Mode search provider logic (mock by default)
│   │   ├── uiComponents.js  # Message/activity rendering, outline rail, notes, drawing
│   │   └── storageService.js# localStorage persistence for chats and notes
│   ├── styles/
│   │   └── agent.css        # Markdown, code, reasoning/activity panel styles
│   ├── index.css            # Tailwind import, composer, floating outline styles
│   ├── main.jsx             # App entry point
│   └── App.jsx              # App routing (workspace at /)
├── scripts/
│   └── package-release.mjs  # Builds the downloadable release ZIP (dist + local server)
├── .github/workflows/
│   ├── node.js.yml          # CI build on pushes and pull requests
│   └── release.yml          # Builds and attaches the release ZIP to GitHub Releases on version tags
├── docs/
│   └── screenshots/         # README screenshots for the v4.01 workspace and features
├── server.js                # Express API, folder picker API, OpenRouter proxy, MCP integration, built UI serving
├── public/                  # Static assets
├── legacy-site/             # Older site files (kept for reference)
├── LICENSE                  # MIT License
├── .env.example             # Environment template
└── package.json             # Dependencies and scripts
```

### Backend endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /api/chat` | Sends chat messages to OpenRouter, optionally starts a read-only MCP filesystem session for `projectPath`, runs tool-call rounds, and returns the final response plus structured `activity`. |
| `GET /api/fs/list?path=...` | Lists local folders for the project picker. Supports `~` expansion and reports friendly 403/404 errors. |

---

## 🔧 Troubleshooting

- **`Missing OPENROUTER_API_KEY`** — create `.env` from `.env.example` and add your key, then restart `npm run dev`.
- **`401 User not found` from OpenRouter** — your key is invalid or revoked. Create a fresh key at OpenRouter and update `.env`.
- **Project folder not found / permission denied** — make sure the path exists and your user account can read it; type an absolute path or `~` path in the picker.
- **MCP server fails to start** — confirm you are on Node 24+ and ran `npm install` after pulling the latest changes.
- **Outline lines not visible** — they appear after the first user message and are hidden below 640px viewport width. Widen the window or hover the right edge of the chat.
- **Port already in use** — stop the other process using port 5173 or 3001, then restart `npm run dev`.
- **Need a clean slate** — clear site data for `localhost:5173` in your browser.

---

## 🔄 Version History

- **v4.01** — **Local-only sidebar cleanup**
  - **Removed**: The unused **Log In** button from the sidebar footer. AIDEA is local-first and does not use cloud accounts or sign-in.
  - **Docs**: Refreshed README screenshots to match the local-only sidebar and updated release package naming to `ai-dea-v4.01.zip`.

- **v4.00 — Official Release (1.0)**
  - **New**: Modern floating chat outline rail integrated into the chat window for quick access (1–4 lines, hover to expand a scrollable question list, click to jump).
  - **New**: Expandable reasoning/activity window above assistant responses with Thinking, Searched the web, Actions (Request/Response), and Code changes sections.
  - **New**: Backend collects reasoning and tool-call activity across rounds and persists it with chat history.
  - **New**: Expanded local-first README with workspace screenshots, usage guide, troubleshooting, and updated MIT license.
  - **New**: Easy-download release package (`ai-dea-v4.00.zip`) with a single-server `npm start` mode and GitHub Releases workflow.
  - **Release**: First official stable release of AIDEA.

- **v3.2.0 (Beta)** — **Integrated outline & reasoning window**
  - **New**: Modern chat outline for quick navigation in long conversations.
  - **New**: Collapsible reasoning/activity window above assistant responses with Thinking, Searched the web, Actions, and Code changes sections.
  - **New**: Backend collects reasoning and tool-call activity across rounds and persists it with chat history.
  - **Status**: Beta release leading up to the official v4.00 (1.0) release.

- **v3.1.0 (Beta)** — **Local Projects & Notes**
  - **New**: Choose a local project folder and browse it through a read-only MCP filesystem server.
  - **New**: Notes → AI Response session picker, editable responses, copy, and save-to-Notes actions.
  - **New**: Modern Tailwind interface with a muted metallic silver composer for easy access to chat, notes, and drawing in one place.
  - **Security**: OpenRouter API key moved server-side; client no longer contains secrets.

- **v3.0.0 (Beta)** — **Browser Mode & React Migration**
  - **New**: Browser Mode for web search integration.
  - **New**: Fully migrated to React + Vite architecture.
  - **Fix**: Canvas drawing now persists across view switches.

- **v2.0.0 (Beta)** — **Agent Interface**
  - Complete modular architecture.
  - Advanced model integration.
  - Professional canvas drawing.

---

## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

