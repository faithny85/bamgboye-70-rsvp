// Bamgboye 70 — Admin Dashboard

function getPwd() {
    return sessionStorage.getItem('admin_pwd') || '';
}

function setPwd(p) {
    if (p) sessionStorage.setItem('admin_pwd', p);
    else sessionStorage.removeItem('admin_pwd');
}

function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function showLogin() {
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('dashboard-view').classList.add('hidden');
}

function showDashboard() {
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('dashboard-view').classList.remove('hidden');
}

async function login() {
    const errorEl = document.getElementById('login-error');
    errorEl.style.display = 'none';
    const pwd = document.getElementById('admin-password').value;
    if (!pwd) {
        errorEl.textContent = 'Please enter the password';
        errorEl.style.display = 'block';
        return;
    }
    try {
        const res = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: pwd }),
        });
        if (!res.ok) {
            errorEl.textContent = 'Invalid password';
            errorEl.style.display = 'block';
            return;
        }
        setPwd(pwd);
        showDashboard();
        loadRsvps();
    } catch (e) {
        errorEl.textContent = 'Could not reach server. Please try again.';
        errorEl.style.display = 'block';
    }
}

function logout() {
    setPwd('');
    document.getElementById('admin-password').value = '';
    showLogin();
}

function formatDate(s) {
    if (!s) return '';
    const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return s;
    return d.toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
}

async function loadRsvps() {
    const pwd = getPwd();
    if (!pwd) return showLogin();
    try {
        const res = await fetch('/api/admin/rsvps', {
            headers: { 'X-Admin-Password': pwd },
        });
        if (res.status === 401) return logout();
        if (!res.ok) throw new Error('Failed to load');
        const data = await res.json();

        document.getElementById('stat-rsvps').textContent = data.count;
        document.getElementById('stat-guests').textContent = data.total_guests;
        document.getElementById('stat-total').textContent = data.count + data.total_guests;

        const tbody = document.getElementById('rsvp-tbody');
        if (!data.rsvps.length) {
            tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--cream-dim); padding: 32px; font-style: italic;">No RSVPs yet — share the invitation!</td></tr>`;
            return;
        }

        tbody.innerHTML = data.rsvps.map((r) => {
            const fullName = [r.first_name, r.last_name].filter(Boolean).join(' ');
            const guestsHtml = (r.guests || []).length
                ? '<ul class="guest-list">' + r.guests.map((g) => {
                    const ageBadge = g.age_group === '16+' ? '16+ yrs' : '< 15 yrs';
                    const extras = [];
                    if (g.email) extras.push(escapeHtml(g.email));
                    if (g.mobile) extras.push(escapeHtml(g.mobile));
                    const extra = extras.length ? '<br><span style="font-size: 11px; color: var(--cream-dim);">' + extras.join(' · ') + '</span>' : '';
                    return `<li>${escapeHtml(g.full_name)}<span class="badge">${ageBadge}</span>${extra}</li>`;
                }).join('') + '</ul>'
                : '<span style="color: var(--cream-dim); font-style: italic;">None</span>';
            const displayName = fullName || '(no name)';
            return `
                <tr>
                    <td>${r.id}</td>
                    <td><strong>${escapeHtml(fullName)}</strong></td>
                    <td>${escapeHtml(r.email)}</td>
                    <td>${escapeHtml(r.mobile || '—')}</td>
                    <td>${escapeHtml(r.invited_by || '—')}</td>
                    <td>${guestsHtml}</td>
                    <td style="font-family: monospace; font-size: 11px; color: var(--cream-dim);">${escapeHtml(r.ip_address || '')}</td>
                    <td style="font-size: 12px;">${escapeHtml(formatDate(r.created_at))}</td>
                    <td><button class="delete-btn" data-id="${r.id}" data-name="${escapeHtml(displayName)}" onclick="deleteRsvp(this.dataset.id, this.dataset.name)">Delete</button></td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        alert('Failed to load RSVPs: ' + e.message);
    }
}

function downloadXlsx() {
    const pwd = getPwd();
    if (!pwd) return showLogin();
    window.location.href = '/api/admin/export?password=' + encodeURIComponent(pwd);
}

async function deleteRsvp(id, name) {
    const pwd = getPwd();
    if (!pwd) return showLogin();
    const label = name && name !== '(no name)' ? `${name} (RSVP #${id})` : `RSVP #${id}`;
    if (!confirm(`Delete ${label} and all of their additional guests?\n\nThis cannot be undone.`)) return;
    try {
        const res = await fetch('/api/admin/rsvps/' + encodeURIComponent(id), {
            method: 'DELETE',
            headers: { 'X-Admin-Password': pwd },
        });
        if (res.status === 401) return logout();
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Delete failed' }));
            throw new Error(err.detail || 'Delete failed');
        }
        loadRsvps();
    } catch (e) {
        alert('Could not delete: ' + e.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (getPwd()) {
        showDashboard();
        loadRsvps();
    } else {
        showLogin();
    }
    const pwdInput = document.getElementById('admin-password');
    if (pwdInput) {
        pwdInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') login();
        });
    }
});
