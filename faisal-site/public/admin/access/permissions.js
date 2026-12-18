export const features = {recipes:'Resep Penyakit', cbt:'Bank Soal Latihan & CBT',
  'study-osce-materials':'Materi OSCE',journal:'Journal',products:'Produk',
  about_archive:'A Life in Frames',settings:'Profil personal',study_blocks:'Blok',
  study_teachers:'Pengajar',study_lectures:'Materi dan Jadwal Kuliah',
  study_comments:'Komentar publik',study_guidelines:'Guideline',study_tutorials:'Tutorial'};
export const actions = {add:'Tambah', edit:'Edit', delete:'Hapus', publish:'Publish'};


export function button(parent, label, run) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.onclick = run;
  parent.append(element);
}

export function memberForm(save, status) {
  const form = document.getElementById('grant');
  const email = form.querySelector('#email');
  const matrix = form.querySelector('#matrix');
  const list = document.getElementById('accounts');
  let accounts = [];
  for (const [feature, name] of Object.entries(features)) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = name;
    group.append(legend);
    for (const [action, label] of Object.entries(actions)) {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.name = feature;
      box.value = action;
      const wrapper = document.createElement('label');
      wrapper.append(box, label);
      group.append(wrapper);
    }
    matrix.append(group);
  }
  form.onreset = () => {
    email.readOnly = false;
    status.textContent = '';
  };
  form.onsubmit = event => {
    event.preventDefault();
    const address = email.value.trim().toLowerCase();
    if (!email.readOnly && accounts.some(account => account.email === address)) {
      status.textContent = 'Email sudah terdaftar. Pilih Atur izin untuk mengubahnya.';
      return;
    }
    const permissions = {};
    for (const box of matrix.querySelectorAll('input:checked')) {
      (permissions[box.name] ??= []).push(box.value);
    }
    if (!Object.keys(permissions).length) {
      status.textContent = 'Pilih minimal satu izin atau gunakan Cabut akses.';
      return;
    }
    save({email: address, permissions});
  };
  return rows => {
    accounts = rows;
    list.replaceChildren();
    if (!rows.length) list.textContent = 'Belum ada anggota.';
    for (const account of rows) {
      const row = document.createElement('article');
      const details = document.createElement('div');
      details.append(account.email);
      for (const [feature, granted] of Object.entries(account.permissions)) {
        const line = document.createElement('small');
        line.textContent = features[feature] + ' · ' + granted.map(key => actions[key]).join(', ');
        details.append(document.createElement('br'), line);
      }
      row.append(details);
      button(row, 'Atur izin', () => {
        status.textContent = '';
        email.value = account.email;
        email.readOnly = true;
        for (const box of matrix.querySelectorAll('input')) {
          box.checked = account.permissions[box.name]?.includes(box.value) ?? false;
        }
        email.focus();
      });
      button(row, 'Cabut akses', () => {
        if (confirm('Cabut akses ' + account.email + '?')) save({email: account.email, permissions: {}});
      });
      list.append(row);
    }
  };
}
