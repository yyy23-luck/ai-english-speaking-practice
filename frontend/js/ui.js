/**
 * UI.js — Charts, score rings, and visual elements.
 */

function initPronRingChart() {
    const canvas = document.getElementById('pronScoreRing');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    drawRing(ctx, 0, 'var(--bg-tertiary)');
    drawRing(ctx, 0, 'var(--accent-light)');

    AppState.pronRingCanvas = canvas;
    AppState.pronRingCtx = ctx;
}

function drawRing(ctx, percentage, color) {
    const centerX = 60;
    const centerY = 60;
    const radius = 50;
    const lineWidth = 8;

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * Math.min(100, percentage) / 100));
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();
}

function updatePronRingChart(score) {
    if (!AppState.pronRingCtx || !AppState.pronRingCanvas) return;

    const ctx = AppState.pronRingCtx;
    const canvas = AppState.pronRingCanvas;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawRing(ctx, 100, 'var(--bg-tertiary)');

    let color;
    if (score >= 80) color = 'var(--success)';
    else if (score >= 60) color = 'var(--warning)';
    else color = 'var(--danger)';

    drawRing(ctx, score, color);
    document.getElementById('pronScoreCenter').textContent = Math.round(score);
}

function updatePronBreakdown(pronData) {
    const phonemeScore = pronData.phoneme_score || 0;
    const prosodyScore = pronData.prosody_score || 0;
    const fluencyScore = pronData.fluency_score || 0;
    const stressScore = pronData.stress_score || 0;

    document.getElementById('phonemeBar').style.width = phonemeScore + '%';
    document.getElementById('prosodyBar').style.width = prosodyScore + '%';
    document.getElementById('fluencyBar').style.width = fluencyScore + '%';
    document.getElementById('stressBar').style.width = stressScore + '%';

    updateBarColor('phonemeBar', phonemeScore);
    updateBarColor('prosodyBar', prosodyScore);
    updateBarColor('fluencyBar', fluencyScore);
    updateBarColor('stressBar', stressScore);
}

function updateBarColor(id, score) {
    const bar = document.getElementById(id);
    let color;
    if (score >= 80) color = 'var(--success)';
    else if (score >= 60) color = 'var(--warning)';
    else color = 'var(--danger)';
    bar.style.background = color;
}

function initProgressChart() {
    const canvas = document.getElementById('progressChart');
    if (!canvas) return;

    AppState.progressChartInstance = new Chart(canvas, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Pronunciation',
                    data: [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 2,
                },
                {
                    label: 'Grammar',
                    data: [],
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 2,
                },
                {
                    label: 'Fluency',
                    data: [],
                    borderColor: '#f59e0b',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 2,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        boxHeight: 12,
                        color: '#94a3b8',
                        font: { size: 10 },
                        padding: 16,
                    },
                },
            },
            scales: {
                y: {
                    min: 0,
                    max: 100,
                    ticks: {
                        color: '#64748b',
                        font: { size: 10 },
                        stepSize: 20,
                    },
                    grid: { color: 'rgba(51, 65, 85, 0.5)' },
                },
                x: {
                    ticks: {
                        color: '#64748b',
                        font: { size: 10 },
                        maxTicksLimit: 7,
                    },
                    grid: { display: false },
                },
            },
        },
    });
}

async function loadProgressData() {
    try {
        const res = await fetch('/api/progress');
        if (!res.ok) return;

        const data = await res.json();

        if (!AppState.progressChartInstance) return;

        const chart = AppState.progressChartInstance;

        const labels = data.dates.map(d => {
            const date = new Date(d + 'T00:00:00');
            return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        });

        chart.data.labels = labels;
        chart.data.datasets[0].data = data.pronunciation;
        chart.data.datasets[1].data = data.grammar;
        chart.data.datasets[2].data = data.fluency;
        chart.update();

        const summary = document.getElementById('progressSummary');
        if (data.dates.length > 0) {
            const latestPron = data.pronunciation[data.pronunciation.length - 1] || 0;
            const prevPron = data.pronunciation.length > 1 ? data.pronunciation[data.pronunciation.length - 2] : 0;
            const trend = latestPron > prevPron ? '↑ Improving' : latestPron < prevPron ? '↓ Declining' : '→ Stable';
            const totalMin = data.practice_minutes.reduce((a, b) => a + b, 0);

            summary.innerHTML = `
                <div style="display:flex;justify-content:space-between;margin-top:8px;">
                    <span>Latest Pron.: <strong style="color:var(--accent-light);">${Math.round(latestPron)}</strong></span>
                    <span>Trend: <strong>${trend}</strong></span>
                </div>
                <div style="margin-top:4px;font-size:11px;color:var(--text-muted);">
                    Total practice: ${totalMin} min • ${data.dates.length} days
                </div>
            `;
        } else {
            summary.innerHTML = '<p class="text-muted">Complete sessions to see your progress</p>';
        }
    } catch (err) {
        console.error('Failed to load progress:', err);
    }
}
