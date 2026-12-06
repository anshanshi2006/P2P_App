'use strict';

/*
 * PeerConnect — room-based P2P chat
 * Signalling/discovery: Trystero (public Nostr relays)
 * Chat/history data: WebRTC DataChannels managed by Trystero
 * Local message history: localStorage
 */

const STORAGE_KEY = 'peerconnect.messages.v1';
const SENDER_KEY = 'peerconnect.senderId';
const NAME_KEY = 'peerconnect.displayName';

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 300;

const APP_ID = 'upes-peerconnect-study-room-v1';
const TRYSTERO_URL = 'https://esm.run/trystero@0.27.0';

const el = (id) => document.getElementById(id);

const displayNameInput = el('displayName');
const statusMessage = el('statusMessage');
const messagesElement = el('messages');
const messageInput = el('messageInput');
const messageForm = el('messageForm');
const sendButton = el('sendBtn');
const connectionLabel = el('connectionLabel');
const peerLabel = el('peerLabel');
const peerAvatar = el('peerAvatar');
const messageCount = el('messageCount');

let joinRoomFunction = null;
let activeRoom = null;
let chatAction = null;
let syncAction = null;

let remoteUsers = new Set();
let knownMessages = new Map();

let logicalClock = 0;
let connectedPeerName = 'Study partner';
let isJoining = false;

function getLocalSenderId() {
  try {
    let id = localStorage.getItem(SENDER_KEY);

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SENDER_KEY, id);
    }

    return id;
  } catch {
    return crypto.randomUUID();
  }
}

const localSenderId = getLocalSenderId();

function safeName() {
  const name = displayNameInput?.value?.trim().slice(0, 24);
  return name || 'Guest';
}

function setStatus(message, type = '') {
  if (!statusMessage) return;

  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`.trim();
}

function setConnectionState(connected) {
  if (connectionLabel) {
    connectionLabel.textContent = connected
      ? 'Connected'
      : 'Not connected';

    connectionLabel.style.color = connected
      ? 'var(--green)'
      : 'var(--muted)';
  }

  if (messageInput) {
    messageInput.disabled = !connected;
  }

  if (sendButton) {
    sendButton.disabled = !connected;
  }

  if (peerLabel) {
    peerLabel.textContent = connected
      ? `Connected with ${connectedPeerName}`
      : 'Waiting for another device';
  }

  if (peerAvatar) {
    peerAvatar.textContent = connected
      ? connectedPeerName.slice(0, 1).toUpperCase()
      : '?';
  }
}

function isValidMessage(message) {
  return Boolean(
    message &&
    typeof message.id === 'string' &&
    message.id.length <= 100 &&
    typeof message.text === 'string' &&
    message.text.length > 0 &&
    message.text.length <= MAX_MESSAGE_LENGTH &&
    typeof message.sender === 'string' &&
    message.sender.length <= 24 &&
    typeof message.senderId === 'string' &&
    message.senderId.length <= 100 &&
    Number.isFinite(message.clock) &&
    Number.isFinite(message.createdAt)
  );
}

function loadHistory() {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || '[]'
    );

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(isValidMessage)
      .slice(-MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function saveHistory() {
  const sorted = [...knownMessages.values()].sort(
    (a, b) => a.clock - b.clock || a.id.localeCompare(b.id)
  );

  const limited = sorted.slice(-MAX_HISTORY_ITEMS);

  knownMessages = new Map(
    limited.map((item) => [item.id, item])
  );

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(limited)
    );
  } catch {
    setStatus(
      'Browser storage is full. Some local history could not be saved.',
      'error'
    );
  }

  renderMessages();
}

function renderMessages() {
  if (!messagesElement) return;

  const items = [...knownMessages.values()].sort(
    (a, b) => a.clock - b.clock || a.id.localeCompare(b.id)
  );

  if (messageCount) {
    messageCount.textContent =
      `${items.length} message${items.length === 1 ? '' : 's'}`;
  }

  messagesElement.replaceChildren();

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.textContent = '✦';

    const title = document.createElement('strong');
    title.textContent = 'Your conversation starts here';

    const note = document.createElement('span');
    note.textContent =
      'Create a room and invite another device to chat.';

    empty.append(icon, title, note);
    messagesElement.append(empty);

    return;
  }

  for (const item of items) {
    const bubble = document.createElement('article');

    bubble.className =
      `message${item.senderId === localSenderId ? ' mine' : ''}`;

    const meta = document.createElement('div');
    meta.className = 'message-meta';

    const sender = document.createElement('strong');
    sender.textContent = item.sender;

    const time = document.createElement('span');

    time.textContent = new Date(
      item.createdAt
    ).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    meta.append(sender, time);

    const body = document.createElement('div');
    body.className = 'message-text';
    body.textContent = item.text;

    bubble.append(meta, body);
    messagesElement.append(bubble);
  }

  messagesElement.scrollTop = messagesElement.scrollHeight;
}

function makeMessage(text) {
  logicalClock += 1;

  return {
    type: 'chat',
    id: crypto.randomUUID(),
    senderId: localSenderId,
    sender: safeName(),
    text,
    createdAt: Date.now(),
    clock: logicalClock
  };
}

function receiveMessage(message) {
  if (!isValidMessage(message)) return;

  if (knownMessages.has(message.id)) return;

  logicalClock = Math.max(
    logicalClock,
    message.clock
  ) + 1;

  knownMessages.set(message.id, message);

  saveHistory();
}

async function sendHistory() {
  if (!chatAction || remoteUsers.size === 0) return;

  const history = [...knownMessages.values()]
    .slice(-MAX_HISTORY_ITEMS);

  for (let index = 0; index < history.length; index += 5) {
    try {
      await chatAction.send({
        type: 'history',
        messages: history.slice(index, index + 5)
      });
    } catch (error) {
      console.warn('PeerConnect history sync:', error);
      break;
    }
  }
}

function addRoomStyles() {
  if (el('peerconnectRoomStyles')) return;

  const style = document.createElement('style');

  style.id = 'peerconnectRoomStyles';

  style.textContent = `
    .pc-room-panel {
      margin: 14px 0;
      padding: 16px;
      border: 1px solid var(--line,#26364c);
      border-radius: 14px;
      background: var(--panel,#121d2e);
      color: var(--text,#eef4ff);
    }

    .pc-room-panel h3 {
      margin: 0 0 7px;
      font-size: 1rem;
    }

    .pc-room-panel p {
      margin: 0 0 12px;
      color: var(--muted,#9aa9bd);
      font-size: .88rem;
      line-height: 1.45;
    }

    .pc-room-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }

    .pc-room-row input {
      flex: 1 1 170px;
      min-width: 0;
      padding: 11px 12px;
      border: 1px solid var(--line,#26364c);
      border-radius: 9px;
      background: var(--bg,#0b1220);
      color: var(--text,#eef4ff);
      font: inherit;
    }

    .pc-room-row button {
      padding: 10px 13px;
      border: 1px solid var(--line,#26364c);
      border-radius: 9px;
      background: var(--panel2,#172438);
      color: var(--text,#eef4ff);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }

    .pc-room-row button.primary {
      background: var(--accent,#167d91);
      border-color: transparent;
      color: white;
    }

    .pc-room-row button:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    .pc-room-current {
      display: none;
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 9px;
      background: rgba(22,125,145,.12);
      font-size: .9rem;
      overflow-wrap: anywhere;
    }

    .pc-room-current strong {
      letter-spacing: .08em;
    }

    .pc-room-hint {
      margin-top: 9px !important;
      font-size: .78rem !important;
    }

    .pc-room-legacy-hidden {
      display: none !important;
    }
  `;

  document.head.append(style);
}

function hideManualSignallingControls() {
  const oldIds = [
    'signalInput',
    'signalOutputWrap',
    'createOfferBtn',
    'acceptOfferBtn',
    'acceptAnswerBtn',
    'copySignalBtn',
    'resetBtn'
  ];

  for (const id of oldIds) {
    const node = el(id);

    if (!node) continue;

    if (id === 'signalInput') {
      const field = node.closest(
        '.form-group, .field-group, .input-group, label'
      ) || node.parentElement;

      field?.classList.add('pc-room-legacy-hidden');
    } else {
      node.classList.add('pc-room-legacy-hidden');
    }
  }

  const signalOutput = el('signalOutput');

  signalOutput?.classList.add('pc-room-legacy-hidden');
}

function createRoomPanel() {
  if (el('peerconnectRoomPanel')) return;

  addRoomStyles();
  hideManualSignallingControls();

  const panel = document.createElement('section');

  panel.id = 'peerconnectRoomPanel';
  panel.className = 'pc-room-panel';

  panel.innerHTML = `
    <h3>Join a study room</h3>

    <p>
      Create a room and share its code with your study partner.
      Both devices must enter the same code.
    </p>

    <div class="pc-room-row">
      <input
        id="pcRoomCode"
        type="text"
        maxlength="16"
        autocomplete="off"
        spellcheck="false"
        placeholder="Enter room code"
        aria-label="Room code"
      />

      <button
        id="pcCreateRoom"
        class="primary"
        type="button"
      >
        Create room
      </button>

      <button id="pcJoinRoom" type="button">
        Join room
      </button>
    </div>

    <div id="pcCurrentRoom" class="pc-room-current"></div>

    <div class="pc-room-row" style="margin-top:10px">
      <button id="pcCopyRoom" type="button" disabled>
        Copy room code
      </button>

      <button id="pcLeaveRoom" type="button" disabled>
        Leave room
      </button>
    </div>

    <p class="pc-room-hint">
      Tip: use two different devices or browsers.
      Keep this page open while studying together.
    </p>
  `;

  const signalInput = el('signalInput');

  const insertionPoint =
    signalInput?.parentElement ||
    el('createOfferBtn')?.parentElement;

  if (insertionPoint?.parentNode) {
    insertionPoint.parentNode.insertBefore(
      panel,
      insertionPoint
    );
  } else {
    const main = document.querySelector('main') || document.body;
    main.prepend(panel);
  }

  el('pcCreateRoom').addEventListener('click', () => {
    const code = randomRoomCode();

    el('pcRoomCode').value = code;

    joinRoomByCode(code);
  });

  el('pcJoinRoom').addEventListener('click', () => {
    joinRoomByCode(el('pcRoomCode').value);
  });

  el('pcCopyRoom').addEventListener(
    'click',
    copyRoomCode
  );

  el('pcLeaveRoom').addEventListener(
    'click',
    leaveRoom
  );

  el('pcRoomCode').addEventListener('input', (event) => {
    event.target.value = event.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
  });
}

function randomRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const bytes = new Uint8Array(7);

  crypto.getRandomValues(bytes);

  return Array.from(
    bytes,
    (byte) => alphabet[byte % alphabet.length]
  ).join('');
}

function updateRoomControls(roomCode = '') {
  const current = el('pcCurrentRoom');
  const copyButton = el('pcCopyRoom');
  const leaveButton = el('pcLeaveRoom');
  const createButton = el('pcCreateRoom');
  const joinButton = el('pcJoinRoom');

  if (current) {
    current.style.display = roomCode ? 'block' : 'none';
    current.textContent = '';

    if (roomCode) {
      const label = document.createElement('span');
      label.textContent = 'Room code: ';

      const strong = document.createElement('strong');
      strong.textContent = roomCode;

      current.append(label, strong);
    }
  }

  if (copyButton) {
    copyButton.disabled = !roomCode;
  }

  if (leaveButton) {
    leaveButton.disabled = !activeRoom;
  }

  if (createButton) {
    createButton.disabled =
      isJoining || Boolean(activeRoom);
  }

  if (joinButton) {
    joinButton.disabled =
      isJoining || Boolean(activeRoom);
  }
}

async function copyRoomCode() {
  const code = el('pcRoomCode')?.value.trim();

  if (!code) return;

  try {
    await navigator.clipboard.writeText(code);

    setStatus(
      'Room code copied. Send it to your study partner.',
      'success'
    );
  } catch {
    el('pcRoomCode').select();

    setStatus(
      'Select and copy the room code manually.'
    );
  }
}

async function loadTrystero() {
  if (joinRoomFunction) {
    return joinRoomFunction;
  }

  setStatus('Loading secure room connection…');

  const module = await import(TRYSTERO_URL);

  joinRoomFunction = module.joinRoom;

  if (typeof joinRoomFunction !== 'function') {
    throw new Error(
      'The room connection library could not be loaded.'
    );
  }

  return joinRoomFunction;
}

async function joinRoomByCode(rawCode) {
  const roomCode = String(rawCode || '')
    .trim()
    .toUpperCase();

  if (!/^[A-Z0-9-]{4,16}$/.test(roomCode)) {
    setStatus(
      'Enter a room code with 4–16 letters or numbers.',
      'error'
    );

    return;
  }

  if (activeRoom || isJoining) return;

  isJoining = true;

  updateRoomControls(roomCode);

  setStatus(
    'Connecting to the study room… this can take a few seconds.'
  );

  try {
    const joinRoom = await loadTrystero();

    const room = joinRoom(
      {
        appId: APP_ID,
        maxUsers: 2
      },
      roomCode.toLowerCase()
    );

    activeRoom = room;

    remoteUsers = new Set();

    chatAction = room.makeAction('chat');
    syncAction = room.makeAction('sync');

    chatAction.onMessage((packet) => {
      if (!packet || typeof packet !== 'object') return;

      if (packet.type === 'chat') {
        receiveMessage(packet);
      } else if (
        packet.type === 'history' &&
        Array.isArray(packet.messages)
      ) {
        for (
          const item of packet.messages.slice(
            0,
            MAX_HISTORY_ITEMS
          )
        ) {
          receiveMessage(item);
        }
      }
    });

    syncAction.onMessage(async (packet) => {
      if (packet?.type === 'history-request') {
        await sendHistory();
      }
    });

    room.onUserJoin(({ userId }) => {
      if (!activeRoom) return;

      remoteUsers.add(userId);

      connectedPeerName = 'Study partner';

      setConnectionState(true);

      setStatus(
        'Study partner connected. You can now chat.',
        'success'
      );

      sendHistory();
    }, { replay: true });

    room.onUserLeave(({ userId }) => {
      remoteUsers.delete(userId);

      if (remoteUsers.size === 0) {
        setConnectionState(false);

        setStatus(
          'Your study partner left the room. Your local history is saved.'
        );
      }
    });

    room.onError((error) => {
      console.error('PeerConnect room error:', error);

      const detail =
        error?.message ||
        error?.code ||
        'Unknown connection error';

      if (error?.code === 'peer-connect-failed') {
        setStatus(
          error.turnConfigured
            ? 'The peer connection failed even with TURN configured. Try another network.'
            : 'The devices found the room, but a direct connection failed. This network may require a TURN relay; no TURN credentials are configured yet.',
          'error'
        );
      } else {
        setStatus(
          `Room connection issue: ${detail}. Check that both devices use the same room code.`,
          'error'
        );
      }
    });

    updateRoomControls(roomCode);

    setStatus(
      'Room created/joined. Waiting for your study partner to enter the same code…',
      'success'
    );

    setTimeout(() => {
      if (activeRoom && syncAction) {
        syncAction.send({
          type: 'history-request'
        }).catch((error) => {
          console.warn(
            'PeerConnect history request:',
            error
          );
        });
      }
    }, 900);

  } catch (error) {
    console.error('PeerConnect join error:', error);

    activeRoom = null;
    chatAction = null;
    syncAction = null;

    remoteUsers.clear();

    setConnectionState(false);

    setStatus(
      `Could not join the room: ${error.message || error}. Check your internet connection and try again.`,
      'error'
    );

  } finally {
    isJoining = false;

    updateRoomControls(roomCode);
  }
}

async function leaveRoom() {
  const room = activeRoom;

  activeRoom = null;
  chatAction = null;
  syncAction = null;

  remoteUsers.clear();

  setConnectionState(false);

  updateRoomControls('');

  if (room) {
    try {
      await room.leave();
    } catch (error) {
      console.warn('PeerConnect leave:', error);
    }
  }

  setStatus(
    'You left the study room. Your saved messages are still on this device.'
  );
}

function sendChatMessage(message) {
  if (!chatAction || remoteUsers.size === 0) {
    return false;
  }

  try {
    chatAction.send(message).catch((error) => {
      console.error('PeerConnect send error:', error);

      setStatus(
        'Message could not be sent. Check whether your partner is still connected.',
        'error'
      );
    });

    return true;

  } catch (error) {
    console.error('PeerConnect send error:', error);

    return false;
  }
}

function handleMessageSubmit(event) {
  event.preventDefault();

  const text = messageInput?.value?.trim() || '';

  if (!text || text.length > MAX_MESSAGE_LENGTH) {
    return;
  }

  if (remoteUsers.size === 0) {
    setStatus(
      'Join the same room as your study partner before sending a message.',
      'error'
    );

    return;
  }

  const message = makeMessage(text);

  knownMessages.set(message.id, message);

  saveHistory();

  if (!sendChatMessage(message)) {
    setStatus(
      'Message saved locally, but it could not be sent.',
      'error'
    );
  }

  messageInput.value = '';
}

function clearHistory() {
  if (!window.confirm(
    'Clear the messages saved in this browser? This cannot delete copies stored by another peer.'
  )) {
    return;
  }

  knownMessages.clear();

  saveHistory();

  setStatus(
    'Your local message history has been cleared. Other peers may still have their copies.'
  );
}

function setupExistingPage() {
  createRoomPanel();

  if (displayNameInput) {
    try {
      displayNameInput.value =
        localStorage.getItem(NAME_KEY) || '';
    } catch {
      displayNameInput.value = '';
    }

    displayNameInput.addEventListener('change', () => {
      try {
        localStorage.setItem(
          NAME_KEY,
          safeName()
        );
      } catch {
        // Storage is optional.
      }
    });
  }

  knownMessages = new Map(
    loadHistory().map((item) => [item.id, item])
  );

  logicalClock = Math.max(
    0,
    ...[...knownMessages.values()].map(
      (item) => item.clock
    )
  );

  renderMessages();

  setConnectionState(false);

  if (messageForm) {
    messageForm.addEventListener(
      'submit',
      handleMessageSubmit
    );
  }

  const clearButton = el('clearHistoryBtn');

  if (clearButton) {
    clearButton.addEventListener(
      'click',
      clearHistory
    );
  }

  window.addEventListener('beforeunload', () => {
    if (activeRoom) {
      activeRoom.leave();
    }
  });

  loadTrystero()
    .then(() => {
      setStatus(
        'Ready. Create a room and share its code with your study partner.'
      );
    })
    .catch((error) => {
      console.error('Trystero load error:', error);

      setStatus(
        'Could not load the room connection library. Refresh the page or try another network.',
        'error'
      );
    });
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    setupExistingPage,
    { once: true }
  );
} else {
  setupExistingPage();
}
