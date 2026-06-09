/**
 * WebSocket.js — WebSocket client with reconnection logic.
 */

let ws = null;
let wsReconnectTimer = null;
let wsReconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAY_MS = 2000;

function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${AppState.clientId}`;

    console.log('Connecting WebSocket:', wsUrl);

    try {
        ws = new WebSocket(wsUrl);
    } catch (err) {
        console.error('WebSocket creation failed:', err);
        scheduleReconnect();
        return;
    }

    ws.onopen = () => {
        console.log('WebSocket connected');
        AppState.wsConnected = true;
        wsReconnectAttempts = 0;
        updateConnectionStatus(true);
    };

    ws.onmessage = (event) => {
        try {
            const msg = JSON.parse(event.data);
            handleWSMessage(msg);
        } catch (err) {
            console.error('Failed to parse WebSocket message:', err);
        }
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };

    ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason);
        AppState.wsConnected = false;
        ws = null;
        updateConnectionStatus(false);

        if (event.code !== 1000) {
            scheduleReconnect();
        }
    };
}

function scheduleReconnect() {
    if (wsReconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        console.error('Max reconnection attempts reached');
        return;
    }

    if (wsReconnectTimer) return;

    wsReconnectAttempts++;
    const delay = RECONNECT_DELAY_MS * Math.min(wsReconnectAttempts, 5);

    console.log(`Reconnecting in ${delay}ms (attempt ${wsReconnectAttempts})...`);
    wsReconnectTimer = setTimeout(() => {
        wsReconnectTimer = null;
        connectWebSocket();
    }, delay);
}

function sendWSMessage(type, payload = {}) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn('WebSocket not connected. Cannot send:', type);
        return false;
    }

    ws.send(JSON.stringify({ type, payload }));
    return true;
}

function handleWSMessage(msg) {
    const { type, payload } = msg;

    switch (type) {
        case 'status':
            handleStatusMessage(payload);
            break;
        case 'transcript':
            handleTranscriptMessage(payload);
            break;
        case 'audio':
            handleAudioMessage(payload);
            break;
        case 'feedback':
            handleFeedbackMessage(payload);
            break;
        case 'session_end':
            handleSessionEndMessage(payload);
            break;
        case 'error':
            console.error('Server error:', payload.message);
            updateStatus('idle', `Error: ${payload.message}`);
            break;
        default:
            console.log('Unknown message type:', type, payload);
    }
}

function handleStatusMessage(payload) {
    const state = payload.state || 'idle';
    const stateTexts = {
        'idle': 'Ready',
        'listening': 'Listening... Speak now!',
        'processing': 'Processing your speech...',
        'speaking': 'AI is responding...',
    };
    updateStatus(state, stateTexts[state] || state);
}

function handleTranscriptMessage(payload) {
    const { text, role } = payload;
    if (!text) return;

    if (role === 'user') {
        addChatMessage('user', text, {
            text: text,
            grammar_errors: AppState._pendingGrammarErrors || [],
            pronunciation_score: AppState._pendingPronScore,
        });
        AppState._pendingGrammarErrors = null;
        AppState._pendingPronScore = null;
    } else {
        addChatMessage('assistant', text);
    }
}

function handleAudioMessage(payload) {
    const { data } = payload;
    if (data) {
        playAudio(data);
    }
}

function handleFeedbackMessage(payload) {
    if (payload.grammar) {
        AppState._pendingGrammarErrors = payload.grammar;
        const targetText = payload.target_text || '';

        if (payload.grammar.length > 0) {
            showGrammarFeedback(payload.grammar, targetText);
            updateLiveScores(null, Math.max(0, 100 - payload.grammar.length * 5));
        } else {
            hideGrammarFeedback();
            updateLiveScores(null, 100);
        }

        if (AppState.currentSessionId) {
            const currentTurns = parseInt(document.getElementById('turnCount').textContent || '0');
            updateTurnCount(currentTurns + 1);
        }
    }

    if (payload.pronunciation) {
        const score = payload.pronunciation.overall_score || 0;
        AppState._pendingPronScore = score;
        AppState.latestPronunciationScore = score;
        AppState.pronunciationHistory.push({ score: score, time: new Date() });

        updatePronBadge(Math.round(score));
        updateLiveScores(Math.round(score), null);
        updatePronRingChart(score);
        updatePronBreakdown(payload.pronunciation);
    }
}

function handleSessionEndMessage(payload) {
    console.log('Session ended:', payload);
}

function updateConnectionStatus(connected) {
    const dot = document.querySelector('#connectionStatus .status-dot');
    const text = document.querySelector('#connectionStatus .status-text');

    if (connected) {
        dot.className = 'status-dot online';
        text.textContent = 'Connected';
    } else {
        dot.className = 'status-dot offline';
        text.textContent = 'Disconnected';
    }
}
