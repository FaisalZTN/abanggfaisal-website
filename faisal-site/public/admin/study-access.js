const menuButton = document.querySelector('#study-access-open');
const dialog = document.querySelector('#study-access-dialog');
const status = dialog.querySelector('[role="status"]');
const search = dialog.querySelector('input');
const list = dialog.querySelector('[data-study-members]');
const history = dialog.querySelector('[data-study-decisions]');
const endpoint = '/api/study-account/admin-preview/study-access';
const labels = {
  eligible: 'Belum meminta akses', pending: 'Menunggu persetujuan', approved: 'Diterima',
  rejected: 'Ditolak', blocked: 'Diblokir',
};
const actions = { approve: 'Terima', reject: 'Tolak', block: 'Blokir', unblock: 'Buka blokir' };
const date = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar',
});
const time = value => value ? date.format(new Date(value)) + ' WITA' : '—';
let data;

function item(parent, value, tag = 'li') {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function render() {
  list.replaceChildren();
  history.replaceChildren();
  const filter = search.value.trim().toLowerCase();
  const members = data.members.filter(member => member.email.toLowerCase().includes(filter));
  if (!members.length) item(list, 'Tidak ada akun yang cocok.');
  for (const member of members) {
    const row = item(list, '');
    item(row, member.email + ' · ' + labels[member.status], 'strong');
    item(row, 'Permintaan: ' + time(member.requested_at), 'p');
    const outcome = member.last_login_result === 'blocked' ? 'diblokir' : 'Google terverifikasi';
    item(row, 'Login terakhir: ' + time(member.last_login_at) + ' · ' + outcome, 'p');
    const allowed = member.status === 'pending' ? ['approve', 'reject', 'block']
      : member.status === 'blocked' ? ['unblock'] : ['block'];
    for (const action of allowed) {
      const button = item(row, actions[action], 'button');
      button.type = 'button';
      button.addEventListener('click', () => refresh({ userId: member.user_id, action }));
    }
  }
  for (const decision of data.decisions) {
    const email = data.members.find(member => member.user_id === decision.user_id)?.email ?? decision.user_id;
    item(history, `${email} · ${labels[decision.previous_status]} → ${labels[decision.status]} · ${time(decision.decided_at)} · Pemilik (${decision.actor.slice(0, 8)})`);
  }
}

async function refresh(change) {
  dialog.setAttribute('aria-busy', 'true');
  list.inert = true;
  try {
    const response = await fetch(endpoint, change ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
    } : { cache: 'no-store' });
    if (!response.ok) {
      if (response.status === 409) {
        await refresh();
        status.textContent = 'Status akun sudah berubah. Daftar telah diperbarui.';
        return;
      }
      throw new Error();
    }
    data = await response.json();
    const pending = data.members.filter(member => member.status === 'pending').length;
    menuButton.querySelector('[data-study-pending]').textContent = pending ? '(' + pending + ' menunggu)' : '';
    menuButton.hidden = false;
    status.textContent = change ? 'Keputusan tersimpan.' : '';
    render();
    if (change) search.focus();
  } catch {
    status.textContent = 'Daftar akses belum dapat dimuat.';
  } finally {
    list.inert = false;
    dialog.removeAttribute('aria-busy');
  }
}

menuButton.addEventListener('click', () => {
  menuButton.closest('[popover]')?.hidePopover();
  dialog.showModal();
  search.focus();
  refresh();
});
search.addEventListener('input', () => { if (data) render(); });
if (document.querySelector('meta[name="admin-preview"]')) refresh();
