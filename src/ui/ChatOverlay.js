import { playClick } from '../systems/soundEffects.js';
import { isTouchDevice } from './MobileControls.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Panel Chat Multiplayer Real-Time + Input Pesan (muncul bubble di atas karakter 3D)
 * MindPath Academy 3D
 */
export class ChatOverlay {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onSend?: (text: string) => void,
   *   onFocusChange?: (isTyping: boolean) => void
   * }} callbacks
   */
  constructor(root, { onSend, onFocusChange } = {}) {
    this.root = root;
    this.onSend = onSend;
    this.onFocusChange = onFocusChange;

    this.collapsed = false;
    this.isTyping = false;

    this.element = this.render();
    this.onlineBadgeEl = this.element.querySelector('.chat-online-badge');
    this.messagesEl = this.element.querySelector('.chat-messages-list');
    this.formEl = this.element.querySelector('.chat-input-form');
    this.inputEl = this.element.querySelector('.chat-input-field');
    this.headerEl = this.element.querySelector('.chat-header');
    this.toggleBtn = this.element.querySelector('[data-action="toggle-chat-collapse"]');

    this.root.appendChild(this.element);
    this.bindEvents();
  }

  render() {
    const el = document.createElement('aside');
    el.className = 'chat-overlay ui-hidden';
    el.setAttribute('aria-label', 'Chat Kampus Online');
    el.innerHTML = `
      <div class="chat-header">
        <div class="chat-header-left">
          <span class="chat-online-dot"></span>
          <span class="chat-title">Chat Kampus<span class="kbd-only"> [C]</span></span>
          <span class="chat-online-badge">1 Online</span>
        </div>
        <button type="button" class="chat-collapse-btn" data-action="toggle-chat-collapse" aria-label="Lipat atau buka chat">−</button>
      </div>

      <div class="chat-messages-list" aria-live="polite"></div>

      <form class="chat-input-form">
        <input
          type="text"
          class="chat-input-field"
          maxlength="160"
          placeholder="${isTouchDevice() ? 'Ketik pesan...' : 'Ketik pesan... [Enter]'}"
          autocomplete="off"
        />
        <button type="submit" class="chat-send-btn">Kirim</button>
      </form>
    `;
    return el;
  }

  bindEvents() {
    this.headerEl.addEventListener('click', (e) => {
      if (e.target === this.toggleBtn) return;
      playClick();
      this.toggleCollapsed();
    });

    this.toggleBtn.addEventListener('click', () => {
      playClick();
      this.toggleCollapsed();
    });

    this.inputEl.addEventListener('focus', () => {
      this.isTyping = true;
      this.onFocusChange?.(true);
    });

    this.inputEl.addEventListener('blur', () => {
      this.isTyping = false;
      this.onFocusChange?.(false);
    });

    this.inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.code === 'Escape') {
        e.preventDefault();
        this.inputEl.blur();
      }
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.inputEl.value.trim();
      if (!text) {
        this.inputEl.blur();
        return;
      }
      playClick();
      this.inputEl.value = '';
      this.onSend?.(text);
      this.inputEl.blur();
    });
  }

  toggleCollapsed() {
    this.setCollapsed(!this.collapsed);
  }

  setCollapsed(collapsed) {
    this.collapsed = Boolean(collapsed);
    this.element.classList.toggle('chat-overlay--collapsed', this.collapsed);
    this.toggleBtn.textContent = this.collapsed ? '+' : '−';
  }

  toggleOpenForTyping() {
    if (this.collapsed) {
      this.setCollapsed(false);
    }
    this.inputEl.focus();
  }

  setOnlineCount(count) {
    this.onlineBadgeEl.textContent = `${Math.max(1, count)} Online`;
  }

  renderMessages(messages = [], localUid = '') {
    if (!Array.isArray(messages)) return;
    this.messagesEl.innerHTML = '';

    if (messages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-empty-msg';
      empty.textContent = 'Belum ada pesan. Sapa teman kampusmu!';
      this.messagesEl.appendChild(empty);
      return;
    }

    for (const msg of messages) {
      const row = document.createElement('div');
      const isSelf = msg.uid && msg.uid === localUid;
      row.className = `chat-msg-row ${isSelf ? 'chat-msg-row--self' : ''}`;
      row.innerHTML = `
        <span class="chat-msg-author">${escapeHtml(msg.displayName || 'Siswa')}</span>
        <span class="chat-msg-school">(${escapeHtml(msg.schoolOrigin || 'Umum')})</span>:
        <span class="chat-msg-text">${escapeHtml(msg.text || '')}</span>
      `;
      this.messagesEl.appendChild(row);
    }

    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  show() {
    this.element.classList.remove('ui-hidden');
  }

  hide() {
    this.inputEl.blur();
    this.element.classList.add('ui-hidden');
  }
}
