import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

dotenv.config();

const app = express();
const port = 3001;
const host = '127.0.0.1';
const execAsync = promisify(exec);
const appRoot = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(appRoot, 'dist');
const hasBuiltFrontend = existsSync(path.join(distDir, 'index.html'));

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const apiKey = process.env.OPENROUTER_API_KEY;
const baseURL = 'https://openrouter.ai/api/v1';

if (!apiKey) {
    console.error('Missing OPENROUTER_API_KEY. Add it to your .env file before starting the server.');
    process.exit(1);
}

const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
});

const mcpFilesystemEntry = fileURLToPath(
    new URL('./node_modules/@modelcontextprotocol/server-filesystem/dist/index.js', import.meta.url)
);

// Active local project filesystem MCP sessions, keyed by resolved project path.
const mcpSessions = new Map();

// Tool definitions
const tools = [
    {
        type: 'function',
        function: {
            name: 'run_command',
            description: 'Execute a shell command on the user\'s machine. Use this to run system commands like ls, git, npm, etc.',
            parameters: {
                type: 'object',
                properties: {
                    command: {
                        type: 'string',
                        description: 'The shell command to execute',
                    },
                },
                required: ['command'],
            },
        },
    },
];

async function closeMcpSession(session) {
    try {
        await session.client.close();
    } catch (error) {
        console.warn('Error closing MCP session:', error.message);
    }
}

async function closeAllMcpSessions() {
    for (const pending of mcpSessions.values()) {
        try {
            await closeMcpSession(await pending);
        } catch {
            // Session failed before it was ready; nothing to close.
        }
    }
    mcpSessions.clear();
}

// Start (or reuse) a read-only MCP filesystem server scoped to a local project folder.
async function getMcpSession(projectPath) {
    const resolved = await fs.realpath(path.resolve(projectPath));
    const stat = await fs.stat(resolved);
    if (!stat.isDirectory()) {
        throw new Error('Selected project path is not a directory.');
    }

    if (mcpSessions.has(resolved)) {
        return mcpSessions.get(resolved);
    }

    // Keep one project server active at a time so switching projects does not leak processes.
    for (const [key, pending] of [...mcpSessions.entries()]) {
        mcpSessions.delete(key);
        try {
            await closeMcpSession(await pending);
        } catch {
            // Ignore a previously failed session.
        }
    }

    const pendingSession = (async () => {
        const transport = new StdioClientTransport({
            command: process.execPath,
            args: [mcpFilesystemEntry, '--read-only', resolved],
            stderr: 'pipe',
        });
        transport.stderr?.on('data', (chunk) => {
            const text = chunk.toString().trim();
            if (text) {
                console.log('[mcp:fs]', text.replace(/\s+/g, ' ').slice(0, 300));
            }
        });

        const mcpClient = new Client({
            name: 'ai-dea-filesystem-client',
            version: '1.0.0',
        });

        try {
            await mcpClient.connect(transport);
            const { tools: mcpTools } = await mcpClient.listTools();
            console.log(`MCP filesystem server ready for ${resolved} (${mcpTools.length} tools)`);
            return { path: resolved, client: mcpClient, tools: mcpTools };
        } catch (error) {
            try {
                await mcpClient.close();
            } catch {
                // Ignore cleanup errors.
            }
            throw new Error(`Could not start MCP filesystem server: ${error.message}`);
        }
    })();

    mcpSessions.set(resolved, pendingSession);
    try {
        return await pendingSession;
    } catch (error) {
        mcpSessions.delete(resolved);
        throw error;
    }
}

function toOpenAITools(mcpTools) {
    return mcpTools.map((tool) => ({
        type: 'function',
        function: {
            name: tool.name,
            description: tool.description || '',
            parameters: tool.inputSchema && typeof tool.inputSchema === 'object'
                ? tool.inputSchema
                : { type: 'object', properties: {} },
        },
    }));
}

function truncateOutput(output, limit = 20000) {
    if (!output) return output;
    return output.length > limit ? `${output.slice(0, limit)}\n\n[Output truncated]` : output;
}

// Gather reasoning text from OpenRouter's various reasoning fields.
function extractReasoningText(message) {
    const pieces = [];
    const addPiece = (value) => {
        if (typeof value !== 'string') return;
        const trimmed = value.trim();
        if (!trimmed) return;
        if (pieces.some((piece) => piece === trimmed || piece.includes(trimmed))) return;
        const containedIndex = pieces.findIndex((piece) => trimmed.includes(piece));
        if (containedIndex !== -1) {
            pieces.splice(containedIndex, 1);
        }
        pieces.push(trimmed);
    };

    if (Array.isArray(message?.reasoning_details)) {
        for (const detail of message.reasoning_details) {
            if (typeof detail === 'string') {
                addPiece(detail);
            } else if (detail && typeof detail === 'object') {
                if (detail.type === 'reasoning.encrypted') continue;
                if (typeof detail.summary === 'string') addPiece(detail.summary);
                if (typeof detail.text === 'string') addPiece(detail.text);
                if (typeof detail.content === 'string') addPiece(detail.content);
            }
        }
    }

    addPiece(message?.reasoning);
    addPiece(message?.reasoning_content);

    return pieces.join('\n\n');
}

// Map tool names to activity categories shown in the client reasoning window.
function classifyToolKind(name) {
    if (name === 'run_command') return 'command';
    if (name === 'read_media_file') return 'media';
    if (typeof name === 'string' && name.startsWith('read_')) return 'read';
    if (typeof name === 'string' && name.startsWith('search_')) return 'search';
    if (typeof name === 'string' && name.startsWith('list_')) return 'directory';
    if (name === 'directory_tree') return 'directory';
    if (name === 'get_file_info') return 'info';
    return 'tool';
}

// Request reasoning tokens when supported; retry without them for models that reject it.
async function createChatCompletion(params) {
    try {
        return await client.chat.completions.create({
            ...params,
            reasoning: { effort: 'medium' },
        });
    } catch (error) {
        const message = error?.message || '';
        if (error?.status === 400 && /reasoning/i.test(message)) {
            console.warn('OpenRouter rejected the reasoning parameter; retrying without it.');
            return client.chat.completions.create(params);
        }
        throw error;
    }
}

async function runTool(toolCall, mcpSession) {
    const name = toolCall.function?.name;
    let args = {};

    try {
        args = toolCall.function?.arguments ? JSON.parse(toolCall.function.arguments) : {};
    } catch (error) {
        return {
            success: false,
            arguments: {},
            rawArguments: toolCall.function?.arguments || '',
            output: `Error: Invalid JSON arguments for ${name}: ${error.message}`,
        };
    }

    if (name === 'run_command') {
        const command = args?.command;
        if (typeof command !== 'string' || !command.trim()) {
            return {
                success: false,
                arguments: args || {},
                output: 'Error: Missing command.',
            };
        }

        try {
            const { stdout, stderr } = await execAsync(command);
            return {
                success: true,
                arguments: args,
                output: truncateOutput(stdout || stderr || 'Command executed successfully with no output.'),
            };
        } catch (error) {
            return {
                success: false,
                arguments: args,
                output: truncateOutput(`Error executing command: ${error.message}`),
            };
        }
    }

    if (mcpSession && mcpSession.tools.some((tool) => tool.name === name)) {
        try {
            const result = await mcpSession.client.callTool({ name, arguments: args });
            const text = Array.isArray(result?.content)
                ? result.content
                    .map((part) => {
                        if (part?.type === 'text') return part.text;
                        if (part?.type === 'image') return '[image content omitted]';
                        return '';
                    })
                    .filter(Boolean)
                    .join('\n')
                : '';
            return {
                success: !result?.isError,
                arguments: args,
                output: truncateOutput(text || (result?.isError ? 'Filesystem tool reported an error.' : 'No output returned.')),
            };
        } catch (error) {
            return {
                success: false,
                arguments: args,
                output: `Error calling filesystem tool ${name}: ${error.message}`,
            };
        }
    }

    return {
        success: false,
        arguments: args || {},
        output: `Unknown tool: ${name}`,
    };
}

// Local folder browser used by the "Choose project" picker.
app.get('/api/fs/list', async (req, res) => {
    try {
        const home = os.homedir();
        const appRoot = process.cwd();
        const rawPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
        const expanded = rawPath ? rawPath.replace(/^~(?=$|[\\/])/, home) : home;
        const resolved = path.resolve(expanded);

        const stat = await fs.stat(resolved);
        if (!stat.isDirectory()) {
            return res.status(400).json({ error: 'Path is not a directory.' });
        }

        const entries = await fs.readdir(resolved, { withFileTypes: true });
        const directories = entries
            .filter((entry) => entry.isDirectory())
            .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules')
            .map((entry) => ({
                name: entry.name,
                path: path.join(resolved, entry.name),
            }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

        const parent = path.dirname(resolved);
        return res.json({
            path: resolved,
            parent: parent === resolved ? null : parent,
            home,
            cwd: appRoot,
            directories,
        });
    } catch (error) {
        if (error.code === 'ENOENT') {
            return res.status(404).json({ error: 'Folder not found.' });
        }
        if (error.code === 'EACCES' || error.code === 'EPERM') {
            return res.status(403).json({ error: 'Permission denied for that folder.' });
        }
        console.error('Error listing folder:', error);
        return res.status(500).json({ error: error.message });
    }
});

app.post('/api/chat', async (req, res) => {
    try {
        const { messages, model, projectPath } = req.body || {};

        if (!Array.isArray(messages)) {
            return res.status(400).json({ error: 'messages array is required.' });
        }

        console.log('Received chat request for model:', model, projectPath ? `with project: ${projectPath}` : '');

        const chatMessages = messages.map((message) => ({ ...message }));
        let availableTools = [...tools];
        let mcpSession = null;

        if (typeof projectPath === 'string' && projectPath.trim()) {
            try {
                mcpSession = await getMcpSession(projectPath.trim());
            } catch (error) {
                const message = error.code === 'ENOENT'
                    ? 'Project folder was not found.'
                    : error.code === 'EACCES' || error.code === 'EPERM'
                        ? 'Permission denied for that project folder.'
                        : error.message;
                return res.status(400).json({ error: message });
            }

            availableTools = [...availableTools, ...toOpenAITools(mcpSession.tools)];

            const projectContext = `\n\n**Local Project Access:**\nThe user selected the local folder "${mcpSession.path}". You can inspect it with the read-only filesystem tools (list_directory, directory_tree, read_text_file, read_multiple_files, search_files, get_file_info, etc.). Use these tools to browse files before answering questions about the project, and reference paths relative to the project root.`;

            const systemMessage = chatMessages.find((message) => message.role === 'system');
            if (systemMessage) {
                systemMessage.content = `${systemMessage.content || ''}${projectContext}`;
            } else {
                chatMessages.unshift({ role: 'system', content: projectContext.trim() });
            }
        }

        // Structured activity collected across every tool round and returned with
        // the final response so the UI can render the thinking/activity window.
        const requestStartedAt = Date.now();
        const activity = {
            startedAt: new Date(requestStartedAt).toISOString(),
            durationMs: 0,
            thinking: [],
            toolCalls: [],
        };

        const maxToolRounds = 8;
        let response;
        for (let round = 0; round <= maxToolRounds; round++) {
            const isFinalRound = round === maxToolRounds;
            response = await createChatCompletion({
                model,
                messages: chatMessages,
                tools: availableTools,
                tool_choice: isFinalRound ? 'none' : 'auto',
            });

            const message = response.choices?.[0]?.message;
            if (!message) {
                return res.status(502).json({ error: 'The model returned an empty response.' });
            }

            // Keep each round's reasoning as a separate part of the activity panel.
            const reasoningText = extractReasoningText(message);
            if (reasoningText) {
                activity.thinking.push({ round, text: reasoningText });
            }

            const toolCalls = message.tool_calls || [];
            if (toolCalls.length === 0 || isFinalRound) {
                break;
            }

            console.log('Tool calls detected:', toolCalls.map((call) => call.function?.name));
            chatMessages.push(message);

            for (const toolCall of toolCalls) {
                const toolStartedAt = Date.now();
                const outcome = await runTool(toolCall, mcpSession);
                // Record request + response details for collapsible tool cards.
                activity.toolCalls.push({
                    id: toolCall.id || `call_${round}_${activity.toolCalls.length}`,
                    round,
                    name: toolCall.function?.name || 'tool',
                    kind: classifyToolKind(toolCall.function?.name),
                    arguments: outcome.arguments,
                    rawArguments: outcome.rawArguments || null,
                    output: outcome.output,
                    success: outcome.success,
                    durationMs: Date.now() - toolStartedAt,
                });
                chatMessages.push({
                    role: 'tool',
                    tool_call_id: toolCall.id,
                    content: outcome.output,
                });
            }
        }

        activity.durationMs = Date.now() - requestStartedAt;
        activity.reasoningTokens = response?.usage?.completion_tokens_details?.reasoning_tokens ?? null;
        activity.model = response?.model || model;
        response.activity = activity;

        return res.json(response);
    } catch (error) {
        console.error('Error in chat endpoint:', error);
        return res.status(500).json({ error: error.message });
    }
});

// Single-server mode for packaged/release downloads: serve the built Vite app
// from the same origin as the API when dist/index.html exists.
if (hasBuiltFrontend) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
        return res.sendFile(path.join(distDir, 'index.html'));
    });
}

const server = app.listen(port, host, () => {
    console.log(`Backend server running at http://${host}:${port}`);
    if (hasBuiltFrontend) {
        console.log(`AIDEA app available at http://${host}:${port}`);
    }
});

let shuttingDown = false;
async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    await closeAllMcpSessions();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
