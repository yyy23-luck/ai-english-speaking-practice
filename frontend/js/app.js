/**
 * App.js — Global state and initialization.
 */
const AppState = {
    wsClient: null,
    clientId: 'user_' + Math.random().toString(36).substr(2, 9),
    wsConnected: false,
    currentSessionId: null,
    currentSceneId: null,
    currentSceneName: 'Select a scene to start',
    isRecording: false,
    mediaRecorder: null,
    audioChunks: [],
    latestPronunciationScore: null,
    pronunciationHistory: [],
    sessionTimer: null,
    sessionSeconds: 0,
    pronRingChart: null,
    progressChart: null,
};

document.addEventListener('DOMContentLoaded', () => {
    console.log('SpeakUp initializing...');
    console.log('Client ID:', AppState.clientId);
    loadScenes();
    loadPastSessions();
    connectWebSocket();
    initPronRingChart();
    initProgressChart();
    loadProgressData();
});

async function startSession(sceneId, sceneName) {
    if (AppState.currentSessionId) {
        if (!confirm('You have an active session. End it and start a new one?')) {
            return;
        }
        await endSession(false);
    }

    try {
        const res = await fetch('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scene_id: sceneId }),
        });

        if (!res.ok) throw new Error('Failed to create session');

        const session = await res.json();
        AppState.currentSessionId = session.id;
        AppState.currentSceneId = sceneId;
        AppState.currentSceneName = sceneName;

        updateSceneSelection(sceneId);
        updateTopBar(sceneName);
        showSessionInfo(true);
        enableControls(true);
        clearChat();
        hideWelcomeMessage();
        startSessionTimer();
        sendWSMessage('start_session', { session_id: session.id, scene_id: sceneId });
        console.log('Session started:', session.id, 'Scene:', sceneName);
    } catch (err) {
        console.error('Failed to start session:', err);
        alert('Failed to start session. Please try again.');
    }
}

async function endSession(showReport = true) {
    if (!AppState.currentSessionId) return;

    const sessionId = AppState.currentSessionId;

    if (AppState.isRecording) {
        await stopRecording();
    }

    sendWSMessage('end_session', { session_id: sessionId });
    stopSessionTimer();

    AppState.currentSessionId = null;
    AppState.currentSceneId = null;
    AppState.currentSceneName = 'Select a scene to start';
    AppState.pronunciationHistory = [];
    AppState.latestPronunciationScore = null;

    updateTopBar(AppState.currentSceneName);
    showSessionInfo(false);
    enableControls(false);
    updateTurnCount(0);
    updateSessionTime('00:00');
    updateLiveScores(null, null);
    updatePronBadge(null);
    updateStatus('idle', 'Ready — Select a scene to begin');
    updateSceneSelection(null);

    if (showReport && sessionId) {
        try {
            const res = await fetch(`/api/sessions/${sessionId}/report`);
            if (res.ok) {
                const report = await res.json();
                showReport(report);
            }
        } catch (err) {
            console.error('Failed to load report:', err);
        }
    }

    loadPastSessions();
    loadProgressData();
}

async function toggleRecording() {
    if (!AppState.currentSessionId) {
        alert('Please select a scene first.');
        return;
    }

    if (AppState.isRecording) {
        await stopRecording();
    } else {
        await startRecording();
    }
}

async function sendTextMessage() {
    const input = document.getElementById('textInput');
    const text = input.value.trim();

    if (!text || !AppState.currentSessionId) return;

    addChatMessage('user', text);
    input.value = '';

    sendWSMessage('text_input', {
        session_id: AppState.currentSessionId,
        text: text,
    });

    updateStatus('processing', 'Processing your message...');
}

function handleTextKeypress(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendTextMessage();
    }
}

function usePhrase(phrase) {
    const input = document.getElementById('textInput');
    input.value = phrase;
    sendTextMessage();
}

function showGrammarFeedback(errors, targetText) {
    const panel = document.getElementById('grammarFeedback');
    const body = document.getElementById('grammarFeedbackBody');

    if (!errors || errors.length === 0) {
        panel.style.display = 'none';
        return;
    }

    let html = '<p class="text-muted" style="margin-bottom:12px;">' +
        'Original: "' + escapeHtml(targetText || '') + '"</p>';

    errors.forEach((e, i) => {
        const severityColor = {
            'low': 'var(--warning)',
            'medium': 'var(--danger)',
            'high': 'var(--danger)',
        }[e.severity || 'low'] || 'var(--warning)';

        html += `
            <div class="grammar-error-item" style="margin-bottom:12px;padding:8px;background:var(--bg-card);border-radius:8px;border-left:3px solid ${severityColor};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="color:${severityColor};font-weight:600;font-size:13px;">
                        ${e.original || ''} → ${e.suggestion || ''}
                    </span>
                    <span class="badge" style="font-size:10px;">${e.severity || 'low'}</span>
                </div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${e.explanation || ''}</div>
            </div>
        `;
    });

    body.innerHTML = html;
    panel.style.display = 'block';
}

function hideGrammarFeedback() {
    document.getElementById('grammarFeedback').style.display = 'none';
}

function showReport(report) {
    const modal = document.getElementById('reportModal');
    const content = document.getElementById('reportContent');

    const stars = getScoreStars(report.overall_score);

    let html = `
        <div style="text-align:center;margin-bottom:20px;">
            <div style="font-size:48px;margin-bottom:8px;">${stars}</div>
            <div style="font-size:36px;font-weight:700;color:var(--accent-light);">${report.overall_score}</div>
            <div style="font-size:14px;color:var(--text-secondary);">Overall Score</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">
                ${report.scene_name} • ${formatDuration(report.duration_seconds)} • ${report.turns_count} turns
            </div>
        </div>

        <div class="report-scores">
            <div class="report-score-card">
                <div class="rsc-value">${report.pronunciation_score}</div>
                <div class="rsc-label">Pronunciation</div>
            </div>
            <div class="report-score-card">
                <div class="rsc-value">${report.grammar_score}</div>
                <div class="rsc-label">Grammar</div>
            </div>
            <div class="report-score-card">
                <div class="rsc-value">${report.fluency_score}</div>
                <div class="rsc-label">Fluency</div>
            </div>
            <div class="report-score-card">
                <div class="rsc-value">${report.vocabulary_score}</div>
                <div class="rsc-label">Vocabulary</div>
            </div>
        </div>
    `;

    if (report.strengths && report.strengths.length > 0) {
        html += '<div class="report-section"><h4>✅ Strengths</h4><ul>';
        report.strengths.forEach(s => { html += `<li>${escapeHtml(s)}</li>`; });
        html += '</ul></div>';
    }

    if (report.weaknesses && report.weaknesses.length > 0) {
        html += '<div class="report-section"><h4>🔧 Areas to Improve</h4><ul>';
        report.weaknesses.forEach(w => { html += `<li>${escapeHtml(w)}</li>`; });
        html += '</ul></div>';
    }

    if (report.suggestions && report.suggestions.length > 0) {
        html += '<div class="report-section"><h4>💡 Suggestions</h4><ul>';
        report.suggestions.forEach(s => { html += `<li>${escapeHtml(s)}</li>`; });
        html += '</ul></div>';
    }

    if (report.grammar_error_summary && Object.keys(report.grammar_error_summary).length > 0) {
        html += '<div class="report-section"><h4>📝 Common Grammar Issues</h4><ul>';
        for (const [errType, count] of Object.entries(report.grammar_error_summary)) {
            html += `<li>${escapeHtml(errType)}: ${count} time${count > 1 ? 's' : ''}</li>`;
        }
        html += '</ul></div>';
    }

    content.innerHTML = html;
    modal.style.display = 'flex';
}

function closeReport() {
    document.getElementById('reportModal').style.display = 'none';
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatDuration(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
}

function getScoreStars(score) {
    if (score >= 90) return '⭐⭐⭐⭐⭐';
    if (score >= 80) return '⭐⭐⭐⭐';
    if (score >= 70) return '⭐⭐⭐';
    if (score >= 60) return '⭐⭐';
    return '⭐';
}

function startSessionTimer() {
    AppState.sessionSeconds = 0;
    updateSessionTime('00:00');
    AppState.sessionTimer = setInterval(() => {
        AppState.sessionSeconds++;
        const m = Math.floor(AppState.sessionSeconds / 60);
        const s = AppState.sessionSeconds % 60;
        updateSessionTime(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    }, 1000);
}

function stopSessionTimer() {
    if (AppState.sessionTimer) {
        clearInterval(AppState.sessionTimer);
        AppState.sessionTimer = null;
    }
}

function enableControls(enabled) {
    document.getElementById('recordBtn').disabled = !enabled;
    document.getElementById('textInput').disabled = !enabled;
    document.getElementById('sendBtn').disabled = !enabled;
}

function updateTopBar(sceneName) {
    document.getElementById('currentSceneDisplay').textContent = sceneName;
}

function showSessionInfo(visible) {
    document.getElementById('sessionInfo').style.display = visible ? '' : 'none';
}

function updateTurnCount(count) {
    document.getElementById('turnCount').textContent = count;
}

function updateSessionTime(time) {
    document.getElementById('sessionTime').textContent = time;
}

function updateLiveScores(pron, grammar) {
    document.getElementById('livePronScore').textContent = pron !== null ? pron : '--';
    document.getElementById('liveGrammarScore').textContent = grammar !== null ? grammar : '--';
}

function updatePronBadge(score) {
    const badge = document.getElementById('pronBadge');
    if (score !== null && score !== undefined) {
        badge.style.display = 'flex';
        document.getElementById('pronBadgeScore').textContent = score;
    } else {
        badge.style.display = 'none';
    }
}

function updateStatus(state, text) {
    const dot = document.querySelector('#statusIndicator .pulse-dot');
    dot.className = 'pulse-dot ' + state;
    document.getElementById('statusText').textContent = text;
}

function hideWelcomeMessage() {
    document.getElementById('welcomeMessage').style.display = 'none';
}

function clearChat() {
    document.getElementById('chatMessages').innerHTML = '';
}

function addChatMessage(role, text, meta = {}) {
    const container = document.getElementById('chatMessages');
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message ' + role;

    const avatar = role === 'user' ? '🧑' : '🤖';
    const metaHtml = role === 'user' ? buildUserMeta(meta) : '';

    msgDiv.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div>
            <div class="message-bubble">${escapeHtml(text)}</div>
            ${metaHtml}
        </div>
    `;

    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

function buildUserMeta(meta) {
    let html = '<div class="message-meta">';
    if (meta.pronunciation_score) {
        html += `<span class="msg-pron-score">🎯 ${meta.pronunciation_score}</span>`;
    }
    if (meta.grammar_errors && meta.grammar_errors.length > 0) {
        html += `<span class="msg-grammar-count has-errors" onclick="showGrammarFeedback(
            ${JSON.stringify(meta.grammar_errors).replace(/"/g, '&quot;')},
            '${escapeHtml(meta.text || '')}'
        )">📝 ${meta.grammar_errors.length} issue${meta.grammar_errors.length > 1 ? 's' : ''}</span>`;
    }
    html += '</div>';
    return html;
}

async function loadScenes() {
    try {
        const res = await fetch('/api/scenes');
        if (!res.ok) throw new Error('Failed to load scenes');
        const scenes = await res.json();
        renderScenes(scenes);
    } catch (err) {
        console.error('Failed to load scenes:', err);
        document.getElementById('sceneList').innerHTML =
            '<div class="loading">⚠️ Could not load scenes</div>';
    }
}

function renderScenes(scenes) {
    const container = document.getElementById('sceneList');
    if (!scenes || scenes.length === 0) {
        container.innerHTML = '<div class="loading">No scenes available</div>';
        return;
    }

    container.innerHTML = scenes.map(s => `
        <div class="scene-card" onclick="startSession(${s.id}, '${escapeHtml(s.name)}')" data-scene-id="${s.id}">
            <div style="display:flex;align-items:center;">
                <span class="scene-icon">${s.icon || '🗣️'}</span>
                <span class="scene-name">${escapeHtml(s.name)}</span>
            </div>
            <div class="scene-desc">${escapeHtml(s.description || '')}</div>
            <div class="scene-meta">
                <span class="badge">${escapeHtml(s.category || 'general')}</span>
                <span class="badge difficulty-${s.difficulty || 'intermediate'}">${escapeHtml(s.difficulty || 'intermediate')}</span>
            </div>
        </div>
    `).join('');
}

function updateSceneSelection(activeSceneId) {
    document.querySelectorAll('.scene-card').forEach(card => {
        const sid = parseInt(card.dataset.sceneId);
        if (sid === activeSceneId) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });
}

async function loadPastSessions() {
    try {
        const res = await fetch('/api/sessions');
        if (!res.ok) return;
        const sessions = await res.json();

        const container = document.getElementById('pastSessions');
        if (!sessions || sessions.length === 0) {
            container.innerHTML = '<p class="text-muted">No past sessions yet</p>';
            return;
        }

        container.innerHTML = sessions.slice(0, 10).map(s => {
            const date = new Date(s.started_at);
            const dateStr = date.toLocaleDateString();
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return `
                <div class="past-session-item" onclick="loadPastSessionReport(${s.id})">
                    <div>🗣️ Scene #${s.scene_id}</div>
                    <div class="ps-date">${dateStr} ${timeStr} • ${s.turns_count} turns</div>
                    <div class="ps-score">Score: ${s.overall_score || '--'}</div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error('Failed to load past sessions:', err);
    }
}

async function loadPastSessionReport(sessionId) {
    try {
        const res = await fetch(`/api/sessions/${sessionId}/report`);
        if (res.ok) {
            const report = await res.json();
            showReport(report);
        }
    } catch (err) {
        console.error('Failed to load past session report:', err);
    }
}
