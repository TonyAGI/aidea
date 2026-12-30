// UI Components - Handles all UI-related functions
class UIComponents {
  constructor() {
    this.currentView = 'ai';
    this.isDrawing = false;
    this.lastX = 0;
    this.lastY = 0;
    this.stagedImageUrl = null;
    this.stagedPdfFile = null;

    // Drawing properties
    this.currentTool = 'pen';
    this.currentColor = '#ffffff';
    this.currentSize = 2;
    this.isDrawingActive = false;

    // Reasoning panel state
    this.reasoningPanel = null;
    this.reasoningStepsList = null;
    this.reasoningToggleButton = null;
    this.reasoningSteps = [];
    this.reasoningTimer = null;
    this.reasoningStageIndex = 0;
    this.reasoningPreviewStages = [
      'Analyzing your prompt',
      'Reviewing context & attachments',
      'Planning the response outline',
      'Drafting the final answer'
    ];
  }

  // Initialize UI components
  init() {
    this.setupCanvas();
    this.setupEventListeners();
    this.setupDrawingTools();
    this.setupReasoningPanel();
    this.setupNotesAI();
    this.setupChatOutline();
    this.renderNotes();
    this.showView('ai'); // Start with AI view
    this.updateChatOutline();
  }

  // Setup drawing canvas
  // Setup drawing canvas
  setupCanvas() {
    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Remove existing listener if present to avoid duplicates
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
    }

    this.resizeHandler = () => {
      const container = canvas.parentElement;
      const newWidth = container.clientWidth - 40; // Account for padding
      const newHeight = container.clientHeight - 40;

      // Only resize if dimensions actually changed
      if (canvas.width !== newWidth || canvas.height !== newHeight) {
        // Create temp canvas to save content
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');

        // Save current content
        if (canvas.width > 0 && canvas.height > 0) {
          tempCtx.drawImage(canvas, 0, 0);
        }

        // Resize main canvas
        canvas.width = newWidth;
        canvas.height = newHeight;

        // Restore content
        ctx.drawImage(tempCanvas, 0, 0);
      }

      // Restore context properties
      ctx.strokeStyle = this.currentColor;
      ctx.lineWidth = this.currentSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    };

    // Initial resize
    this.resizeHandler();
    window.addEventListener('resize', this.resizeHandler);
  }

  // Setup drawing tools
  setupDrawingTools() {
    // Only select drawing tools from the drawing view, not the input tools
    const drawingView = document.getElementById('drawing-view');
    if (!drawingView) return;

    const toolButtons = drawingView.querySelectorAll('.tool-button[data-tool]');
    const colorPicker = drawingView.querySelector('.color-picker');
    const sizeSlider = drawingView.querySelector('.size-slider');
    const sizeValue = drawingView.querySelector('.size-value');
    const clearButton = drawingView.querySelector('.clear-button');
    const saveButton = drawingView.querySelector('.save-button');

    // Tool selection
    toolButtons.forEach(button => {
      button.addEventListener('click', () => {
        toolButtons.forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
        this.currentTool = button.dataset.tool;
        this.updateDrawingContext();
      });
    });

    // Color picker
    if (colorPicker) {
      colorPicker.addEventListener('change', (e) => {
        this.currentColor = e.target.value;
        this.updateDrawingContext();
      });
    }

    // Size slider
    if (sizeSlider && sizeValue) {
      sizeSlider.addEventListener('input', (e) => {
        this.currentSize = parseInt(e.target.value);
        sizeValue.textContent = this.currentSize;
        this.updateDrawingContext();
      });
    }

    // Clear button
    if (clearButton) {
      clearButton.addEventListener('click', () => {
        this.clearCanvas();
      });
    }

    // Save button
    if (saveButton) {
      saveButton.addEventListener('click', () => {
        this.saveDrawing();
      });
    }
  }

  // Update drawing context
  updateDrawingContext() {
    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = this.currentColor;
    ctx.lineWidth = this.currentSize;

    if (this.currentTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // Clear canvas
  clearCanvas() {
    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Save drawing
  saveDrawing() {
    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = 'ai-dea-drawing.png';
    link.href = canvas.toDataURL();
    link.click();
  }

  // Canvas event handlers
  startDrawing(e) {
    if (this.currentView !== 'drawing') return;

    this.isDrawingActive = true;
    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    this.lastX = e.clientX - rect.left;
    this.lastY = e.clientY - rect.top;
  }

  draw(e) {
    if (!this.isDrawingActive || this.currentView !== 'drawing') return;

    const canvas = document.getElementById('drawing-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(this.lastX, this.lastY);
    ctx.lineTo(currentX, currentY);
    ctx.stroke();

    [this.lastX, this.lastY] = [currentX, currentY];
  }

  stopDrawing() {
    this.isDrawingActive = false;
  }

  // View management
  showView(view) {
    // Hide all views - use !important to override any CSS
    document.querySelectorAll('.view-container').forEach(container => {
      container.style.setProperty('display', 'none', 'important');
    });

    // Show selected view with appropriate display type
    const targetView = document.getElementById(`${view}-view`);
    if (targetView) {
      // All view containers are flex-column shells
      targetView.style.setProperty('display', 'flex', 'important');
    }

    // Update menu buttons (old style)
    document.querySelectorAll('.menu-button').forEach(button => {
      button.classList.remove('active');
    });

    const activeButton = document.querySelector(`[data-view="${view}"]`);
    if (activeButton) {
      activeButton.classList.add('active');
    }

    // Update view switcher buttons (current UI)
    document.querySelectorAll('.view-switch-button').forEach(button => {
      button.classList.remove('active');
    });

    const activeViewButton = document.querySelector(`.view-switch-button[data-view="${view}"]`);
    if (activeViewButton) {
      activeViewButton.classList.add('active');
    }

    this.currentView = view;

    // Setup canvas if switching to drawing view
    if (view === 'drawing') {
      setTimeout(() => {
        this.setupCanvas();
      }, 100);
    }

    // Load existing AI responses if switching to notes view
    if (view === 'notes') {
      this.renderNotes();
      this.loadExistingAIResponses();
    }

    if (view === 'ai') {
      this.updateChatOutline();
      this.updateActiveOutlineItem();
    }
  }

  // Modern floating outline integrated on the right edge of the chat for quick navigation.
  // The rail stays as 1-4 lines; hovering/focusing/tapping expands the full
  // scrollable list of user questions.
  setupChatOutline() {
    const messagesContainer = document.querySelector('.user-messages');
    const outline = document.querySelector('.chat-outline');
    const rail = outline?.querySelector('.chat-outline-rail') || null;
    const outlineList = outline?.querySelector('.chat-outline-list') || null;

    if (rail && !rail.dataset.bound) {
      rail.dataset.bound = 'true';
      rail.addEventListener('click', (event) => {
        const line = event.target.closest('[data-outline-target]');
        if (!line) {
          // Tapping the padding toggles the list for touch devices.
          outline.classList.toggle('open');
          return;
        }
        this.scrollToUserMessage(Number(line.dataset.outlineTarget));
        if (window.matchMedia?.('(hover: none)').matches) {
          outline.classList.add('open');
        }
      });
    }

    if (outlineList && !outlineList.dataset.bound) {
      outlineList.dataset.bound = 'true';
      outlineList.addEventListener('click', (event) => {
        const item = event.target.closest('[data-outline-index]');
        if (!item) return;
        this.scrollToUserMessage(Number(item.dataset.outlineIndex));
        item.blur();
      });
    }

    if (outline && !outline.dataset.bound) {
      outline.dataset.bound = 'true';
      outline.addEventListener('mouseenter', () => this.scrollOutlineActiveIntoView());
      outline.addEventListener('focusin', () => this.scrollOutlineActiveIntoView());
      document.addEventListener('click', (event) => {
        if (!outline.contains(event.target)) outline.classList.remove('open');
      });
    }

    if (messagesContainer && !messagesContainer.dataset.outlineBound) {
      messagesContainer.dataset.outlineBound = 'true';
      messagesContainer.addEventListener('scroll', () => {
        this.updateActiveOutlineItem();
      }, { passive: true });
    }

    if (messagesContainer && !this.outlineObserver) {
      this.outlineObserver = new MutationObserver(() => {
        this.updateChatOutline();
      });
      this.outlineObserver.observe(messagesContainer, { childList: true });
    }
  }

  updateChatOutline() {
    const outline = document.querySelector('.chat-outline');
    const rail = outline?.querySelector('.chat-outline-rail');
    const outlineList = outline?.querySelector('.chat-outline-list');
    const messagesContainer = document.querySelector('.user-messages');
    if (!outline || !rail || !outlineList || !messagesContainer) return;

    const userMessages = Array.from(messagesContainer.querySelectorAll('.user-message'));
    const isEmpty = userMessages.length === 0;
    outline.classList.toggle('is-empty', isEmpty);

    if (isEmpty) {
      rail.innerHTML = '';
      outlineList.innerHTML = '';
      outline.classList.remove('open');
      return;
    }

    // Collapse the rail to 1-4 lines depending on conversation length. Each
    // line represents a slice of the chat so active scroll position maps cleanly.
    const lineCount = Math.min(userMessages.length, 4);
    rail.innerHTML = Array.from({ length: lineCount }, (_, lineIndex) => {
      const targetIndex = Math.floor((lineIndex / lineCount) * userMessages.length);
      return `<button type="button" class="chat-outline-line" data-outline-line="${lineIndex}" data-outline-target="${targetIndex}" aria-label="Jump to message ${targetIndex + 1}"></button>`;
    }).join('');

    outlineList.innerHTML = userMessages.map((message, index) => {
      message.dataset.outlineIndex = String(index);
      const paragraph = message.querySelector('p');
      let text = (paragraph?.textContent || message.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        const image = message.querySelector('img');
        const pdf = message.querySelector('.pdf-info');
        text = image ? 'Image attachment' : pdf ? pdf.textContent.trim() : 'Message';
      }
      const label = this.escapeHtml(text);
      const attrLabel = label.replace(/"/g, '&quot;');
      return `
        <button type="button" class="chat-outline-item" data-outline-index="${index}" title="${attrLabel}">
          <span class="chat-outline-text">${label}</span>
          <span class="chat-outline-dash" aria-hidden="true"></span>
        </button>
      `;
    }).join('');

    this.updateActiveOutlineItem();
  }

  updateActiveOutlineItem() {
    const messagesContainer = document.querySelector('.user-messages');
    const outline = document.querySelector('.chat-outline');
    if (!messagesContainer || !outline) return;

    const userMessages = Array.from(messagesContainer.querySelectorAll('.user-message'));
    if (userMessages.length === 0) return;

    const containerTop = messagesContainer.getBoundingClientRect().top;
    let activeIndex = 0;
    userMessages.forEach((message, index) => {
      if (message.getBoundingClientRect().top <= containerTop + 120) {
        activeIndex = index;
      }
    });

    if (messagesContainer.scrollTop + messagesContainer.clientHeight >= messagesContainer.scrollHeight - 8) {
      activeIndex = userMessages.length - 1;
    }

    this.setOutlineActiveState(activeIndex, userMessages.length);
  }

  // Keep list items and the collapsed rail lines in sync with the active question.
  setOutlineActiveState(activeIndex, total) {
    const outline = document.querySelector('.chat-outline');
    if (!outline) return;

    outline.querySelectorAll('.chat-outline-item').forEach((item, index) => {
      item.classList.toggle('active', index === activeIndex);
    });

    const lines = Array.from(outline.querySelectorAll('.chat-outline-line'));
    lines.forEach((line, lineIndex) => {
      const bandStart = Math.floor((lineIndex / lines.length) * total);
      const bandEnd = lineIndex === lines.length - 1
        ? total
        : Math.floor(((lineIndex + 1) / lines.length) * total);
      line.classList.toggle('active', activeIndex >= bandStart && activeIndex < bandEnd);
    });
  }

  // Scroll the hover popover so the active question is visible without moving the chat.
  scrollOutlineActiveIntoView() {
    const popover = document.querySelector('.chat-outline-popover');
    const activeItem = popover?.querySelector('.chat-outline-item.active');
    if (!popover || !activeItem) return;

    const popoverRect = popover.getBoundingClientRect();
    const itemRect = activeItem.getBoundingClientRect();
    const padding = 8;
    if (itemRect.top < popoverRect.top + padding) {
      popover.scrollTop -= (popoverRect.top + padding - itemRect.top);
    } else if (itemRect.bottom > popoverRect.bottom - padding) {
      popover.scrollTop += (itemRect.bottom - (popoverRect.bottom - padding));
    }
  }

  scrollToUserMessage(index) {
    const messagesContainer = document.querySelector('.user-messages');
    if (!messagesContainer) return;

    const userMessages = messagesContainer.querySelectorAll('.user-message');
    const target = userMessages[index];
    if (!target) return;

    const targetTop = target.getBoundingClientRect().top
      - messagesContainer.getBoundingClientRect().top
      + messagesContainer.scrollTop
      - 16;

    messagesContainer.scrollTo({
      top: Math.max(targetTop, 0),
      behavior: 'smooth'
    });

    this.setOutlineActiveState(index, userMessages.length);
    document.querySelector('.chat-outline')?.classList.remove('open');

    target.classList.add('outline-target');
    setTimeout(() => target.classList.remove('outline-target'), 1200);
  }

  // Group flat chat history into conversation sessions
  groupChatHistory(messages) {
    const convos = [];
    let currentConvo = null;

    messages.forEach((msg, idx) => {
      const isNewUserTurn = msg.role === 'user' && (
        !currentConvo ||
        (currentConvo.messages.length > 0 && currentConvo.messages[currentConvo.messages.length - 1].role === 'assistant')
      );

      if (isNewUserTurn) {
        if (currentConvo) convos.push(currentConvo);
        currentConvo = {
          id: `conv_${idx}`,
          title: msg.text?.substring(0, 50) || 'Untitled Chat',
          timestamp: msg.timestamp || new Date().toLocaleString(),
          messages: [msg]
        };
      } else if (currentConvo) {
        currentConvo.messages.push(msg);
        if (msg.role === 'assistant' && currentConvo.title === 'Untitled Chat') {
          currentConvo.title = currentConvo.messages[0].text?.substring(0, 50) || 'Untitled Chat';
        }
      }
    });

    if (currentConvo) convos.push(currentConvo);
    return convos;
  }

  // Wire up session picker, response actions, and draft editor in Notes > AI Response
  setupNotesAI() {
    const sessionSelect = document.querySelector('.ai-session-select');
    if (sessionSelect && !sessionSelect.dataset.bound) {
      sessionSelect.dataset.bound = 'true';
      sessionSelect.addEventListener('change', (e) => {
        this.loadExistingAIResponses(e.target.value);
      });
    }

    const aiNotesContent = document.querySelector('.ai-notes-content');
    if (aiNotesContent && !aiNotesContent.dataset.bound) {
      aiNotesContent.dataset.bound = 'true';
      aiNotesContent.addEventListener('click', (e) => {
        const button = e.target.closest('[data-ai-action]');
        if (!button) return;
        const index = Number(button.dataset.responseIndex);
        const response = this.currentAIResponses?.[index];
        if (!response) return;
        const action = button.dataset.aiAction;

        if (action === 'copy') {
          this.copyText(response.text).then(() => {
            this.flashButtonLabel(button, 'Copied');
            this.showAIToast('Response copied to clipboard');
          });
        } else if (action === 'edit') {
          const textarea = document.querySelector('.ai-notes-textarea');
          if (textarea) {
            textarea.value = response.text || '';
            this.saveAINotesDraft(textarea.value);
            textarea.focus();
            this.showAIToast('Loaded response into the editor');
          }
        } else if (action === 'save') {
          const saved = window.storageService.addNote({
            text: response.text || '',
            imageUrl: null,
            timestamp: Date.now()
          });
          if (saved) {
            this.renderNotes();
            this.flashButtonLabel(button, 'Saved');
            this.showAIToast('Saved response to Notes');
          }
        }
      });
    }

    const textarea = document.querySelector('.ai-notes-textarea');
    if (textarea && !textarea.dataset.bound) {
      textarea.dataset.bound = 'true';
      try {
        const draft = localStorage.getItem('aiNotesDraft');
        if (draft) textarea.value = draft;
      } catch (error) {
        console.error('Error loading AI notes draft:', error);
      }
      textarea.addEventListener('input', () => this.saveAINotesDraft(textarea.value));
    }

    const copyDraftButton = document.querySelector('.copy-ai-note-btn');
    if (copyDraftButton && !copyDraftButton.dataset.bound) {
      copyDraftButton.dataset.bound = 'true';
      copyDraftButton.addEventListener('click', () => {
        const value = textarea?.value || '';
        if (!value.trim()) {
          this.showAIToast('Nothing to copy yet');
          return;
        }
        this.copyText(value).then(() => {
          this.showAIToast('Copied editor text');
        });
      });
    }

    const saveDraftButton = document.querySelector('.save-ai-note-btn');
    if (saveDraftButton && !saveDraftButton.dataset.bound) {
      saveDraftButton.dataset.bound = 'true';
      saveDraftButton.addEventListener('click', () => {
        const value = textarea?.value.trim() || '';
        if (!value) {
          this.showAIToast('Type a note first');
          return;
        }
        if (window.storageService.addNote({ text: value, imageUrl: null, timestamp: Date.now() })) {
          this.renderNotes();
          this.showAIToast('Saved to Notes');
        }
      });
    }
  }

  saveAINotesDraft(value) {
    try {
      localStorage.setItem('aiNotesDraft', value);
    } catch (error) {
      console.error('Error saving AI notes draft:', error);
    }
  }

  showAIToast(message) {
    const toast = document.querySelector('.ai-notes-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('text-slate-200');
    clearTimeout(this.aiToastTimer);
    this.aiToastTimer = setTimeout(() => {
      toast.textContent = '';
      toast.classList.remove('text-slate-200');
    }, 2200);
  }

  flashButtonLabel(button, label) {
    if (!button) return;
    const original = button.dataset.originalLabel || button.textContent;
    button.dataset.originalLabel = original;
    button.textContent = label;
    setTimeout(() => {
      button.textContent = original;
    }, 1500);
  }

  async copyText(text) {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
      throw new Error('Clipboard API unavailable');
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
  }

  // Load existing AI responses into the notes AI panel
  loadExistingAIResponses(sessionValue = null) {
    const aiNotesContent = document.querySelector('.ai-notes-content');
    if (!aiNotesContent) return;

    const chatHistory = window.storageService.loadChatHistory();
    const allResponses = chatHistory.filter((message) => message.role === 'assistant');
    const sessions = this.groupChatHistory(chatHistory)
      .map((session) => ({
        ...session,
        assistantMessages: session.messages.filter((message) => message.role === 'assistant')
      }))
      .filter((session) => session.assistantMessages.length > 0);

    const sessionSelect = document.querySelector('.ai-session-select');
    let selectedSession = sessionValue ?? this.selectedAISession;
    if (selectedSession !== 'all' && !sessions.some((session) => session.id === selectedSession)) {
      selectedSession = sessions.length ? sessions[sessions.length - 1].id : 'all';
    }
    this.selectedAISession = selectedSession;

    if (sessionSelect) {
      const options = [
        `<option value="all">All sessions (${allResponses.length} response${allResponses.length === 1 ? '' : 's'})</option>`,
        ...sessions.slice().reverse().map((session) => {
          const count = session.assistantMessages.length;
          const title = this.escapeHtml(session.title || 'Untitled Chat');
          const parsedDate = new Date(session.timestamp);
          const dateLabel = Number.isNaN(parsedDate.getTime())
            ? (session.timestamp || '')
            : parsedDate.toLocaleDateString();
          return `<option value="${session.id}">${title} · ${this.escapeHtml(dateLabel)} (${count})</option>`;
        })
      ];
      sessionSelect.innerHTML = options.join('');
      sessionSelect.value = selectedSession;
    }

    const responses = selectedSession === 'all'
      ? allResponses
      : (sessions.find((session) => session.id === selectedSession)?.assistantMessages || []);
    this.currentAIResponses = responses;

    if (responses.length === 0) {
      aiNotesContent.innerHTML = `
        <div class="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] px-6 py-10 text-center">
          <div class="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-xs font-semibold text-slate-500">AI</div>
          <p class="text-sm font-medium text-slate-300">No AI responses yet</p>
          <p class="mt-1 max-w-xs text-xs leading-5 text-slate-500">Start a conversation in the AI Response view and your replies will appear here.</p>
        </div>`;
      return;
    }

    const actionButtonClass = 'rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-slate-100';
    const saveButtonClass = 'rounded-lg border border-white/[0.08] bg-[linear-gradient(180deg,rgba(226,232,240,0.14),rgba(148,163,184,0.06))] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:brightness-125';

    aiNotesContent.innerHTML = responses.map((response, index) => `
      <article class="ai-response-item group rounded-xl border border-white/[0.07] bg-white/[0.025] p-4 transition hover:border-white/[0.12] hover:bg-white/[0.04]">
        <div class="mb-3 flex items-center justify-between gap-3 text-[11px] text-slate-500">
          <span class="font-medium uppercase tracking-[0.12em] text-slate-500">AI Response</span>
          <span class="ai-response-timestamp">${this.escapeHtml(response.timestamp || '')}</span>
        </div>
        <div class="ai-response-content ai-markdown">${this.processAIResponse(response.text || '')}</div>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] pt-3">
          <button type="button" class="${actionButtonClass}" data-ai-action="copy" data-response-index="${index}">Copy</button>
          <button type="button" class="${actionButtonClass}" data-ai-action="edit" data-response-index="${index}">Use in editor</button>
          <button type="button" class="${saveButtonClass}" data-ai-action="save" data-response-index="${index}">Save to Notes</button>
        </div>
      </article>
    `).join('');

    aiNotesContent.scrollTop = 0;
  }

  // Message rendering
  appendMessage(text, imageUrl, pdfFile, isAI = false, reasoningDetails = null, activity = null) {
    const messagesContainer = document.querySelector('.user-messages');
    if (!messagesContainer) return;

    const messageDiv = document.createElement('div');
    messageDiv.className = isAI ? 'message ai-message' : 'message user-message';
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    messageDiv.dataset.messageId = messageId;

    if (imageUrl) {
      const img = document.createElement('img');
      img.src = imageUrl;
      img.alt = 'Uploaded image';
      messageDiv.appendChild(img);
    }

    if (pdfFile) {
      const pdfInfo = document.createElement('div');
      pdfInfo.className = 'pdf-info';
      pdfInfo.innerHTML = `📚 ${pdfFile}`;
      messageDiv.appendChild(pdfInfo);
    }

    if (text) {
      if (isAI) {
        // Thinking / activity dropdown sits above the assistant response
        const activityWindow = this.createReasoningToggle(messageId, reasoningDetails, activity, text);
        if (activityWindow) {
          messageDiv.appendChild(activityWindow);
        }

        // For AI messages, create a proper content container with markdown support
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content ai-markdown';
        contentDiv.innerHTML = this.processAIResponse(text);
        messageDiv.appendChild(contentDiv);

        // Copy and save-to-notes actions for the whole response
        const actions = document.createElement('div');
        actions.className = 'message-actions mt-2.5 flex items-center justify-end gap-2';
        const actionButtonClass = 'rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-slate-100';

        const copyButton = document.createElement('button');
        copyButton.type = 'button';
        copyButton.className = actionButtonClass;
        copyButton.textContent = 'Copy';
        copyButton.addEventListener('click', () => {
          this.copyText(text).then(() => this.flashButtonLabel(copyButton, 'Copied'));
        });

        const saveButton = document.createElement('button');
        saveButton.type = 'button';
        saveButton.className = actionButtonClass;
        saveButton.textContent = 'Save to Notes';
        saveButton.addEventListener('click', () => {
          if (window.storageService.addNote({ text, imageUrl: null, timestamp: Date.now() })) {
            this.renderNotes();
            this.flashButtonLabel(saveButton, 'Saved');
          }
        });

        actions.appendChild(copyButton);
        actions.appendChild(saveButton);
        messageDiv.appendChild(actions);

        // Also mirror to notes AI response panel if it is currently visible
        this.mirrorToNotesAI();
      } else {
        const p = document.createElement('p');
        p.textContent = text;
        messageDiv.appendChild(p);
      }
    }

    messagesContainer.appendChild(messageDiv);
    this.updateChatOutline();
    // Smooth scroll to bottom with a small delay to ensure DOM is updated
    setTimeout(() => {
      messagesContainer.scrollTo({
        top: messagesContainer.scrollHeight,
        behavior: 'smooth'
      });
      this.updateActiveOutlineItem();
    }, 50);
  }

  // Build the structured thinking / activity model shown above an AI answer
  buildActivityModel(reasoningDetails, activity, responseText = '') {
    const safeActivity = activity && typeof activity === 'object' ? activity : {};
    const thinkingParts = [];
    const seenParts = new Set();

    const addThoughtText = (value) => {
      this.splitThoughtParts(value).forEach((part) => {
        const key = part.toLowerCase();
        if (!seenParts.has(key)) {
          seenParts.add(key);
          thinkingParts.push(part);
        }
      });
    };

    if (Array.isArray(safeActivity.thinking)) {
      safeActivity.thinking.forEach((entry) => {
        if (typeof entry === 'string') {
          addThoughtText(entry);
        } else if (entry && typeof entry === 'object') {
          addThoughtText(entry.text || entry.summary || entry.content || '');
        }
      });
    }

    if (reasoningDetails) {
      this.normalizeReasoningDetails(reasoningDetails).forEach((text) => addThoughtText(text));
    }

    const toolCalls = Array.isArray(safeActivity.toolCalls)
      ? safeActivity.toolCalls.filter((call) => call && typeof call === 'object')
      : [];
    const webSearch = safeActivity.webSearch && Array.isArray(safeActivity.webSearch.results)
      ? safeActivity.webSearch
      : null;
    const codeChanges = Array.isArray(safeActivity.codeChanges) && safeActivity.codeChanges.length > 0
      ? safeActivity.codeChanges
      : this.extractCodeChanges(responseText);
    const durationMs = Number(safeActivity.durationMs) || 0;

    return {
      thinkingParts,
      toolCalls,
      webSearch,
      codeChanges,
      durationMs,
      hasActivity: thinkingParts.length > 0
        || toolCalls.length > 0
        || Boolean(webSearch)
        || codeChanges.length > 0
    };
  }

  // Split a model's reasoning into scannable parts/paragraphs
  splitThoughtParts(value) {
    const raw = String(value || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];

    const lines = raw
      .split('\n')
      .map((line) => line
        .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
        .replace(/^#+\s*/, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim())
      .filter(Boolean);

    const chunks = [];
    lines.forEach((line) => {
      if (line.length <= 360) {
        chunks.push(line);
        return;
      }
      const sentences = line.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [line];
      let current = '';
      sentences.forEach((sentence) => {
        const piece = sentence.trim();
        if (!piece) return;
        if (current && current.length + piece.length + 1 > 320) {
          chunks.push(current);
          current = piece;
        } else {
          current = current ? `${current} ${piece}` : piece;
        }
      });
      if (current) chunks.push(current);
    });

    return chunks.slice(0, 28);
  }

  buildActivitySummary(model) {
    const parts = [];
    if (model.thinkingParts.length > 0) {
      parts.push(model.durationMs > 0
        ? `Thought for ${this.formatDuration(model.durationMs)}`
        : 'Thought process');
    }
    if (model.webSearch) {
      parts.push('Searched the web');
    }
    const toolSummary = this.summarizeToolCalls(model.toolCalls);
    if (toolSummary) {
      parts.push(toolSummary);
    }
    if (model.codeChanges.length > 0) {
      parts.push(`${model.codeChanges.length} code ${model.codeChanges.length === 1 ? 'change' : 'changes'}`);
    }
    return parts.join(' · ');
  }

  formatDuration(ms) {
    const value = Number(ms) || 0;
    if (value < 1000) return `${Math.max(1, Math.round(value))}ms`;
    if (value < 60000) return `${Math.max(1, Math.round(value / 1000))}s`;
    const minutes = Math.floor(value / 60000);
    const seconds = Math.round((value % 60000) / 1000);
    return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }

  summarizeToolCalls(calls) {
    if (!Array.isArray(calls) || calls.length === 0) return '';
    const commands = calls.filter((call) => call.name === 'run_command').length;
    const reads = calls.filter((call) => /^read_(?!media)/.test(call.name || '')).length;
    const lookups = calls.filter((call) => /^(list_|directory_tree|search_files|get_file_info)/.test(call.name || '')).length;
    const media = calls.filter((call) => call.name === 'read_media_file').length;
    const known = commands + reads + lookups + media;
    const others = Math.max(0, calls.length - known);

    const phrases = [];
    if (commands) phrases.push(`Ran ${commands} command${commands === 1 ? '' : 's'}`);
    if (reads) phrases.push(`Read ${reads} file${reads === 1 ? '' : 's'}`);
    if (lookups) phrases.push(`${lookups} filesystem lookup${lookups === 1 ? '' : 's'}`);
    if (media) phrases.push(`Read ${media} media file${media === 1 ? '' : 's'}`);
    if (others) phrases.push(`${others} tool call${others === 1 ? '' : 's'}`);
    return phrases.join(', ');
  }

  renderActivityPanel(model) {
    const sections = [];
    if (model.thinkingParts.length > 0) {
      sections.push(this.renderThinkingSection(model.thinkingParts));
    }
    if (model.webSearch) {
      sections.push(this.renderWebSearchSection(model.webSearch));
    }
    if (model.toolCalls.length > 0) {
      sections.push(this.renderToolActivitySection(model.toolCalls));
    }
    if (model.codeChanges.length > 0) {
      sections.push(this.renderCodeChangesSection(model.codeChanges));
    }
    return sections.join('');
  }

  renderThinkingSection(parts) {
    const items = parts.map((part, index) => `
      <div class="activity-thought-part">
        <span class="activity-thought-index">${String(index + 1).padStart(2, '0')}</span>
        <p>${this.escapeHtml(part)}</p>
      </div>
    `).join('');
    return `
      <section class="activity-section activity-thinking-section">
        <div class="activity-section-title">Thinking</div>
        <div class="activity-thought-list">${items}</div>
      </section>
    `;
  }

  renderWebSearchSection(search) {
    const query = String(search.query || '').trim();
    const results = search.results.slice(0, 10);
    const resultRows = results.length > 0
      ? results.map((result) => {
          const safeUrl = this.getSafeUrl(result.url);
          const title = String(result.title || result.url || 'Result');
          const snippet = String(result.snippet || '');
          return `
            <a class="activity-result" href="${this.escapeHtml(safeUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" title="${this.escapeHtml(snippet).replace(/"/g, '&quot;')}">
              <span class="activity-result-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"></circle>
                  <path d="M3 12H21M12 3C14.5 5.5 15.8 8.6 15.8 12C15.8 15.4 14.5 18.5 12 21C9.5 18.5 8.2 15.4 8.2 12C8.2 8.6 9.5 5.5 12 3Z" stroke="currentColor" stroke-width="2"></path>
                </svg>
              </span>
              <span class="activity-result-title">${this.escapeHtml(title)}</span>
              <span class="activity-result-domain">${this.escapeHtml(this.getDomain(result.url))}</span>
            </a>
          `;
        }).join('')
      : '<p class="activity-empty">No search results were returned.</p>';

    return `
      <section class="activity-section activity-search-section">
        <div class="activity-section-title">
          <span class="activity-section-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" width="13" height="13">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"></circle>
              <path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
            </svg>
          </span>
          Searched the web
        </div>
        ${query ? `<div class="activity-search-query">“${this.escapeHtml(query)}”</div>` : ''}
        <div class="activity-results">${resultRows}</div>
      </section>
    `;
  }

  renderToolActivitySection(calls) {
    const items = calls.map((call) => this.renderToolActivityItem(call)).join('');
    return `
      <section class="activity-section activity-tools-section">
        <div class="activity-section-title">Actions</div>
        <div class="activity-tool-list">${items}</div>
      </section>
    `;
  }

  renderToolActivityItem(call) {
    const name = call.name || 'tool';
    const args = call.arguments && typeof call.arguments === 'object' ? call.arguments : {};
    const output = call.output == null ? '' : String(call.output);
    const success = call.success !== false && !output.startsWith('Error');
    const title = this.getToolTitle(name);
    const target = this.getToolTarget(name, args);
    const request = this.formatToolRequest(name, args, call.rawArguments);
    const duration = call.durationMs > 0
      ? `<span class="activity-tool-duration">${this.escapeHtml(this.formatDuration(call.durationMs))}</span>`
      : '';
    const status = success
      ? duration
      : `${duration}<span class="activity-tool-failed">Failed</span>`;

    return `
      <details class="activity-tool-item${success ? '' : ' failed'}">
        <summary class="activity-tool-summary">
          <svg class="activity-tool-chevron" viewBox="0 0 24 24" fill="none" width="12" height="12" aria-hidden="true">
            <path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
          <span class="activity-tool-title">${this.escapeHtml(title)}</span>
          ${target ? `<span class="activity-tool-target">${this.escapeHtml(target)}</span>` : ''}
          <span class="activity-tool-status">${status}</span>
        </summary>
        <div class="activity-tool-body">
          ${request ? `<div class="activity-code-block"><div class="activity-code-label">Request</div><pre><code>${this.escapeHtml(request)}</code></pre></div>` : ''}
          ${output ? `<div class="activity-code-block${success ? '' : ' activity-code-error'}"><div class="activity-code-label">Response</div><pre><code>${this.escapeHtml(output)}</code></pre></div>` : ''}
        </div>
      </details>
    `;
  }

  getToolTitle(name) {
    const labels = {
      run_command: 'Ran a command',
      list_directory: 'Listed folder',
      list_directory_with_sizes: 'Listed folder',
      directory_tree: 'Viewed folder tree',
      read_file: 'Read file',
      read_text_file: 'Read file',
      read_multiple_files: 'Read multiple files',
      read_media_file: 'Read media file',
      search_files: 'Searched files',
      get_file_info: 'Inspected file',
      list_allowed_directories: 'Checked project folders'
    };
    if (labels[name]) return labels[name];
    return String(name || 'tool').replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
  }

  getToolTarget(name, args) {
    if (name === 'run_command' || !args || typeof args !== 'object') return '';
    if (Array.isArray(args.paths) && args.paths.length > 0) {
      const visible = args.paths.slice(0, 2).map(String).join(', ');
      return args.paths.length > 2 ? `${visible} +${args.paths.length - 2} more` : visible;
    }
    const targetPath = args.path || args.directory || '';
    if (args.pattern && targetPath) return `"${args.pattern}" in ${targetPath}`;
    if (args.pattern) return String(args.pattern);
    if (targetPath) return String(targetPath);
    return '';
  }

  formatToolRequest(name, args, rawArguments) {
    if (name === 'run_command') {
      if (args && typeof args.command === 'string') return args.command;
      return rawArguments || '';
    }
    if (rawArguments && Object.keys(args || {}).length === 0) {
      return rawArguments;
    }
    try {
      return JSON.stringify(args || {}, null, 2);
    } catch {
      return String(args || '');
    }
  }

  renderCodeChangesSection(changes) {
    const items = changes.map((change) => {
      const filePath = String(change.filePath || 'Proposed changes');
      const language = String(change.language || 'code');
      const lineCount = Number(change.lineCount) || String(change.code || '').split('\n').length;
      return `
        <details class="activity-code-change">
          <summary class="activity-code-summary">
            <span class="activity-code-file">${this.escapeHtml(filePath)}</span>
            <span class="activity-code-meta">${this.escapeHtml(language)} · +${lineCount} line${lineCount === 1 ? '' : 's'}</span>
          </summary>
          <pre class="activity-code-preview"><code>${this.escapeHtml(String(change.code || ''))}</code></pre>
        </details>
      `;
    }).join('');

    return `
      <section class="activity-section activity-code-section">
        <div class="activity-section-title">Code changes</div>
        <div class="activity-code-list">${items}</div>
      </section>
    `;
  }

  // Detect fenced code blocks that are clearly tied to a file path so they can
  // also appear as compact "Code changes" entries inside the thinking window.
  extractCodeChanges(text) {
    if (!text || typeof text !== 'string') return [];
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const changes = [];
    let index = 0;

    while (index < lines.length) {
      const fenceMatch = lines[index].match(/^\s*```\s*([\w+-]*)\s*$/);
      if (!fenceMatch) {
        index += 1;
        continue;
      }

      const language = fenceMatch[1] || 'text';
      const codeLines = [];
      let end = index + 1;
      while (end < lines.length && !/^\s*```\s*$/.test(lines[end])) {
        codeLines.push(lines[end]);
        end += 1;
      }
      if (end >= lines.length) break;

      const code = codeLines.join('\n');
      let hint = this.findCodePathHint(lines, index);
      if (!hint && /^diff$/i.test(language)) {
        const diffMatch = code.match(/^\+\+\+\s+(?:b\/)?(.+)$/m) || code.match(/^---\s+(?:a\/)?(.+)$/m);
        if (diffMatch) hint = diffMatch[1].trim();
      }

      if (hint) {
        changes.push({
          filePath: hint,
          language,
          code,
          lineCount: Math.max(1, codeLines.length)
        });
      }
      index = end + 1;
    }

    return changes;
  }

  findCodePathHint(lines, fenceIndex) {
    let inspected = 0;
    for (let i = fenceIndex - 1; i >= 0 && inspected < 4; i -= 1) {
      const raw = lines[i].trim();
      if (!raw) continue;
      if (/^```/.test(raw)) break;
      inspected += 1;

      const explicit = raw.match(/(?:file|path|filename|update|create|edit|modified|add(?:ed)?)\s*[:-]\s*[`"']?([^\s`"']+)/i);
      if (explicit && this.looksLikePath(explicit[1])) {
        return this.cleanPath(explicit[1]);
      }

      if (raw.length > 160) continue;
      const cleaned = raw.replace(/^#{1,6}\s*/, '').replace(/[*_`]/g, '').trim();
      const tokens = cleaned.match(/(?:[A-Za-z]:)?(?:[\w.-]+\/)+[\w.-]+|[\w.-]+\.(?:jsx?|tsx?|mjs|cjs|css|scss|html|json|md|ya?ml|py|rb|go|rs|java|c|cc|cpp|h|hpp|cs|php|swift|kt|sh|sql|txt)/g) || [];
      const pathToken = tokens.find((token) => !token.includes('://') && !/^https?:/i.test(token));
      if (pathToken) {
        return this.cleanPath(pathToken);
      }
    }
    return '';
  }

  cleanPath(value) {
    return String(value || '').replace(/^[`"'([[]+/, '').replace(/[`"'),\]:;]+$/, '');
  }

  looksLikePath(value) {
    return /[./\\]/.test(value) || /\.[a-z0-9]{1,8}$/i.test(value);
  }

  getSafeUrl(value) {
    try {
      const parsed = new URL(String(value || ''), window.location.origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
    } catch {
      // Fall through to a non-navigating placeholder.
    }
    return '#';
  }

  getDomain(value) {
    try {
      const parsed = new URL(String(value || ''));
      return parsed.hostname.replace(/^www\./, '') || 'source';
    } catch {
      return 'source';
    }
  }

  // Create the collapsible thinking / activity window shown above an AI message
  createReasoningToggle(messageId, reasoningDetails, activity = null, responseText = '') {
    const model = this.buildActivityModel(reasoningDetails, activity, responseText);
    if (!model.hasActivity) return null;

    const reasoningContainer = document.createElement('div');
    reasoningContainer.className = 'message-reasoning-container';
    reasoningContainer.dataset.messageId = messageId;

    const summary = this.buildActivitySummary(model);
    const toggleButton = document.createElement('button');
    toggleButton.className = 'message-reasoning-toggle';
    toggleButton.type = 'button';
    toggleButton.setAttribute('aria-expanded', 'false');
    toggleButton.innerHTML = `
      <span class="reasoning-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" width="15" height="15">
          <path d="M12 3L13.7 8.3L19 10L13.7 11.7L12 17L10.3 11.7L5 10L10.3 8.3L12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"></path>
          <path d="M18.6 15.6L19.5 18.1L22 19L19.5 19.9L18.6 22.4L17.7 19.9L15.2 19L17.7 18.1L18.6 15.6Z" fill="currentColor"></path>
        </svg>
      </span>
      <span class="reasoning-toggle-text">Show reasoning</span>
      ${summary ? `<span class="activity-summary">${this.escapeHtml(summary)}</span>` : ''}
      <svg class="reasoning-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
    `;

    const reasoningPanel = document.createElement('div');
    reasoningPanel.className = 'message-reasoning-panel collapsed';
    reasoningPanel.innerHTML = this.renderActivityPanel(model);

    toggleButton.addEventListener('click', () => {
      const isExpanded = reasoningPanel.classList.contains('expanded');
      if (isExpanded) {
        reasoningPanel.classList.remove('expanded');
        reasoningPanel.classList.add('collapsed');
        toggleButton.setAttribute('aria-expanded', 'false');
        toggleButton.querySelector('.reasoning-toggle-text').textContent = 'Show reasoning';
        toggleButton.querySelector('.reasoning-chevron').style.transform = 'rotate(0deg)';
      } else {
        reasoningPanel.classList.remove('collapsed');
        reasoningPanel.classList.add('expanded');
        toggleButton.setAttribute('aria-expanded', 'true');
        toggleButton.querySelector('.reasoning-toggle-text').textContent = 'Hide reasoning';
        toggleButton.querySelector('.reasoning-chevron').style.transform = 'rotate(180deg)';
      }
      this.updateActiveOutlineItem();
    });

    reasoningContainer.appendChild(toggleButton);
    reasoningContainer.appendChild(reasoningPanel);

    return reasoningContainer;
  }

  // Process AI response for better formatting (ChatGPT-style)
  processAIResponse(text) {
    // Enhanced markdown-like processing with ChatGPT-style formatting
    let processed = text
      // Handle code blocks with proper language detection and syntax highlighting
      .replace(/```(\w+)?\s*\n([\s\S]*?)```/g, (match, language, code) => {
        // Auto-detect language if not specified
        let lang = language ? language.toLowerCase() : this.detectCodeLanguage(code);
        const cleanCode = code.trim();
        const codeId = 'code_' + Math.random().toString(36).substr(2, 9);

        // Map common language aliases
        const langMap = {
          'js': 'javascript',
          'ts': 'typescript',
          'py': 'python',
          'rb': 'ruby',
          'sh': 'bash',
          'yml': 'yaml',
          'md': 'markdown',
          'cpp': 'cpp',
          'c++': 'cpp',
          'cxx': 'cpp',
          'cc': 'cpp',
          'cs': 'csharp',
          'kt': 'kotlin',
          'rs': 'rust',
          'go': 'go',
          'golang': 'go',
          'php': 'php',
          'swift': 'swift',
          'dart': 'dart',
          'java': 'java',
          'json': 'json',
          'xml': 'xml',
          'yaml': 'yaml'
        };

        lang = langMap[lang] || lang || 'plaintext';

        return `<div class="code-block-container">
          <div class="code-block-header">
            <span class="code-language">${lang.toUpperCase()}</span>
            <button class="copy-code-btn" data-code-id="${codeId}" onclick="window.uiComponents.copyCodeBlock('${codeId}')" title="Copy Code">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="white"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="white"></path>
              </svg>
            </button>
          </div>
          <pre><code id="${codeId}" class="language-${lang}">${this.escapeHtml(cleanCode)}</code></pre>
        </div>`;
      })
      // Handle inline code with better styling
      .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
      // Handle tables (Markdown style)
      .replace(/\|(.+)\|\s*\n\|[-\s|:]+\|\s*\n((?:\|.+\|\s*\n?)*)/g, (match, header, rows) => {
        const headerCells = header.split('|').map(cell => cell.trim()).filter(cell => cell);
        const rowData = rows.trim().split('\n').map(row =>
          row.split('|').map(cell => cell.trim()).filter(cell => cell)
        );

        let tableHtml = '<table class="ai-table"><thead><tr>';
        headerCells.forEach(cell => {
          tableHtml += `<th>${cell}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';

        rowData.forEach(row => {
          tableHtml += '<tr>';
          row.forEach(cell => {
            tableHtml += `<td>${cell}</td>`;
          });
          tableHtml += '</tr>';
        });
        tableHtml += '</tbody></table>';

        return tableHtml;
      })
      // Handle headers with proper hierarchy
      .replace(/^### (.*$)/gm, '<h3 class="ai-header-3">$1</h3>')
      .replace(/^## (.*$)/gm, '<h2 class="ai-header-2">$1</h2>')
      .replace(/^# (.*$)/gm, '<h1 class="ai-header-1">$1</h1>')
      // Handle bold and italic text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="ai-bold">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="ai-italic">$1</em>')
      // Handle numbered lists with better detection
      .replace(/^\d+\.\s+(.*)$/gm, '<li class="ai-numbered-item">$1</li>')
      // Handle bullet points with multiple markers
      .replace(/^[-*+]\s+(.*)$/gm, '<li class="ai-bullet-item">$1</li>')
      // Handle step-by-step instructions
      .replace(/^(Steps?:|Step \d+:)/gm, '<div class="ai-step-header">$1</div>')
      // Handle line breaks and paragraphs
      .replace(/\n\n/g, '</p><p>')
      // Wrap in paragraph tags
      .replace(/^(.*)$/gm, '<p>$1</p>')
      // Clean up empty paragraphs and fix list formatting
      .replace(/<p><\/p>/g, '')
      .replace(/<p>(<li.*?<\/li>)<\/p>/g, '$1')
      .replace(/(<li.*?<\/li>)(?=<li)/g, '$1')
      .replace(/(<li.*?<\/li>)/g, '<ul>$1</ul>')
      .replace(/<\/ul><ul>/g, '');

    return processed;
  }

  // Helper method to detect code language
  detectCodeLanguage(code) {
    const trimmedCode = code.trim().toLowerCase();

    // Rust patterns (check early due to specific syntax)
    if (trimmedCode.includes('fn ') || trimmedCode.includes('let mut ') ||
      trimmedCode.includes('use std::') || trimmedCode.includes('impl ') ||
      trimmedCode.includes('match ') || trimmedCode.includes('cargo ')) {
      return 'rust';
    }

    // Swift patterns
    if (trimmedCode.includes('func ') || trimmedCode.includes('var ') ||
      trimmedCode.includes('let ') && (trimmedCode.includes('import foundation') ||
        trimmedCode.includes('import uikit') || trimmedCode.includes('override func'))) {
      return 'swift';
    }

    // Kotlin patterns
    if (trimmedCode.includes('fun ') || trimmedCode.includes('val ') ||
      trimmedCode.includes('var ') && (trimmedCode.includes('import kotlin') ||
        trimmedCode.includes('class ') && trimmedCode.includes(': '))) {
      return 'kotlin';
    }

    // Java patterns
    if (trimmedCode.includes('public class ') || trimmedCode.includes('private ') ||
      trimmedCode.includes('public static void main') || trimmedCode.includes('import java') ||
      trimmedCode.includes('system.out.println') || trimmedCode.includes('extends ')) {
      return 'java';
    }

    // C++ patterns (check before C due to shared keywords)
    if (trimmedCode.includes('#include <iostream>') || trimmedCode.includes('std::') ||
      trimmedCode.includes('namespace ') || trimmedCode.includes('class ') ||
      trimmedCode.includes('cout <<') || trimmedCode.includes('cin >>') ||
      trimmedCode.includes('vector<') || trimmedCode.includes('using namespace std')) {
      return 'cpp';
    }

    // C patterns
    if (trimmedCode.includes('#include <stdio.h>') || trimmedCode.includes('printf(') ||
      trimmedCode.includes('scanf(') || trimmedCode.includes('malloc(') ||
      trimmedCode.includes('int main()') || trimmedCode.includes('void main()')) {
      return 'c';
    }

    // C# patterns
    if (trimmedCode.includes('using system') || trimmedCode.includes('console.writeline') ||
      trimmedCode.includes('public static void main') || trimmedCode.includes('namespace ') ||
      trimmedCode.includes('class ') && trimmedCode.includes('public ')) {
      return 'csharp';
    }

    // Go patterns
    if (trimmedCode.includes('package main') || trimmedCode.includes('import "fmt"') ||
      trimmedCode.includes('func main()') || trimmedCode.includes('fmt.println') ||
      trimmedCode.includes('go ') || trimmedCode.includes('defer ')) {
      return 'go';
    }

    // PHP patterns
    if (trimmedCode.includes('<?php') || trimmedCode.includes('echo ') ||
      trimmedCode.includes('$_get') || trimmedCode.includes('$_post') ||
      trimmedCode.includes('function ') && trimmedCode.includes('$')) {
      return 'php';
    }

    // Ruby patterns
    if (trimmedCode.includes('def ') || trimmedCode.includes('puts ') ||
      trimmedCode.includes('require ') || trimmedCode.includes('class ') ||
      trimmedCode.includes('end') && trimmedCode.includes('do')) {
      return 'ruby';
    }

    // Dart patterns
    if (trimmedCode.includes('void main()') || trimmedCode.includes('import "dart:') ||
      trimmedCode.includes('class ') && trimmedCode.includes('extends widget') ||
      trimmedCode.includes('flutter')) {
      return 'dart';
    }

    // JavaScript/TypeScript patterns
    if (trimmedCode.includes('function') || trimmedCode.includes('const ') ||
      trimmedCode.includes('let ') || trimmedCode.includes('var ') ||
      trimmedCode.includes('=>') || trimmedCode.includes('console.log')) {
      return 'javascript';
    }

    // Python patterns
    if (trimmedCode.includes('def ') || trimmedCode.includes('import ') ||
      trimmedCode.includes('print(') || trimmedCode.includes('if __name__')) {
      return 'python';
    }

    // HTML patterns
    if (trimmedCode.includes('<html') || trimmedCode.includes('<!doctype') ||
      trimmedCode.includes('<div') || trimmedCode.includes('<script')) {
      return 'html';
    }

    // CSS patterns
    if (trimmedCode.includes('{') && trimmedCode.includes('}') &&
      (trimmedCode.includes(':') || trimmedCode.includes('px') ||
        trimmedCode.includes('color') || trimmedCode.includes('margin'))) {
      return 'css';
    }

    // SQL patterns
    if (trimmedCode.includes('select ') || trimmedCode.includes('from ') ||
      trimmedCode.includes('where ') || trimmedCode.includes('insert ')) {
      return 'sql';
    }

    // JSON patterns
    if ((trimmedCode.startsWith('{') && trimmedCode.endsWith('}')) ||
      (trimmedCode.startsWith('[') && trimmedCode.endsWith(']'))) {
      try {
        JSON.parse(code.trim());
        return 'json';
      } catch {
        // Not valid JSON, continue checking other patterns
      }
    }

    // XML patterns
    if (trimmedCode.includes('<?xml') ||
      (trimmedCode.includes('<') && trimmedCode.includes('</') &&
        !trimmedCode.includes('<html') && !trimmedCode.includes('<div'))) {
      return 'xml';
    }

    // YAML patterns
    if (trimmedCode.includes('---') ||
      (trimmedCode.includes(':') && !trimmedCode.includes('{') &&
        !trimmedCode.includes(';'))) {
      return 'yaml';
    }

    // Bash/Shell patterns
    if (trimmedCode.includes('#!/bin/bash') || trimmedCode.includes('echo ') ||
      trimmedCode.includes('cd ') || trimmedCode.includes('ls ')) {
      return 'bash';
    }

    return 'plaintext';
  }

  // Helper method to escape HTML
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Mirror AI responses to the notes AI panel when it is visible
  mirrorToNotesAI() {
    if (this.currentView === 'notes') {
      this.loadExistingAIResponses(this.selectedAISession);
    }
  }

  setupReasoningPanel() {
    this.reasoningPanel = document.querySelector('.reasoning-panel');
    this.reasoningStepsList = this.reasoningPanel?.querySelector('.reasoning-steps') || null;
    this.reasoningToggleButton = document.querySelector('.reasoning-toggle-button');
    const closeButton = document.querySelector('.reasoning-close-button');

    if (this.reasoningToggleButton) {
      this.reasoningToggleButton.addEventListener('click', () => this.toggleReasoningPanel());
    }

    if (closeButton) {
      closeButton.addEventListener('click', () => this.toggleReasoningPanel(true));
    }

    if (this.reasoningPanel) {
      this.reasoningPanel.classList.add('collapsed');
    }
  }

  toggleReasoningPanel(forceCollapse = null) {
    if (!this.reasoningPanel) return;
    const currentlyCollapsed = this.reasoningPanel.classList.contains('collapsed');
    let shouldCollapse;

    if (forceCollapse === null) {
      shouldCollapse = !currentlyCollapsed;
    } else {
      shouldCollapse = forceCollapse;
    }

    if (shouldCollapse) {
      this.reasoningPanel.classList.add('collapsed');
    } else {
      this.reasoningPanel.classList.remove('collapsed');
    }

    if (this.reasoningToggleButton) {
      this.reasoningToggleButton.dataset.state = shouldCollapse ? 'collapsed' : 'expanded';
      const label = this.reasoningToggleButton.querySelector('.toggle-label');
      if (label) {
        label.textContent = shouldCollapse ? 'Show reasoning' : 'Hide reasoning';
      }
    }
  }

  startReasoningPreview() {
    if (!this.reasoningPanel) return;
    this.stopReasoningPreview({ finalize: false });
    this.reasoningSteps = [{
      label: this.reasoningPreviewStages[0],
      state: 'active'
    }];
    this.reasoningStageIndex = 1;
    this.renderReasoningSteps();

    this.reasoningTimer = setInterval(() => {
      if (this.reasoningStageIndex >= this.reasoningPreviewStages.length) {
        this.finalizeReasoningPreview();
        return;
      }

      this.reasoningSteps = this.reasoningSteps.map((step, idx) => {
        if (idx === this.reasoningSteps.length - 1) {
          return { ...step, state: 'complete' };
        }
        return step;
      });

      this.reasoningSteps.push({
        label: this.reasoningPreviewStages[this.reasoningStageIndex],
        state: 'active'
      });
      this.reasoningStageIndex += 1;
      this.renderReasoningSteps();
    }, 1500);
  }

  stopReasoningPreview({ finalize = true } = {}) {
    if (this.reasoningTimer) {
      clearInterval(this.reasoningTimer);
      this.reasoningTimer = null;
    }
    if (finalize) {
      this.finalizeReasoningPreview();
    }
  }

  finalizeReasoningPreview(message = null) {
    if (!this.reasoningSteps.length && message) {
      this.reasoningSteps = [{ label: message, state: 'complete' }];
    } else if (this.reasoningSteps.length) {
      this.reasoningSteps = this.reasoningSteps.map((step, idx, arr) => {
        if (idx === arr.length - 1) {
          return { ...step, state: 'complete' };
        }
        return step;
      });
    }
    this.renderReasoningSteps();
  }

  renderReasoningSteps(steps = this.reasoningSteps) {
    if (!this.reasoningStepsList) return;

    if (!steps || !steps.length) {
      this.reasoningStepsList.innerHTML = `
        <li class="reasoning-step reasoning-placeholder">
          Reasoning steps will appear here whenever the model shares its thinking process.
        </li>`;
      return;
    }

    this.reasoningStepsList.innerHTML = steps.map((step) => `
      <li class="reasoning-step ${step.state || 'pending'}">
        ${this.escapeHtml(step.label)}
      </li>
    `).join('');
  }

  displayReasoningDetails(details) {
    const normalized = this.normalizeReasoningDetails(details);
    if (normalized.length) {
      this.reasoningSteps = normalized.map((label) => ({
        label,
        state: 'complete'
      }));
      this.renderReasoningSteps();
    } else {
      this.finalizeReasoningPreview('Model completed without exposing additional reasoning steps.');
    }
  }

  normalizeReasoningDetails(details) {
    if (!details) return [];
    if (typeof details === 'string') {
      return details.split(/\n+/).map(line => line.trim()).filter(Boolean);
    }
    if (Array.isArray(details)) {
      return details
        .map(item => {
          if (typeof item === 'string') return item;
          if (typeof item === 'object' && item !== null) {
            if (item.step || item.thought) {
              return `${item.step || 'Step'}: ${item.thought || item.content || ''}`.trim();
            }
            return JSON.stringify(item);
          }
          return String(item);
        })
        .filter(Boolean);
    }
    if (typeof details === 'object') {
      return Object.entries(details).map(([key, value]) => {
        if (typeof value === 'string') {
          return `${key}: ${value}`;
        }
        return `${key}: ${JSON.stringify(value)}`;
      });
    }
    return [String(details)];
  }

  // Show a 'Thinking...' animation in the chat window
  showThinkingAnimation() {
    const messagesContainer = document.querySelector('.user-messages');
    if (!messagesContainer) return;
    // Remove any existing thinking animation
    const oldThinking = messagesContainer.querySelector('.thinking-message');
    if (oldThinking) oldThinking.remove();
    const thinkingDiv = document.createElement('div');
    thinkingDiv.className = 'message ai-message thinking-message';
    thinkingDiv.innerHTML = `<span class="thinking-dots">Thinking<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span></span>`;
    messagesContainer.appendChild(thinkingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    this.startReasoningPreview();
  }

  // Remove the 'Thinking...' animation
  removeThinkingAnimation() {
    const messagesContainer = document.querySelector('.user-messages');
    if (!messagesContainer) return;
    const thinkingDiv = messagesContainer.querySelector('.thinking-message');
    if (thinkingDiv) thinkingDiv.remove();
    this.stopReasoningPreview();
  }

  // Notes rendering
  renderNotes() {
    const notesList = document.querySelector('.notes-list');
    if (!notesList) {
      console.error('Notes list element not found');
      return;
    }

    const notes = window.storageService.loadNotes();
    console.log('Rendering notes, count:', notes.length);

    notesList.innerHTML = '';
    notes.forEach((note, index) => {
      console.log('Rendering note:', index, note);
      const noteElement = document.createElement('div');
      noteElement.className = 'note-item group relative cursor-pointer rounded-xl border border-white/[0.06] bg-white/[0.025] p-4 transition hover:border-white/[0.12] hover:bg-white/[0.045]';

      // Split note text into words and limit to 10 words
      const rawText = note.text || '';
      const words = rawText.trim() ? rawText.trim().split(/\s+/) : [];
      const previewText = words.length > 10
        ? words.slice(0, 10).join(' ') + '...'
        : rawText;

      // Create indicators based on note content
      const hasText = rawText.trim().length > 0;
      const hasImage = Boolean(note.imageUrl);

      noteElement.innerHTML = `
        <div class="note-content mb-2 line-clamp-2 pr-7 text-sm leading-6 text-slate-300" title="Click to view full note">${this.escapeHtml(previewText)}</div>
        ${note.imageUrl ? `<img class="note-image mb-2 max-h-40 rounded-lg object-contain" src="${note.imageUrl}" alt="Note image">` : ''}
        <div class="note-indicators flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          ${hasText ? '<div class="note-indicator">📝 Text</div>' : ''}
          ${hasImage ? '<div class="note-indicator">🖼️ Image</div>' : ''}
        </div>
        <div class="note-timestamp mt-2 text-[11px] text-slate-600">${new Date(note.timestamp).toLocaleString()}</div>
        <div class="note-actions absolute right-3 top-3 flex gap-1 opacity-0 transition group-hover:opacity-100">
          <button type="button" class="rounded-md p-1 text-slate-500 transition hover:bg-white/[0.08] hover:text-slate-200" onclick="event.stopPropagation(); window.uiComponents.deleteNote(${index})" title="Delete note">🗑️</button>
        </div>
      `;

      // Add click handler to view full note
      noteElement.addEventListener('click', () => {
        this.viewNote(note);
      });

      notesList.appendChild(noteElement);
    });
  }

  // Note operations
  deleteNote(index) {
    if (window.storageService.deleteNote(index)) {
      this.renderNotes();
    }
  }

  viewNote(note) {
    const viewModal = document.getElementById('viewNoteModal');
    const viewContent = viewModal.querySelector('.view-note-content');
    const viewImage = viewModal.querySelector('.view-note-image');
    const viewTimestamp = viewModal.querySelector('.note-timestamp');

    viewContent.textContent = note.text || '';
    viewTimestamp.textContent = new Date(note.timestamp).toLocaleString();

    if (note.imageUrl) {
      viewImage.src = note.imageUrl;
      viewImage.style.display = 'block';
    } else {
      viewImage.style.display = 'none';
    }

    viewModal.style.display = 'flex';
  }

  addNote() {
    const modal = document.getElementById('addNoteModal');
    const form = modal.querySelector('.note-form');
    const textarea = form.querySelector('.note-textarea');
    const imageInput = form.querySelector('.note-image-input');
    const imagePreview = form.querySelector('.note-image-preview');
    const attachButton = form.querySelector('.note-attach-button');
    let stagedImageUrl = null;

    // Reset form
    textarea.value = '';
    imagePreview.src = '';
    imagePreview.style.display = 'none';
    stagedImageUrl = null;
    imageInput.value = '';

    // Show modal
    modal.style.display = 'flex';

    // Remove existing event listeners to prevent duplicates
    attachButton.removeEventListener('click', attachButton._clickHandler);
    imageInput.removeEventListener('change', imageInput._changeHandler);
    form.removeEventListener('submit', form._submitHandler);

    // Handle image upload
    attachButton._clickHandler = () => {
      imageInput.click();
    };
    attachButton.addEventListener('click', attachButton._clickHandler);

    imageInput._changeHandler = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          stagedImageUrl = e.target.result;
          imagePreview.src = stagedImageUrl;
          imagePreview.style.display = 'block';
          console.log('Image loaded successfully:', file.name);
        };
        reader.onerror = (error) => {
          console.error('Error reading file:', error);
          alert('Error reading image file. Please try again.');
        };
        reader.readAsDataURL(file);
      }
    };
    imageInput.addEventListener('change', imageInput._changeHandler);

    // Handle form submission
    form._submitHandler = (e) => {
      e.preventDefault();
      const text = textarea.value.trim();

      console.log('Form submission - Text:', text ? 'Yes' : 'No', 'Image:', stagedImageUrl ? 'Yes' : 'No');

      // Allow saving if there's either text or an image
      if (text || stagedImageUrl) {
        const newNote = {
          text: text || '',
          imageUrl: stagedImageUrl || null,
          timestamp: Date.now()
        };

        console.log('Saving note:', newNote);

        if (window.storageService.addNote(newNote)) {
          this.renderNotes();
          modal.style.display = 'none';

          // Reset the form
          textarea.value = '';
          imagePreview.src = '';
          imagePreview.style.display = 'none';
          stagedImageUrl = null;
          imageInput.value = '';

          console.log('Note saved successfully');
        } else {
          console.error('Failed to save note');
          alert('Failed to save note. Please try again.');
        }
      } else {
        console.log('No content to save');
        alert('Please add some text or an image to save the note.');
      }
    };
    form.addEventListener('submit', form._submitHandler);
  }

  // File handling
  handleImageUpload(file) {
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Image = e.target.result;
        this.stagedImageUrl = base64Image;
        this.stagedImageFile = file;

        // Show the new preview button
        const imagePreviewBtn = document.querySelector('.image-preview-btn');
        const thumbnail = imagePreviewBtn.querySelector('.preview-thumbnail');

        if (imagePreviewBtn && thumbnail) {
          thumbnail.src = base64Image;
          imagePreviewBtn.style.display = 'flex';
        }
      };
      reader.readAsDataURL(file);
    }
  }

  async extractPdfContent(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async function (event) {
        try {
          const typedarray = new Uint8Array(event.target.result);
          const pdfLib = window.pdfjsLib;
          if (!pdfLib) {
            throw new Error('PDF.js library is not available');
          }
          const pdf = await pdfLib.getDocument(typedarray).promise;
          let fullText = '';

          // Extract text from each page
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n';
          }

          resolve(fullText);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  async handlePdfUpload(file) {
    if (file) {
      try {
        const pdfContent = await this.extractPdfContent(file);
        this.stagedPdfFile = {
          name: file.name,
          content: pdfContent
        };

        // Show the new PDF preview button
        const pdfPreviewBtn = document.querySelector('.pdf-preview-btn');
        const pdfName = pdfPreviewBtn.querySelector('.pdf-name');

        if (pdfPreviewBtn && pdfName) {
          pdfName.textContent = file.name;
          pdfPreviewBtn.style.display = 'flex';
        }
      } catch (error) {
        console.error('Error reading PDF:', error);
        alert('Error reading PDF file. Please try another file.');
      }
    }
  }

  // Clear staged content
  clearStagedContent() {
    this.stagedImageUrl = null;
    this.stagedPdfFile = null;
    this.stagedImageFile = null;

    // Hide the new preview buttons
    const imagePreviewBtn = document.querySelector('.image-preview-btn');
    const pdfPreviewBtn = document.querySelector('.pdf-preview-btn');

    if (imagePreviewBtn) {
      imagePreviewBtn.style.display = 'none';
    }
    if (pdfPreviewBtn) {
      pdfPreviewBtn.style.display = 'none';
    }

    // Clear old preview elements (for backward compatibility)
    const imagePreview = document.querySelector('.image-preview');
    const pdfPreview = document.querySelector('.pdf-preview');
    if (imagePreview) {
      imagePreview.src = '';
      imagePreview.style.display = 'none';
    }
    if (pdfPreview) {
      pdfPreview.textContent = '';
      pdfPreview.style.display = 'none';
    }
  }

  // Show file preview modal
  showFilePreview(type) {
    const modal = document.getElementById('filePreviewModal');
    const title = document.getElementById('preview-title');
    const previewImage = modal.querySelector('.preview-image');
    const previewPdf = modal.querySelector('.preview-pdf');

    if (type === 'image' && this.stagedImageUrl) {
      title.textContent = 'Image Preview';
      previewImage.src = this.stagedImageUrl;
      previewImage.style.display = 'block';
      previewPdf.style.display = 'none';
    } else if (type === 'pdf' && this.stagedPdfFile) {
      title.textContent = 'PDF Preview';
      const pdfFilename = modal.querySelector('.pdf-filename');
      const pdfContentPreview = modal.querySelector('.pdf-content-preview');

      pdfFilename.textContent = this.stagedPdfFile.name;

      // Show first 1000 characters of PDF content
      const previewText = this.stagedPdfFile.content.substring(0, 1000);
      const remainingChars = this.stagedPdfFile.content.length - 1000;
      pdfContentPreview.textContent = previewText + (remainingChars > 0 ? `\n\n... and ${remainingChars} more characters` : '');

      previewImage.style.display = 'none';
      previewPdf.style.display = 'block';
    }

    modal.style.display = 'flex';
  }

  // Remove file
  removeFile(type) {
    if (type === 'image') {
      this.stagedImageUrl = null;
      this.stagedImageFile = null;
      const imagePreviewBtn = document.querySelector('.image-preview-btn');
      if (imagePreviewBtn) {
        imagePreviewBtn.style.display = 'none';
      }
    } else if (type === 'pdf') {
      this.stagedPdfFile = null;
      const pdfPreviewBtn = document.querySelector('.pdf-preview-btn');
      if (pdfPreviewBtn) {
        pdfPreviewBtn.style.display = 'none';
      }
    }
  }

  // Copy code functionality
  copyCodeBlock(codeId) {
    const codeElement = document.getElementById(codeId);
    if (!codeElement) return;

    const code = codeElement.textContent;
    this.copyText(code).then(() => {
      const btn = document.querySelector(`.copy-code-btn[data-code-id="${codeId}"]`);
      if (!btn) return;
      const originalHtml = btn.innerHTML;
      btn.innerHTML = '<span class="text-[11px]">Copied</span>';
      setTimeout(() => {
        btn.innerHTML = originalHtml;
      }, 1600);
    });
  }

  // Setup event listeners
  setupEventListeners() {
    const canvas = document.getElementById('drawing-canvas');
    const addNoteButton = document.querySelector('.add-note-button');

    // Menu button events (old style - for backward compatibility)
    document.querySelectorAll('.menu-button').forEach(button => {
      button.addEventListener('click', (e) => {
        // Allow Home button to redirect normally
        if (button.getAttribute('href') && button.getAttribute('href') !== '#') {
          return; // Let the link work normally
        }

        e.preventDefault();
        const view = button.dataset.view;
        this.showView(view);
      });
    });

    // View switcher button events (current UI)
    document.querySelectorAll('.view-switch-button').forEach(button => {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        const view = button.dataset.view;
        if (view) {
          this.showView(view);
        }
      });
    });

    // Canvas events
    if (canvas) {
      canvas.addEventListener('mousedown', (e) => this.startDrawing(e));
      canvas.addEventListener('mousemove', (e) => this.draw(e));
      canvas.addEventListener('mouseup', () => this.stopDrawing());
      canvas.addEventListener('mouseout', () => this.stopDrawing());
    }

    // Add note button
    if (addNoteButton) {
      addNoteButton.addEventListener('click', () => this.addNote());
    }

    // Modal close handlers
    document.querySelectorAll('.close-modal, .cancel-note').forEach(button => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.modal').forEach(modal => {
          modal.style.display = 'none';
        });
      });
    });

    // Close modals when clicking outside
    document.querySelectorAll('.modal').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.style.display = 'none';
        }
      });
    });

    // File preview button events
    const imagePreviewBtn = document.querySelector('.image-preview-btn');
    const pdfPreviewBtn = document.querySelector('.pdf-preview-btn');

    if (imagePreviewBtn) {
      imagePreviewBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Check if it's the remove button
        if (e.target.classList.contains('remove-file-btn')) {
          this.removeFile('image');
        } else {
          this.showFilePreview('image');
        }
      });
    }

    if (pdfPreviewBtn) {
      pdfPreviewBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Check if it's the remove button
        if (e.target.classList.contains('remove-file-btn')) {
          this.removeFile('pdf');
        } else {
          this.showFilePreview('pdf');
        }
      });
    }
  }
}

export const uiComponents = new UIComponents();

if (typeof window !== 'undefined') {
  window.uiComponents = uiComponents;
}

// Debug function to test note saving
export const testNoteSaving = function () {
  console.log('Testing note saving functionality...');

  // Test 1: Save a text-only note
  const textNote = {
    text: 'Test text note',
    imageUrl: null,
    timestamp: Date.now()
  };

  console.log('Saving text note:', textNote);
  const textResult = window.storageService.addNote(textNote);
  console.log('Text note save result:', textResult);

  // Test 2: Save an image-only note
  const imageNote = {
    text: '',
    imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    timestamp: Date.now()
  };

  console.log('Saving image note:', imageNote);
  const imageResult = window.storageService.addNote(imageNote);
  console.log('Image note save result:', imageResult);

  // Test 3: Save a note with both text and image
  const combinedNote = {
    text: 'Test note with image',
    imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    timestamp: Date.now()
  };

  console.log('Saving combined note:', combinedNote);
  const combinedResult = window.storageService.addNote(combinedNote);
  console.log('Combined note save result:', combinedResult);

  // Render notes to see if they appear
  window.uiComponents.renderNotes();

  console.log('Test completed. Check the notes list to see if the test notes appear.');
};