import { useState, useEffect, useRef, useCallback } from 'react';
import hljs from 'highlight.js';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import 'highlight.js/styles/atom-one-dark.css';
import '../styles/agent.css';
import '../lib/storageService';
import '../lib/apiService';
import '../lib/uiComponents';
import { initAgentApp } from '../lib/agentApp';

if (typeof window !== 'undefined') {
  window.hljs = hljs;
  window.pdfjsLib = pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

const Agent = () => {
  const [hasMessages, setHasMessages] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [isSidebarMinimized, setIsSidebarMinimized] = useState(false);
  const [selectedProject, setSelectedProject] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return localStorage.getItem('selectedProject') || '';
    } catch {
      return '';
    }
  });
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [pathInput, setPathInput] = useState('');
  const [fsState, setFsState] = useState({
    loading: false,
    error: '',
    path: '',
    parent: null,
    home: '',
    cwd: '',
    directories: []
  });
  const textareaRef = useRef(null);
  const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');

  const getFolderName = (fullPath) => {
    if (!fullPath) return '';
    const parts = fullPath.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || fullPath;
  };

  // Browse local folders via the backend API for the MCP project picker.
  const browseFolder = useCallback(async (targetPath = '') => {
    setFsState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const query = targetPath ? `?path=${encodeURIComponent(targetPath)}` : '';
      const response = await fetch(`/api/fs/list${query}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }
      setFsState({
        loading: false,
        error: '',
        path: data.path || '',
        parent: data.parent ?? null,
        home: data.home || '',
        cwd: data.cwd || '',
        directories: Array.isArray(data.directories) ? data.directories : []
      });
      setPathInput(data.path || '');
      return true;
    } catch (error) {
      setFsState((prev) => ({
        ...prev,
        loading: false,
        error: error.message || 'Could not load folders.'
      }));
      return false;
    }
  }, []);

  const openProjectPicker = useCallback(async () => {
    setProjectModalOpen(true);
    const loaded = await browseFolder(selectedProject || '');
    if (!loaded && selectedProject) {
      await browseFolder('');
    }
  }, [browseFolder, selectedProject]);

  // Persist the chosen project path locally; agentApp sends it with each chat request.
  const applyProject = useCallback((folderPath) => {
    const value = folderPath || '';
    setSelectedProject(value);
    try {
      if (value) {
        localStorage.setItem('selectedProject', value);
      } else {
        localStorage.removeItem('selectedProject');
      }
    } catch (error) {
      console.error('Error saving selected project:', error);
    }
    setProjectModalOpen(false);
  }, []);

  const applySuggestion = (text) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.value = text;
    textarea.focus();
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // Group messages into conversations
  const groupMessagesIntoConversations = useCallback((messages) => {
    const convos = [];
    let currentConvo = null;

    messages.forEach((msg, idx) => {
      // Start new conversation on user message if previous was assistant or if it's the first message
      if (msg.role === 'user' && (!currentConvo || currentConvo.messages.length > 0 && currentConvo.messages[currentConvo.messages.length - 1].role === 'assistant')) {
        if (currentConvo) {
          convos.push(currentConvo);
        }
        currentConvo = {
          id: `conv_${idx}`,
          title: msg.text?.substring(0, 50) || 'Untitled Chat',
          timestamp: msg.timestamp || new Date().toLocaleString(),
          messages: [msg]
        };
      } else if (currentConvo) {
        currentConvo.messages.push(msg);
        // Update title if it's still the default and we have an assistant response
        if (msg.role === 'assistant' && currentConvo.title === 'Untitled Chat') {
          currentConvo.title = currentConvo.messages[0].text?.substring(0, 50) || 'Untitled Chat';
        }
      }
    });

    if (currentConvo) {
      convos.push(currentConvo);
    }

    return convos;
  }, []);

  const handleNewChat = useCallback(() => {
    if (typeof window !== 'undefined' && window.storageService) {
      // Don't clear all history, just start a new conversation
      const messagesContainer = document.querySelector('.user-messages');
      if (messagesContainer) {
        messagesContainer.innerHTML = '';
      }
      setHasMessages(false);
      // Refresh conversations list
      const history = window.storageService.loadChatHistory();
      const grouped = groupMessagesIntoConversations(history);
      setConversations(grouped);
    }
  }, [groupMessagesIntoConversations]);

  useEffect(() => {
    // Check if there are any messages in the open chat
    const checkMessages = () => {
      if (typeof window !== 'undefined' && window.storageService) {
        const history = window.storageService.loadChatHistory();
        const container = document.querySelector('.user-messages');
        setHasMessages(Boolean(container && container.childElementCount > 0));
        // Group messages into conversations
        const grouped = groupMessagesIntoConversations(history);
        setConversations(grouped);
      }
    };

    checkMessages();

    // Initialize agent app
    initAgentApp();

    // Setup textarea auto-resize
    const textarea = textareaRef.current;
    if (textarea) {
      const handleInput = () => {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
      };
      textarea.addEventListener('input', handleInput);

      // Check messages when new ones are added
      const messageObserver = new MutationObserver(() => {
        checkMessages();
      });

      const messagesContainer = document.querySelector('.user-messages');
      if (messagesContainer) {
        messageObserver.observe(messagesContainer, { childList: true });
      }

      // Keyboard shortcut for new chat (Cmd+K or Ctrl+K)
      const handleKeyDown = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
          e.preventDefault();
          handleNewChat();
        }
      };

      document.addEventListener('keydown', handleKeyDown);

      return () => {
        textarea.removeEventListener('input', handleInput);
        messageObserver.disconnect();
        document.removeEventListener('keydown', handleKeyDown);
        if (typeof window !== 'undefined') {
          window.uiComponents?.removeThinkingAnimation?.();
          window.agentApp = undefined;
        }
      };
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.uiComponents?.removeThinkingAnimation?.();
        window.agentApp = undefined;
      }
    };
  }, [handleNewChat, groupMessagesIntoConversations]);

  const loadChatSession = (conversation) => {
    // Load a specific conversation
    if (conversation && conversation.messages) {
      const messagesContainer = document.querySelector('.user-messages');
      if (messagesContainer && window.uiComponents) {
        messagesContainer.innerHTML = '';
        conversation.messages.forEach(msg => {
          // Pass saved activity back in so the thinking/actions window survives a reload.
          window.uiComponents.appendMessage(
            msg.text,
            msg.imageUrl || null,
            msg.pdfFile || null,
            msg.role === 'assistant',
            msg.reasoningDetails || null,
            msg.activity || null
          );
        });
        setHasMessages(conversation.messages.length > 0);
      }
    }
  };

  const toggleSidebar = () => {
    setIsSidebarMinimized(!isSidebarMinimized);
  };

  useEffect(() => {
    if (!projectModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProjectModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [projectModalOpen]);

  return (
    <div className="agent-page kimi-style app-shell flex h-screen w-full overflow-hidden text-slate-100">
      {/* Left Sidebar */}
      <aside
        className={`chat-sidebar relative flex h-full shrink-0 flex-col overflow-hidden border-r border-white/[0.06] bg-[#0b0c10]/90 backdrop-blur-2xl transition-[width] duration-300 ease-out ${isSidebarMinimized ? 'minimized w-[68px]' : 'w-[272px]'}`}
      >
        <button
          className={`sidebar-toggle absolute top-6 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.08] hover:text-white ${isSidebarMinimized ? 'left-1/2 -translate-x-1/2' : 'right-3'}`}
          onClick={toggleSidebar}
          title={isSidebarMinimized ? 'Expand sidebar' : 'Minimize sidebar'}
          type="button"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
            {isSidebarMinimized ? (
              <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </button>

        <div className={`sidebar-header shrink-0 border-b border-white/[0.06] px-5 pb-4 pt-7 transition-opacity duration-200 ${isSidebarMinimized ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
          <div className="sidebar-logo flex items-center justify-center">
            <img src="/ai-dea-logo.png" alt="AI<>DEA Logo" className="sidebar-logo-img h-16 w-auto object-contain opacity-95 invert" />
          </div>
        </div>

        <div className={`sidebar-content flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4 transition-opacity duration-200 ${isSidebarMinimized ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
          <button
            className="new-chat-button group mb-3 flex w-full items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3 text-sm font-medium text-slate-200 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-white"
            onClick={handleNewChat}
            title="New Chat (⌘K or Ctrl+K)"
            type="button"
          >
            <svg className="new-chat-icon h-5 w-5 shrink-0 opacity-80" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>New Chat</span>
            <span className="keyboard-shortcut ml-auto rounded-md border border-white/[0.06] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              {isMac ? '⌘K' : 'Ctrl+K'}
            </span>
          </button>

          <div className="sidebar-divider mb-3 h-px bg-white/[0.06]" />

          {/* View Switcher */}
          <div className="view-switcher flex flex-col gap-1">
            <button
              className="view-switch-button active flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
              data-view="ai"
              onClick={() => {
                if (window.uiComponents) {
                  window.uiComponents.showView('ai');
                }
              }}
              type="button"
            >
              <svg className="h-[18px] w-[18px] shrink-0 opacity-80" viewBox="0 0 24 24" fill="none">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>AI Response</span>
            </button>
            <button
              className="view-switch-button flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
              data-view="drawing"
              onClick={() => {
                if (window.uiComponents) {
                  window.uiComponents.showView('drawing');
                }
              }}
              type="button"
            >
              <svg className="h-[18px] w-[18px] shrink-0 opacity-80" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Drawing</span>
            </button>
            <button
              className="view-switch-button flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
              data-view="notes"
              onClick={() => {
                if (window.uiComponents) {
                  window.uiComponents.showView('notes');
                }
              }}
              type="button"
            >
              <svg className="h-[18px] w-[18px] shrink-0 opacity-80" viewBox="0 0 24 24" fill="none">
                <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Notes</span>
            </button>
          </div>

          <div className="sidebar-divider mb-3 mt-4 h-px bg-white/[0.06]" />

          {/* Projects */}
          <div className="projects-section mb-3">
            <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Projects
            </div>
            <button
              className="project-picker-sidebar group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
              onClick={openProjectPicker}
              title={selectedProject || 'Choose a local project folder'}
              type="button"
            >
              <svg className="h-[18px] w-[18px] shrink-0 opacity-80" viewBox="0 0 24 24" fill="none">
                <path d="M3 7C3 5.89543 3.89543 5 5 5H9.58579C10.1162 5 10.6249 5.21071 11 5.58579L12.4142 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-medium ${selectedProject ? 'text-slate-200' : ''}`}>
                  {selectedProject ? getFolderName(selectedProject) : 'Open project folder'}
                </span>
                {selectedProject && (
                  <span className="mt-0.5 block truncate text-[10px] text-slate-600">{selectedProject}</span>
                )}
              </span>
              {selectedProject && (
                <span className="shrink-0 rounded-full border border-emerald-300/15 bg-emerald-300/[0.07] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-emerald-200/80">
                  MCP
                </span>
              )}
            </button>
            {selectedProject ? (
              <div className="mt-1 flex items-center gap-1.5 px-2">
                <button
                  type="button"
                  onClick={openProjectPicker}
                  className="rounded-lg px-2 py-1 text-[11px] text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-200"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => applyProject('')}
                  className="rounded-lg px-2 py-1 text-[11px] text-slate-600 transition hover:bg-white/[0.05] hover:text-slate-300"
                >
                  Clear
                </button>
              </div>
            ) : (
              <p className="px-3 pb-1 text-[11px] leading-5 text-slate-600">
                Let AI browse local files using the read-only MCP filesystem server.
              </p>
            )}
          </div>

          <div className="sidebar-divider mb-3 h-px bg-white/[0.06]" />

          <div className="chat-history-section min-h-0 flex-1">
            <div className="history-header flex items-center gap-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              <svg className="history-icon h-4 w-4 opacity-60" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span>Chats</span>
            </div>
            <div className="history-list mt-2 flex flex-col gap-1">
              {conversations.length > 0 ? (
                conversations.map((convo) => (
                  <button
                    key={convo.id}
                    className="history-item flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 text-left text-[13px] text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
                    onClick={() => loadChatSession(convo)}
                    title={convo.title}
                    type="button"
                  >
                    <span className="history-item-title truncate font-medium">{convo.title}</span>
                    <span className="history-item-time text-[11px] text-slate-600">
                      {new Date(convo.timestamp).toLocaleDateString()}
                    </span>
                  </button>
                ))
              ) : (
                <p className="history-empty px-3 py-3 text-center text-xs italic text-slate-600">No chat history yet</p>
              )}
            </div>
          </div>
        </div>

        <div className={`sidebar-footer shrink-0 border-t border-white/[0.06] p-3 transition-opacity duration-200 ${isSidebarMinimized ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
          <button className="login-button flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-sm text-slate-300 transition hover:border-white/[0.12] hover:bg-white/[0.06] hover:text-white" type="button">
            <svg className="user-icon h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
              <path d="M6 21V19C6 16.7909 7.79086 15 10 15H14C16.2091 15 18 16.7909 18 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>Log In</span>
            <svg className="chevron-down ml-auto h-4 w-4 opacity-60" viewBox="0 0 24 24" fill="none">
              <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-content chat-full-window relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="view-container h-full w-full flex-col" id="ai-view" style={{ display: 'flex' }}>
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* One unified chat column: messages, composer, and floating outline share the same surface. */}
            <div className="chat-column relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <div className="chat-window relative flex min-h-0 flex-1 flex-col overflow-hidden">
              {/* Logo - shown when no messages, inside chat window */}
              {!hasMessages && (
                <div className="splash-logo-container flex shrink-0 flex-col items-center justify-center px-6 pb-8 pt-16 sm:pt-20">
                  <div className="splash-logo relative">
                    <div className="pointer-events-none absolute inset-0 -z-10 bg-slate-300/10 blur-3xl" />
                    <img src="/ai-dea-logo.png" alt="AI<>DEA" className="splash-logo-img h-24 w-auto opacity-90 invert drop-shadow-[0_0_32px_rgba(203,213,225,0.12)] sm:h-28" />
                  </div>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
                    {(selectedProject
                      ? ['Explain this project', 'Find where something is implemented', 'Review this project']
                      : ['Explain a concept', 'Help me write some code', 'Summarize a document']
                    ).map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => applySuggestion(suggestion)}
                        className="rounded-full border border-white/[0.07] bg-white/[0.03] px-3.5 py-1.5 text-xs text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.06] hover:text-slate-100"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

                <div className="chat-messages user-messages min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-4 sm:px-8" />
              </div>

              <div className="chat-input-area input-area relative z-10 bg-transparent px-4 pb-5 pt-2 sm:px-8">
            <div className="input-container kimi-input silver-input-shell mx-auto w-full max-w-4xl rounded-[24px] p-px">
              <div className="relative z-10 rounded-[23px] bg-[linear-gradient(180deg,rgba(30,33,39,0.96)_0%,rgba(14,16,20,0.98)_100%)] px-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="input-row flex flex-col gap-2">
                  {/* Center input field */}
                  <textarea
                    ref={textareaRef}
                    className="message-input kimi-input-field block min-h-[44px] max-h-[200px] w-full resize-none border-0 bg-transparent px-2 py-2 text-[15px] leading-6 text-slate-100 outline-none placeholder:text-slate-500"
                    placeholder="Ask Anything..."
                    rows="1"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-1 pt-2">
                    {/* Left side controls */}
                    <div className="flex items-center gap-1.5">
                      <button
                        className="browser-mode-button inline-flex h-8 shrink-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.035] px-2.5 text-xs font-medium text-slate-300 transition hover:border-white/[0.12] hover:bg-white/[0.07] hover:text-white"
                        title="Browser Mode"
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.classList.toggle('active');
                        }}
                      >
                        <svg className="browser-icon h-4 w-4" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                          <path d="M2 12H22" stroke="currentColor" strokeWidth="2" />
                          <path d="M12 2C14.5 4.5 16 8 16 12C16 16 14.5 19.5 12 22C9.5 19.5 8 16 8 12C8 8 9.5 4.5 12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        <span className="hidden md:inline">Browser Mode</span>
                      </button>

                      <button
                        className="attach-button flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-slate-400 transition hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-slate-100"
                        title="Attach Image"
                        type="button"
                      >
                        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none">
                          <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
                          <path d="M21 15L16 10L5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>

                      <button
                        className="pdf-attach-button flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-slate-400 transition hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-slate-100"
                        title="Attach PDF"
                        type="button"
                      >
                        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none">
                          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.48-8.48" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>

                      <span className="mx-0.5 hidden h-5 w-px bg-white/[0.07] sm:block" />

                      <button
                        className={`project-picker-chip inline-flex h-8 shrink-0 items-center gap-2 rounded-xl border px-2.5 text-xs font-medium transition ${selectedProject ? 'border-slate-300/20 bg-slate-200/[0.09] text-slate-100 hover:bg-slate-200/[0.14]' : 'border-white/[0.07] bg-white/[0.035] text-slate-300 hover:border-white/[0.12] hover:bg-white/[0.07] hover:text-white'}`}
                        title={selectedProject || 'Choose a local project folder'}
                        onClick={openProjectPicker}
                        type="button"
                      >
                        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none">
                          <path d="M3 7C3 5.89543 3.89543 5 5 5H9.58579C10.1162 5 10.6249 5.21071 11 5.58579L12.4142 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="max-w-[140px] truncate">
                          {selectedProject ? getFolderName(selectedProject) : 'Choose project'}
                        </span>
                      </button>
                    </div>

                    {/* Right side controls */}
                    <div className="flex items-center gap-1.5">
                      <div className="model-selector kimi-model-selector relative shrink-0">
                        <button className="model-button flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 text-xs font-medium text-slate-300 transition hover:border-white/[0.12] hover:bg-white/[0.07] hover:text-white" id="model-button" title="Select AI Model" type="button">
                          <span className="model-name text-slate-200">T-1</span>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="transition-transform">
                            <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <div className="model-dropdown absolute bottom-full right-0 z-50 mb-2 w-56 overflow-hidden rounded-xl border border-white/[0.09] bg-[#121419] shadow-[0_18px_50px_rgba(0,0,0,0.6)]" id="model-dropdown">
                          <div className="model-option active flex cursor-pointer items-center gap-2 border-b border-white/[0.05] px-3.5 py-3 text-sm transition" data-model="temper-1">
                            <span className="model-short rounded-md bg-slate-200/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">T-1</span>
                            <span className="model-full text-[13px] text-slate-300">Temper 1</span>
                          </div>
                          <div className="model-option disabled flex cursor-not-allowed items-center gap-2 px-3.5 py-3 text-sm opacity-45" data-model="temper-1-colossus">
                            <span className="model-short rounded-md bg-slate-200/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">T-1-C</span>
                            <span className="model-full text-[13px] text-slate-400">Temper 1 - Colossus</span>
                            <span className="model-lock ml-auto text-xs opacity-70">🔒</span>
                          </div>
                        </div>
                      </div>

                      <button className="send-button kimi-send flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(180deg,#eef2f7_0%,#aeb7c4_100%)] text-slate-900 shadow-[0_4px_14px_rgba(190,200,215,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:brightness-110 active:scale-95" title="Send" type="button">
                        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none">
                          <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="file-previews flex flex-wrap gap-2 px-1">
                  <button type="button" className="file-preview-btn image-preview-btn mt-2 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-xs text-slate-300" style={{ display: 'none' }} title="Click to preview image">
                    <img className="preview-thumbnail h-10 w-10 rounded-md object-cover" alt="Image thumbnail" />
                    <span className="remove-file-btn px-1 text-slate-500 transition hover:text-white">×</span>
                  </button>
                  <button type="button" className="file-preview-btn pdf-preview-btn mt-2 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-300" style={{ display: 'none' }} title="Click to preview PDF">
                    <span className="pdf-icon">📄</span>
                    <span className="pdf-name max-w-[180px] truncate" />
                    <span className="remove-file-btn px-1 text-slate-500 transition hover:text-white">×</span>
                  </button>
                </div>

                <input type="file" className="image-input" accept="image/*" style={{ display: 'none' }} />
                <input type="file" className="pdf-input" accept=".pdf,.epub,.mobi" style={{ display: 'none' }} />
              </div>
            </div>
          </div>
            </div>

            {/* Floating outline for quick access: up to 4 lines on the right edge; hover reveals a scrollable list of all questions. */}
            <div className="chat-outline absolute right-1 top-1/2 z-30 hidden -translate-y-1/2 items-center sm:flex" aria-label="Chat outline">
              <div className="chat-outline-rail" />
              <div className="chat-outline-popover">
                <div className="chat-outline-list" />
              </div>
            </div>
          </div>
        </div>

        {/* Drawing View */}
        <div className="view-container h-full w-full flex-col" id="drawing-view" style={{ display: 'none' }}>
          <div className="drawing-layout flex h-full min-h-0 flex-col gap-4 p-4 sm:p-5">
            <div className="drawing-toolbar flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#0e1014]/85 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl">
              <div className="tool-group flex items-center gap-2">
                <button className="tool-button active flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.035] text-base text-slate-300 transition hover:bg-white/[0.08] hover:text-white" data-tool="pen" title="Pen" type="button">
                  ✏️
                </button>
                <button className="tool-button flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.035] text-base text-slate-300 transition hover:bg-white/[0.08] hover:text-white" data-tool="pencil" title="Pencil" type="button">
                  ✏️
                </button>
                <button className="tool-button flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.035] text-base text-slate-300 transition hover:bg-white/[0.08] hover:text-white" data-tool="brush" title="Brush" type="button">
                  🖌️
                </button>
                <button className="tool-button flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.035] text-base text-slate-300 transition hover:bg-white/[0.08] hover:text-white" data-tool="eraser" title="Eraser" type="button">
                  🧽
                </button>
              </div>
              <div className="tool-group flex items-center gap-3">
                <input type="color" className="color-picker h-10 w-10 cursor-pointer overflow-hidden rounded-xl border border-white/[0.08] bg-transparent p-1" defaultValue="#ffffff" title="Color" />
                <input type="range" className="size-slider h-1.5 w-24 cursor-pointer accent-slate-300" min="1" max="20" defaultValue="2" title="Size" />
                <span className="size-value min-w-5 rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-center text-xs text-slate-400">2</span>
              </div>
              <div className="tool-group flex items-center gap-2">
                <button className="clear-button flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.035] px-3 text-sm text-slate-300 transition hover:bg-white/[0.08] hover:text-white" title="Clear Canvas" type="button">
                  🗑️ <span className="hidden text-xs sm:inline">Clear</span>
                </button>
                <button className="save-button flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[linear-gradient(180deg,rgba(226,232,240,0.14),rgba(148,163,184,0.06))] px-3 text-sm text-slate-200 transition hover:brightness-125" title="Save Drawing" type="button">
                  💾 <span className="hidden text-xs sm:inline">Save</span>
                </button>
              </div>
            </div>
            <div className="drawing-canvas-container flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0b0d11]/85 p-5 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
              <canvas id="drawing-canvas" className="block max-h-full max-w-full cursor-crosshair rounded-xl bg-[#07080b]" />
            </div>
          </div>
        </div>

        {/* Notes View */}
        <div className="view-container h-full w-full flex-col" id="notes-view" style={{ display: 'none' }}>
          <div className="notes-layout grid h-full min-h-0 auto-rows-min grid-cols-1 gap-4 overflow-y-auto p-4 lg:auto-rows-fr lg:grid-cols-[1.1fr_0.9fr] lg:overflow-hidden">
            <section className="notes-panel flex min-h-[360px] max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0e1014]/85 shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl lg:min-h-0 lg:max-h-none">
              <div className="notes-header flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                <div>
                  <h3 className="text-sm font-semibold tracking-wide text-slate-100">Notes</h3>
                  <p className="mt-0.5 text-xs text-slate-500">Your saved notes and snippets</p>
                </div>
                <button className="add-note-button flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.06] text-lg leading-none text-slate-200 transition hover:border-white/[0.16] hover:bg-white/[0.1] hover:text-white" title="Add new note" type="button">
                  +
                </button>
              </div>
              <div className="notes-list min-h-0 flex-1 space-y-3 overflow-y-auto p-4" />
            </section>

            {/* AI Response panel: choose a saved chat session, edit the text, copy, or save to Notes. */}
            <section className="ai-notes-panel flex min-h-[520px] max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0e1014]/85 shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl lg:min-h-0 lg:max-h-none">
              <div className="ai-notes-header border-b border-white/[0.06] px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold tracking-wide text-slate-100">AI Response</h3>
                    <p className="mt-0.5 text-xs text-slate-500">Choose a session, edit, copy, or save responses to Notes.</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-slate-500">
                    Notes
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <label className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-slate-500" htmlFor="ai-session-select">
                    Session
                  </label>
                  <select
                    id="ai-session-select"
                    className="ai-session-select min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#151820] px-3 py-2 text-xs text-slate-200 outline-none transition focus:border-slate-400/40 focus:ring-2 focus:ring-slate-300/10"
                    defaultValue=""
                  >
                    <option value="">Loading sessions…</option>
                  </select>
                </div>
              </div>
              <div className="ai-notes-content min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" />

              <div className="ai-notes-editor border-t border-white/[0.06] bg-black/20 p-4">
                <label className="mb-2 block text-[11px] uppercase tracking-[0.12em] text-slate-500" htmlFor="ai-notes-textarea">
                  Write or paste
                </label>
                <textarea
                  id="ai-notes-textarea"
                  className="ai-notes-textarea min-h-[92px] w-full resize-y rounded-xl border border-white/[0.08] bg-[#12141a] px-3.5 py-3 text-sm leading-6 text-slate-200 placeholder:text-slate-600 focus:border-slate-400/35 focus:outline-none focus:ring-2 focus:ring-slate-300/10"
                  placeholder="Type your note here, or paste an AI response..."
                />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="ai-notes-toast text-xs text-slate-500 transition-colors" aria-live="polite" />
                  <div className="flex items-center gap-2">
                    <button type="button" className="copy-ai-note-btn rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-white">
                      Copy
                    </button>
                    <button type="button" className="save-ai-note-btn rounded-lg border border-white/[0.08] bg-[linear-gradient(180deg,rgba(226,232,240,0.16),rgba(148,163,184,0.07))] px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:brightness-125">
                      Save to Notes
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Project Folder Picker Modal */}
      {projectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setProjectModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111318] shadow-2xl" role="dialog" aria-modal="true" aria-label="Choose project folder">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-100">Choose project folder</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  AI can browse this folder with read-only filesystem tools via a local MCP server.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className="rounded-lg p-1.5 text-xl leading-none text-slate-500 transition hover:bg-white/[0.06] hover:text-white"
                aria-label="Close project picker"
              >
                &times;
              </button>
            </div>

            <div className="border-b border-white/[0.06] px-5 py-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!fsState.parent || fsState.loading}
                  onClick={() => fsState.parent && browseFolder(fsState.parent)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-sm text-slate-300 transition hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                  title="Parent folder"
                >
                  ↑
                </button>
                <form
                  className="flex min-w-0 flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (pathInput.trim()) browseFolder(pathInput.trim());
                  }}
                >
                  <input
                    type="text"
                    value={pathInput}
                    onChange={(e) => setPathInput(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#0c0e12] px-3 py-2 font-mono text-xs text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-slate-400/35 focus:ring-2 focus:ring-slate-300/10"
                    placeholder="Path to folder..."
                    aria-label="Folder path"
                  />
                  <button
                    type="submit"
                    className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    Go
                  </button>
                </form>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fsState.home && browseFolder(fsState.home)}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-slate-100"
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => fsState.cwd && browseFolder(fsState.cwd)}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-slate-100"
                >
                  App folder
                </button>
                {selectedProject && (
                  <span className="ml-auto truncate rounded-full border border-emerald-300/15 bg-emerald-300/[0.06] px-2.5 py-1 text-[10px] text-emerald-200/80">
                    Current: {getFolderName(selectedProject)}
                  </span>
                )}
              </div>
            </div>

            <div className="h-64 overflow-y-auto px-2 py-2">
              {fsState.loading ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">Loading folders…</div>
              ) : fsState.error ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                  <p className="text-xs text-rose-300/80">{fsState.error}</p>
                  <button
                    type="button"
                    onClick={() => browseFolder(pathInput.trim())}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 transition hover:bg-white/[0.08]"
                  >
                    Try again
                  </button>
                </div>
              ) : fsState.directories.length === 0 ? (
                <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-600">
                  No subfolders here. You can still use this folder.
                </div>
              ) : (
                <div className="space-y-0.5">
                  {fsState.directories.map((dir) => (
                    <button
                      key={dir.path}
                      type="button"
                      onClick={() => browseFolder(dir.path)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                    >
                      <svg className="h-4 w-4 shrink-0 text-slate-500" viewBox="0 0 24 24" fill="none">
                        <path d="M3 7C3 5.89543 3.89543 5 5 5H9.58579C10.1162 5 10.6249 5.21071 11 5.58579L12.4142 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="truncate">{dir.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-black/20 px-5 py-4">
              <div className="min-w-0 text-xs text-slate-500">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-600">Selected folder</span>
                <span className="mt-0.5 block max-w-[270px] truncate font-mono text-[11px] text-slate-300" title={fsState.path}>
                  {fsState.path || '—'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {selectedProject && (
                  <button
                    type="button"
                    onClick={() => applyProject('')}
                    className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 transition hover:bg-white/[0.07] hover:text-slate-200"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!fsState.path || fsState.loading}
                  onClick={() => applyProject(fsState.path)}
                  className="rounded-lg border border-white/[0.1] bg-[linear-gradient(180deg,rgba(226,232,240,0.2),rgba(148,163,184,0.09))] px-3 py-2 text-xs font-medium text-slate-50 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Use this folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Note Modal */}
      <div className="modal fixed inset-0 z-50 items-center justify-center bg-black/70 p-4 backdrop-blur-sm" id="addNoteModal" style={{ display: 'none' }}>
        <div className="modal-content max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#111318] p-5 shadow-2xl">
          <div className="modal-header mb-5 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-100">Add New Note</h3>
            <button className="close-modal rounded-lg p-1.5 text-xl leading-none text-slate-500 transition hover:bg-white/[0.06] hover:text-white" type="button">
              &times;
            </button>
          </div>
          <form className="note-form flex flex-col gap-3.5">
            <textarea className="note-textarea min-h-[120px] resize-y rounded-xl border border-white/[0.08] bg-[#0c0e12] px-3.5 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-slate-400/35 focus:outline-none focus:ring-2 focus:ring-slate-300/10" placeholder="Write your note here..." />
            <input type="file" className="note-image-input" accept="image/*" style={{ display: 'none' }} />
            <button type="button" className="note-attach-button flex h-10 w-10 items-center justify-center self-start rounded-xl border border-white/[0.08] bg-white/[0.04] text-lg text-slate-300 transition hover:bg-white/[0.08]" title="Attach image">
              📎
            </button>
            <img className="note-image-preview max-h-52 rounded-xl object-contain" alt="Note image preview" style={{ display: 'none' }} />
            <div className="note-buttons mt-2 flex justify-end gap-2">
              <button type="button" className="cancel-note rounded-lg border border-white/[0.08] bg-white/[0.04] px-4 py-2 text-sm text-slate-300 transition hover:bg-white/[0.08] hover:text-white">
                Cancel
              </button>
              <button type="submit" className="save-note rounded-lg border border-white/[0.1] bg-[linear-gradient(180deg,rgba(226,232,240,0.2),rgba(148,163,184,0.09))] px-4 py-2 text-sm font-medium text-slate-50 transition hover:brightness-125">
                Save Note
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* View Note Modal */}
      <div className="modal view-note-modal fixed inset-0 z-50 items-center justify-center bg-black/70 p-4 backdrop-blur-sm" id="viewNoteModal" style={{ display: 'none' }}>
        <div className="modal-content max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#111318] p-5 shadow-2xl">
          <div className="modal-header mb-5 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-100">View Note</h3>
            <button className="close-modal rounded-lg p-1.5 text-xl leading-none text-slate-500 transition hover:bg-white/[0.06] hover:text-white" type="button">
              &times;
            </button>
          </div>
          <div className="view-note-content whitespace-pre-wrap text-sm leading-7 text-slate-300" />
          <img className="view-note-image my-4 max-h-[400px] max-w-full rounded-xl object-contain" alt="Note image" style={{ display: 'none' }} />
          <div className="note-timestamp mt-4 text-xs text-slate-600" />
        </div>
      </div>

      {/* File Preview Modal */}
      <div className="modal fixed inset-0 z-50 items-center justify-center bg-black/70 p-4 backdrop-blur-sm" id="filePreviewModal" style={{ display: 'none' }}>
        <div className="modal-content max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#111318] p-5 shadow-2xl">
          <div className="modal-header mb-5 flex items-center justify-between">
            <h3 id="preview-title" className="text-base font-semibold text-slate-100" />
            <button className="close-modal rounded-lg p-1.5 text-xl leading-none text-slate-500 transition hover:bg-white/[0.06] hover:text-white" type="button">
              &times;
            </button>
          </div>
          <div className="preview-content">
            <img className="preview-image max-h-[60vh] max-w-full rounded-xl object-contain" alt="Image preview" style={{ display: 'none' }} />
            <div className="preview-pdf" style={{ display: 'none' }}>
              <div className="pdf-info mb-3">
                <h4 className="pdf-filename text-sm font-semibold text-slate-100" />
                <p className="pdf-description mt-1 text-xs text-slate-500">This is what the AI will see from your PDF:</p>
              </div>
              <div className="pdf-content-preview max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#0c0e12] p-4 text-xs leading-6 text-slate-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Agent;
