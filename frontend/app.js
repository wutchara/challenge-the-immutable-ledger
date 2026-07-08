document.addEventListener('DOMContentLoaded', () => {
    // 1. Tab Switching Logic
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(target).classList.add('active');
        });
    });

    // 2. Debug Log Panel Logic
    const debugPanel = document.getElementById('debug-panel');
    const debugHeader = document.querySelector('.debug-header');
    const toggleDebugBtn = document.getElementById('toggle-debug-btn');
    const clearLogsBtn = document.getElementById('clear-logs-btn');
    const debugLogs = document.getElementById('debug-logs');
    const logCountSpan = document.querySelector('.log-count');

    let logCount = 0;

    const toggleDebugPanel = (e) => {
        if (e.target === clearLogsBtn) return; // Prevent toggle if clicking clear
        debugPanel.classList.toggle('collapsed');
        toggleDebugBtn.textContent = debugPanel.classList.contains('collapsed') ? '🔼' : '🔽';
    };

    debugHeader.addEventListener('click', toggleDebugPanel);
    
    clearLogsBtn.addEventListener('click', () => {
        debugLogs.innerHTML = '';
        logCount = 0;
        logCountSpan.textContent = '0';
    });

    // Global addLog function
    window.addLog = (type, method, url, status, summary, details, reqId = 'none') => {
        const time = new Date().toISOString().split('T')[1].slice(0, 12);
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        
        const detailsText = typeof details === 'object' ? JSON.stringify(details, null, 2) : details;

        entry.innerHTML = `
            <div class="log-summary">
                <span class="log-time">[${time}]</span>
                <span class="log-req-id">[req-id: ${reqId}]</span>
                <span class="log-method">${method}</span>
                <span class="log-status ${type === 'error' ? 'status-error' : 'status-success'}">${status}</span>
                <span class="log-msg">${summary}</span>
            </div>
            <div class="log-details">${detailsText}</div>
        `;

        entry.addEventListener('click', () => {
            entry.classList.toggle('expanded');
        });

        debugLogs.prepend(entry);
        logCount++;
        logCountSpan.textContent = logCount;
    };

    // 3. API Integration
    const API_BASE = 'http://localhost:3000';

    async function fetchWithLog(url, options = {}) {
        const method = options.method || 'GET';
        let response, data, reqId = 'unknown';
        try {
            response = await fetch(`${API_BASE}${url}`, options);
            reqId = response.headers.get('x-request-id') || 'unknown';
            
            const isJson = response.headers.get('content-type')?.includes('application/json');
            data = isJson ? await response.json() : await response.text();
            
            const type = response.ok ? 'success' : 'error';
            const statusStr = `${response.status} ${response.statusText}`;
            window.addLog(type, method, url, statusStr, `Request to ${url}`, data, reqId);
            
            return { ok: response.ok, status: response.status, data, reqId };
        } catch (err) {
            window.addLog('error', method, url, 'Failed', err.message, err.stack, reqId);
            return { ok: false, status: 0, data: null, reqId };
        }
    }

    // Populate Account Selectors
    const normalSelect = document.getElementById('account-select');
    const raceSelect = document.getElementById('race-account-select');
    
    function populateAccounts() {
        let options = '';
        for (let i = 1; i <= 100; i++) {
            const accId = `ACC-${String(i).padStart(3, '0')}`;
            options += `<option value="${accId}">${accId}</option>`;
        }
        normalSelect.innerHTML = options;
        raceSelect.innerHTML = options;
    }
    
    populateAccounts();

    // Normal Mode wiring
    const infoName = document.getElementById('info-name');
    const infoBalance = document.getElementById('info-balance');
    const historyTableBody = document.querySelector('#history-table tbody');

    async function loadAccountData(accountId) {
        infoName.textContent = 'Loading...';
        infoBalance.textContent = '...';
        historyTableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted)">Loading history...</td></tr>`;
        
        const accountRes = await fetchWithLog(`/account/${accountId}`);
        if (accountRes.ok && accountRes.data) {
            infoName.textContent = accountRes.data.info?.name || accountId;
            infoBalance.textContent = parseFloat(accountRes.data.balance?.currentBalance || 0).toFixed(2);
        }

        const eventsRes = await fetchWithLog(`/account/${accountId}/events`);
        if (eventsRes.ok && eventsRes.data) {
            const events = eventsRes.data.events || [];
            if (events.length === 0) {
                historyTableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted)">No events found</td></tr>`;
            } else {
                historyTableBody.innerHTML = events.map(e => `
                    <tr>
                        <td>${e.version}</td>
                        <td><span class="${e.eventType === 'CREDIT' ? 'status-success' : 'status-error'}">${e.eventType}</span></td>
                        <td>$${parseFloat(e.amount).toFixed(2)}</td>
                        <td>${new Date(e.createdAt).toLocaleString()}</td>
                    </tr>
                `).join('');
            }
        }
    }

    normalSelect.addEventListener('change', (e) => loadAccountData(e.target.value));
    
    // Initial load
    loadAccountData(normalSelect.value);

    // Transfer form submit
    document.getElementById('transfer-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const type = document.getElementById('transfer-type').value;
        const amount = document.getElementById('transfer-amount').value;
        const accountId = normalSelect.value;
        const submitBtn = e.target.querySelector('button[type="submit"]');
        
        submitBtn.disabled = true;
        submitBtn.textContent = '⏳ Processing...';
        
        const res = await fetchWithLog('/transfer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, amount: parseFloat(amount), event_type: type })
        });

        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Transfer';

        if (res.ok) {
            await loadAccountData(accountId);
        }
    });

    // Race Condition Simulator logic
    document.getElementById('fire-both-btn').addEventListener('click', async (e) => {
        const fireBtn = e.target;
        fireBtn.disabled = true;
        fireBtn.textContent = '⏳ Waiting for responses...';
        
        const accountId = raceSelect.value;
        const reqAAmount = document.getElementById('req-a-amount').value;
        const reqAType = document.getElementById('req-a-type').value;
        
        const reqBAmount = document.getElementById('req-b-amount').value;
        const reqBType = document.getElementById('req-b-type').value;

        const reqAStatus = document.getElementById('req-a-status');
        const reqBStatus = document.getElementById('req-b-status');

        reqAStatus.textContent = 'Sending...';
        reqAStatus.className = 'status-box';
        
        reqBStatus.textContent = 'Sending...';
        reqBStatus.className = 'status-box';

        const pA = fetchWithLog('/transfer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, amount: parseFloat(reqAAmount), event_type: reqAType })
        });

        const pB = fetchWithLog('/transfer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, amount: parseFloat(reqBAmount), event_type: reqBType })
        });

        const [resA, resB] = await Promise.all([pA, pB]);

        fireBtn.disabled = false;
        fireBtn.textContent = '🔥 Fire Both Requests!';

        if (resA.ok) {
            reqAStatus.innerHTML = `Success: 200 OK<br>Req ID: ${resA.reqId}<br>Event created.`;
            reqAStatus.classList.add('status-success');
        } else {
            reqAStatus.innerHTML = `Failed: ${resA.status}<br>Req ID: ${resA.reqId}<br>${resA.data?.error || 'Error'}`;
            reqAStatus.classList.add('status-error');
        }

        if (resB.ok) {
            reqBStatus.innerHTML = `Success: 200 OK<br>Req ID: ${resB.reqId}<br>Event created.`;
            reqBStatus.classList.add('status-success');
        } else {
            reqBStatus.innerHTML = `Failed: ${resB.status}<br>Req ID: ${resB.reqId}<br>${resB.data?.error || 'Error'}`;
            reqBStatus.classList.add('status-error');
        }
        
        // Re-fetch data if the normal mode is on the same account
        if (normalSelect.value === accountId) {
            await loadAccountData(accountId);
        }
    });
});
