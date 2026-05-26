// Bamgboye 70 — RSVP Flow

const STEPS = ['invitation', 'details', 'guests', 'review', 'success'];

const state = {
    step: 'invitation',
    firstName: '',
    lastName: '',
    email: '',
    mobile: '',
    guests: [],
    submitted: false,
    invitedBy: '',
};

// ──────────────────────────────────────
// Helpers
// ──────────────────────────────────────
function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function validateEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

function setFieldError(id, hasError) {
    const f = document.getElementById('f-' + id);
    if (f) f.classList.toggle('has-error', hasError);
}

// ──────────────────────────────────────
// Step navigation
// ──────────────────────────────────────
function goToStep(name) {
    if (state.submitted && name !== 'success') return;
    STEPS.forEach((s) => {
        const el = document.getElementById('step-' + s);
        if (!el) return;
        if (s === name) el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
    state.step = name;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ──────────────────────────────────────
// Step 1: Details
// ──────────────────────────────────────
function submitDetails() {
    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const email = document.getElementById('email').value.trim();
    const mobile = document.getElementById('mobile').value.trim();

    let ok = true;
    if (!firstName) { setFieldError('firstName', true); ok = false; } else setFieldError('firstName', false);
    if (!email || !validateEmail(email)) { setFieldError('email', true); ok = false; } else setFieldError('email', false);
    if (!ok) return;

    state.firstName = firstName;
    state.lastName = lastName;
    state.email = email;
    state.mobile = mobile;
    goToStep('guests');
}

// ──────────────────────────────────────
// Step 2: Guests
// ──────────────────────────────────────
function addGuest() {
    state.guests.push({ fullName: '', ageGroup: 'under15', email: '', mobile: '' });
    renderGuests();
}

function removeGuest(i) {
    state.guests.splice(i, 1);
    renderGuests();
}

function updateGuest(i, field, value) {
    if (!state.guests[i]) return;
    state.guests[i][field] = value;
    if (field === 'ageGroup') renderGuests();
}

function renderGuests() {
    const container = document.getElementById('guests-container');
    const empty = document.getElementById('empty-guests');
    if (!container) return;

    if (state.guests.length === 0) {
        container.innerHTML = '';
        if (empty) empty.style.display = 'block';
        return;
    }
    if (empty) empty.style.display = 'none';

    container.innerHTML = state.guests.map((g, i) => `
        <div class="guest-card">
            <h4>Guest ${i + 1}</h4>
            <button type="button" class="guest-remove" onclick="removeGuest(${i})">Remove</button>
            <div class="field">
                <label>Full Name <span class="required">*</span></label>
                <input type="text" value="${escapeHtml(g.fullName)}"
                       oninput="updateGuest(${i}, 'fullName', this.value)"
                       placeholder="Guest's full name" />
            </div>
            <div class="field">
                <label>Age Group</label>
                <select onchange="updateGuest(${i}, 'ageGroup', this.value)">
                    <option value="under15" ${g.ageGroup === 'under15' ? 'selected' : ''}>Under 15 years</option>
                    <option value="16+" ${g.ageGroup === '16+' ? 'selected' : ''}>16 years &amp; above</option>
                </select>
            </div>
            ${g.ageGroup === '16+' ? `
                <div class="field">
                    <label>Email</label>
                    <input type="email" value="${escapeHtml(g.email || '')}"
                           oninput="updateGuest(${i}, 'email', this.value)"
                           placeholder="guest@example.com" />
                </div>
                <div class="field">
                    <label>Mobile Number</label>
                    <input type="tel" value="${escapeHtml(g.mobile || '')}"
                           oninput="updateGuest(${i}, 'mobile', this.value)"
                           placeholder="+234 800 000 0000" />
                </div>
            ` : ''}
        </div>
    `).join('');
}

// ──────────────────────────────────────
// Step 3: Review
// ──────────────────────────────────────
function goToReview() {
    const invalidIdx = state.guests.findIndex((g) => !g.fullName || !g.fullName.trim());
    if (invalidIdx >= 0) {
        alert(`Guest ${invalidIdx + 1} needs a full name. Please complete or remove the entry.`);
        return;
    }
    renderReview();
    goToStep('review');
}

function renderReview() {
    const target = document.getElementById('review-content');
    if (!target) return;
    const fullName = [state.firstName, state.lastName].filter(Boolean).join(' ');

    const guestsHtml = state.guests.length
        ? state.guests.map((g, i) => `
            <div class="review-section">
                <h4>Guest ${i + 1}</h4>
                <div class="row"><span class="label">Name</span><span class="value">${escapeHtml(g.fullName)}</span></div>
                <div class="row"><span class="label">Age Group</span><span class="value">${g.ageGroup === '16+' ? '16 yrs &amp; above' : 'Under 15 yrs'}</span></div>
                ${g.ageGroup === '16+' && g.email ? `<div class="row"><span class="label">Email</span><span class="value">${escapeHtml(g.email)}</span></div>` : ''}
                ${g.ageGroup === '16+' && g.mobile ? `<div class="row"><span class="label">Mobile</span><span class="value">${escapeHtml(g.mobile)}</span></div>` : ''}
            </div>
        `).join('')
        : `<div class="review-section">
              <h4>Additional Guests</h4>
              <div class="row"><span class="value">None &mdash; just you</span></div>
           </div>`;

    target.innerHTML = `
        <div class="review-section">
            <h4>Your Details</h4>
            <div class="row"><span class="label">Name</span><span class="value">${escapeHtml(fullName)}</span></div>
            <div class="row"><span class="label">Email</span><span class="value">${escapeHtml(state.email)}</span></div>
            ${state.mobile ? `<div class="row"><span class="label">Mobile</span><span class="value">${escapeHtml(state.mobile)}</span></div>` : ''}
        </div>
        ${guestsHtml}
    `;
}

// ──────────────────────────────────────
// Step 4: Submit
// ──────────────────────────────────────
async function submitRSVP() {
    const btn = document.getElementById('submit-btn');
    btn.disabled = true;
    const original = btn.textContent;
    btn.textContent = 'Submitting…';
    try {
        const res = await fetch('/api/rsvp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: state.firstName,
                lastName: state.lastName,
                email: state.email,
                mobile: state.mobile,
                guests: state.guests,
                referrer: document.referrer,
                invitedBy: state.invitedBy,
            }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Request failed' }));
            throw new Error(err.detail || 'Submission failed');
        }
        state.submitted = true;
        const successName = document.getElementById('success-name');
        if (successName) successName.textContent = state.firstName;
        goToStep('success');
    } catch (e) {
        alert('We couldn\'t submit your RSVP: ' + e.message + '\nPlease try again.');
        btn.disabled = false;
        btn.textContent = original;
    }
}

// ──────────────────────────────────────
// Personalised invitation link & sharing
// ──────────────────────────────────────
function readInvitedBy() {
    const params = new URLSearchParams(window.location.search);
    const from = (params.get('from') || '').trim().slice(0, 60);
    if (!from) return;
    state.invitedBy = from;
    const safe = from.replace(/[<>]/g, '');
    const fromMsg = document.getElementById('from-msg');
    if (fromMsg) {
        fromMsg.textContent = `Invited by ${safe}`;
        fromMsg.style.display = 'inline-block';
    }
}

function buildShareUrl(source) {
    const url = new URL(window.location.origin + '/');
    // After submission, share link is personalised with the submitter's name
    if (source === 'success' && state.firstName) {
        url.searchParams.set('from', state.firstName + (state.lastName ? ' ' + state.lastName : ''));
    } else if (state.invitedBy) {
        // Forwarding from an invitation that was already personalised — keep the original sender
        url.searchParams.set('from', state.invitedBy);
    }
    return url.toString();
}

function setupShare() {
    const title = 'You are invited — Mr & Mrs Bamgboye at 70';
    document.querySelectorAll('[data-share]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const sourceGroup = btn.closest('[data-share-source]');
            const source = sourceGroup ? sourceGroup.dataset.shareSource : 'invitation';
            const url = buildShareUrl(source);
            const personalised = source === 'success' && state.firstName ? state.firstName + ' has RSVPd! ' : '';
            const text = personalised + 'Join us in celebrating 70 glorious years of Baba Alas & Mama Yem. Kindly RSVP here:';
            const fullMsg = text + ' ' + url;
            const kind = btn.dataset.share;

            if (kind === 'whatsapp') {
                window.open('https://wa.me/?text=' + encodeURIComponent(fullMsg), '_blank', 'noopener');
            } else if (kind === 'email') {
                window.location.href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(fullMsg);
            } else if (kind === 'copy') {
                try {
                    await navigator.clipboard.writeText(url);
                    const original = btn.textContent;
                    btn.textContent = 'Copied ✓';
                    setTimeout(() => { btn.textContent = original; }, 2000);
                } catch (e) {
                    prompt('Copy this link:', url);
                }
            } else if (kind === 'native') {
                if (navigator.share) {
                    try { await navigator.share({ title, text, url }); } catch (e) { /* user cancelled */ }
                } else {
                    try {
                        await navigator.clipboard.writeText(url);
                        alert('Link copied to clipboard. Share away!');
                    } catch (e) {
                        prompt('Copy this link:', url);
                    }
                }
            }
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    readInvitedBy();
    setupShare();
});
