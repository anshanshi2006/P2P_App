
'use strict';

// PeerConnect uses a WebRTC DataChannel. Signalling is exchanged manually
// by copying offer/answer text; no application server carries chat messages.
const STORAGE_KEY = 'peerconnect.messages.v1';
const MAX_MESSAGE_LENGTH = 2000;
const MAX_SIGNAL_LENGTH = 60000;
const MAX_HISTORY_ITEMS = 300;
const rtcConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const el = (id) => document.getElementById(id);
const displayNameInput = el('displayName');
const signalInput = el('signalInput');
const signalOutput = el('signalOutput');
const signalOutputWrap = el('signalOutputWrap');
const statusMessage = el('statusMessage');
const messagesElement = el('messages');
const messageInput = el('messageInput');
const sendButton = el('sendBtn');
const connectionLabel = el('connectionLabel');
const peerLabel = el('peerLabel');
const peerAvatar = el('peerAvatar');
const messageCount = el('messageCount');

let peerConnection = null;
let dataChannel = null;
let logicalClock = 0;
let knownMessages = new Map();
let connectedPeerName = 'Study partner';

function setStatus(message, type = '') {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`.trim();
}

function setConnectionState(connected) {
  connectionLabel.textContent = connected ? 'Connected' : 'Not connected';
  connectionLabel.style.color = connected ? 'var(--green)' : 'var(--muted)';
  messageInput.disabled = !connected;
  sendButton.disabled = !connected;
  peerLabel.textContent = connected ? `Connected with ${connectedPeerName}` : 'Waiting for another device';
  peerAvatar.textContent = connected ? connectedPeerName.slice(0, 1).toUpperCase() : '?';
}

function safeName() {
  const name = displayNameInput.value.trim().slice(0, 24);
  return name || 'Guest';
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidMessage).slice(-MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function isValidMessage(message) {
  return message && typeof message.id === 'string' && message.id.length <= 100 &&
    typeof message.text === 'string' && message.text.length > 0 && message.text.length <= MAX_MESSAGE_LENGTH &&
    typeof message.sender === 'string' && message.sender.length <= 24 &&
    Number.isFinite(message.clock) && Number.isFinite(message.createdAt);
}

function saveHistory() {
  const sorted = [...knownMessages.values()].sort((a, b) => a.clock - b.clock || a.id.localeCompare(b.id));
  const limited = sorted.slice(-MAX_HISTORY_ITEMS);
  knownMessages = new Map(limited.map((item) => [item.id, item]));
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(limited)); }
  catch { setStatus('Browser storage is full. Clear some local chat history.', 'error'); }
  renderMessages();
}

function renderMessages() {
  const items = [...knownMessages.values()].sort((a, b) => a.clock - b.clock || a.id.localeCompare(b.id));
  messageCount.textContent = `${items.length} message${items.length === 1 ? '' : 's'}`;
  messagesElement.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const icon = document.createElement('div'); icon.className = 'empty-icon'; icon.textContent = '✦';
    const title = document.createElement('strong'); title.textContent = 'Your conversation starts here';
    const note = document.createElement('span'); note.textContent = 'Connect another device to send your first message.';
    empty.append(icon, title, note); messagesElement.append(empty); return;
  }
  for (const item of items) {
    const bubble = document.createElement('article');
    bubble.className = `message${item.senderId === getLocalSenderId() ? ' mine' : ''}`;
    const meta = document.createElement('div'); meta.className = 'message-meta';
    const sender = document.createElement('strong'); sender.textContent = item.sender;
    const time = document.createElement('span'); time.textContent = new Date(item.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    meta.append(sender, time);
    const body = document.createElement('div'); body.className = 'message-text'; body.textContent = item.text;
    bubble.append(meta, body); messagesElement.append(bubble);
  }
  messagesElement.scrollTop = messagesElement.scrollHeight;
}

function getLocalSenderId() {
  let id = localStorage.getItem('peerconnect.senderId');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('peerconnect.senderId', id); }
  return id;
}

function makeMessage(text) {
  logicalClock += 1;
  return { type: 'chat', id: crypto.randomUUID(), senderId: getLocalSenderId(), sender: safeName(),
    text, createdAt: Date.now(), clock: logicalClock };
}

function receiveMessage(message) {
  if (!isValidMessage(message)) return;
  logicalClock = Math.max(logicalClock, message.clock) + 1;
  if (knownMessages.has(message.id)) return;
  knownMessages.set(message.id, message);
  saveHistory();
}

function sendPacket(packet) {
  if (!dataChannel || dataChannel.readyState !== 'open') return false;
  const serialized = JSON.stringify(packet);
  if (serialized.length > 12000) return false;
  dataChannel.send(serialized);
  return true;
}

function syncHistory() {
  sendPacket({ type: 'history-request' });
}

function handlePacket(raw) {
  if (typeof raw !== 'string' || raw.length > 150000) return;
  let packet;
  try { packet = JSON.parse(raw); } catch { return; }
  if (!packet || typeof packet !== 'object') return;
  if (packet.type === 'chat') { receiveMessage(packet); return; }
  if (packet.type === 'history-request') {
    const history = [...knownMessages.values()].slice(-MAX_HISTORY_ITEMS);
    for (let index = 0; index < history.length; index += 4) {
      sendPacket({ type: 'history', messages: history.slice(index, index + 4) });
    }
    return;
  }
  if (packet.type === 'history' && Array.isArray(packet.messages)) {
    for (const item of packet.messages.slice(0, MAX_HISTORY_ITEMS)) receiveMessage(item);
  }
}

function attachDataChannel(channel) {
  dataChannel = channel;
  channel.onopen = () => {
    setConnectionState(true);
    setStatus('Peer connection established. You can now chat.', 'success');
    syncHistory();
  };
  channel.onclose = () => {
    setConnectionState(false);
    setStatus('The peer disconnected. Your local history is still saved.');
  };
  channel.onerror = () => setStatus('A data-channel error occurred. Try reconnecting.', 'error');
  channel.onmessage = (event) => handlePacket(event.data);
}

function createPeerConnection() {
  if (peerConnection) peerConnection.close();

  const pc = new RTCPeerConnection(rtcConfig);
  peerConnection = pc;

  pc.oniceconnectionstatechange = () => {
    if (pc !== peerConnection) return;
    if (pc.iceConnectionState === 'checking') {
      setStatus('Checking network paths between devices…');
    } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
      setStatus('Network path found. Establishing the chat channel…', 'success');
    } else if (pc.iceConnectionState === 'failed') {
      setStatus('ICE connection failed. The devices could not find a usable network path. A TURN relay may be needed for these networks.', 'error');
    } else if (pc.iceConnectionState === 'disconnected') {
      setStatus('Connection temporarily interrupted. Waiting for the network…');
    }
  };

  pc.onconnectionstatechange = () => {
    if (pc !== peerConnection) return;
    if (pc.connectionState === 'failed') {
      setStatus('Peer connection failed. Check that the complete offer and answer codes were exchanged. If they were, these networks may require a TURN relay.', 'error');
    } else if (pc.connectionState === 'connected') {
      setStatus('Peer connection established. You can now chat.', 'success');
    }
  };

  pc.onicegatheringstatechange = () => {
    if (pc !== peerConnection) return;
    if (pc.iceGatheringState === 'gathering') {
      setStatus('Gathering network connection details… please wait.');
    }
  };

  pc.ondatachannel = (event) => attachDataChannel(event.channel);
  return pc;
}

function waitForIceGathering(pc, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    if (pc.iceGatheringState === 'complete') return resolve();

    let settled = false;
    let timeout;

    const cleanup = () => {
      clearTimeout(timeout);
      pc.removeEventListener('icegatheringstatechange', onStateChange);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };

    timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(
        'ICE gathering did not finish within 30 seconds. The connection code was not generated because it might be incomplete. Reset and try again; a TURN server may be required on restrictive networks.'
      ));
    }, timeoutMs);

    pc.addEventListener('icegatheringstatechange', onStateChange);
    onStateChange();
  });
}

function encodeDescription(description) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(description))));
}

function decodeDescription(code) {
  if (typeof code !== 'string' || code.length > MAX_SIGNAL_LENGTH) {
    throw new Error('Connection code is too large or invalid.');
  }
  const decoded = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (!decoded || !['offer', 'answer'].includes(decoded.type) ||
      typeof decoded.sdp !== 'string' || decoded.sdp.length > 50000) {
    throw new Error('This does not look like a valid PeerConnect code.');
  }
  return decoded;
}

async function createOffer() {
  try {
    const pc = createPeerConnection();
    attachDataChannel(pc.createDataChannel('peerconnect-chat', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    setStatus('Gathering network details for the offer… please wait.');
    await waitForIceGathering(pc);
    signalOutput.value = encodeDescription(pc.localDescription);
    signalOutputWrap.classList.remove('hidden');
    setStatus('Offer ready. Copy it and send it to your partner.', 'success');
  } catch (error) {
    setStatus(`Could not create offer: ${error.message}`, 'error');
  }
}

async function acceptOffer() {
  try {
    const offer = decodeDescription(signalInput.value);
    if (offer.type !== 'offer') throw new Error('Paste an offer code here, not an answer.');
    const pc = createPeerConnection();
    await pc.setRemoteDescription(offer);
    await pc.setLocalDescription(await pc.createAnswer());
    setStatus('Gathering network details for the answer… please wait.');
    await waitForIceGathering(pc);
    signalOutput.value = encodeDescription(pc.localDescription);
    signalOutputWrap.classList.remove('hidden');
    setStatus('Answer ready. Copy it and send it back to the person who created the offer.', 'success');
  } catch (error) {
    setStatus(`Could not accept offer: ${error.message}`, 'error');
  }
}

async function acceptAnswer() {
  try {
    const answer = decodeDescription(signalInput.value);
    if (answer.type !== 'answer') throw new Error('Paste an answer code here.');
    if (!peerConnection || peerConnection.signalingState !== 'have-local-offer') {
      throw new Error('Create an offer first, then apply the answer.');
    }
    await peerConnection.setRemoteDescription(answer);
    setStatus('Answer applied. Waiting for the peer connection to open…');
  } catch (error) {
    setStatus(`Could not apply answer: ${error.message}`, 'error');
  }
}

el('createOfferBtn').addEventListener('click', createOffer);
el('acceptOfferBtn').addEventListener('click', acceptOffer);
el('acceptAnswerBtn').addEventListener('click', acceptAnswer);

el('copySignalBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(signalOutput.value);
    setStatus('Connection code copied.', 'success');
  } catch {
    signalOutput.select();
    setStatus('Select and copy the connection code manually.');
  }
});

el('resetBtn').addEventListener('click', () => {
  if (peerConnection) peerConnection.close();
  peerConnection = null;
  dataChannel = null;
  signalInput.value = '';
  signalOutput.value = '';
  signalOutputWrap.classList.add('hidden');
  setConnectionState(false);
  setStatus('Connection reset. Your saved messages have not been deleted.');
});

el('clearHistoryBtn').addEventListener('click', () => {
  if (!window.confirm('Clear the messages saved in this browser? This cannot delete copies stored by another peer.')) return;
  knownMessages.clear();
  saveHistory();
  setStatus('Your local message history has been cleared. Other peers may still have their copies.');
});

el('messageForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text || text.length > MAX_MESSAGE_LENGTH) return;
  const message = makeMessage(text);
  knownMessages.set(message.id, message);
  saveHistory();
  if (!sendPacket(message)) {
    setStatus('Message saved locally, but it could not be sent because the peer is not connected.', 'error');
  }
  messageInput.value = '';
});

displayNameInput.value = localStorage.getItem('peerconnect.displayName') || '';
displayNameInput.addEventListener('change', () => {
  localStorage.setItem('peerconnect.displayName', safeName());
});

knownMessages = new Map(loadHistory().map((item) => [item.id, item]));
logicalClock = Math.max(0, ...[...knownMessages.values()].map((item) => item.clock));
renderMessages();
setConnectionState(false);
