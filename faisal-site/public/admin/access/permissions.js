export const features = {recipes:'Resep Penyakit', cbt:'Bank Soal Latihan & CBT',
  'study-osce-materials':'Materi OSCE',journal:'Journal',products:'Produk',
  about_archive:'A Life in Frames',settings:'Profil personal',study_blocks:'Blok Ruang Belajar',
  study_teachers:'Pengajar Ruang Belajar',study_lectures:'Materi dan Jadwal Kuliah',
  study_comments:'Komentar publik',study_guidelines:'Guideline',study_tutorials:'Tutorial'};
export const actions = {add:'Tambah', edit:'Edit', delete:'Hapus', publish:'Terbit'};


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
  if(form.closest('#members-dialog')){
    const tabs=document.createElement('div');
    tabs.className='member-tabs';
    form.before(tabs);
    function show(active){
      form.hidden=active;
      list.hidden=!active;
      [...tabs.children].forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===Number(active))));
    }
    button(tabs,'Tambah anggota',()=>{form.reset();show(false);email.focus();});
    button(tabs,'Anggota aktif',()=>show(true));
    document.getElementById('member-cancel').onclick=()=>form.closest('dialog').close();
    const presets=document.getElementById('presets');
    for(const [label,keys] of [['Editor',['add','edit']],['Publisher',['publish']],['Akses penuh',Object.keys(actions)]]) {
      button(presets,label,()=>{
        for(const box of matrix.querySelectorAll('input'))box.checked=keys.includes(box.value);
      });
      presets.lastChild.title='Semua koleksi · '+keys.map(k=>actions[k]).join(', ');
    }
    const header=document.createElement('div');
    for(const label of ['Koleksi',...Object.values(actions)]){
      const cell=document.createElement('strong');
      cell.textContent=label;
      header.append(cell);
    }
    matrix.append(header);
    show(false);
  }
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
      box.setAttribute('aria-label',name+' · '+label);
      wrapper.append(box);
      if(!form.closest('#members-dialog'))wrapper.append(label);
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
        if(form.hidden)form.previousElementSibling.firstChild.click();
        email.value = account.email;
        email.readOnly = true;
        for (const box of matrix.querySelectorAll('input')) {
          box.checked = account.permissions[box.name]?.includes(box.value) ?? false;
        }
        email.focus();
      });
      button(row, 'Cabut akses', async () => {
        const title='Cabut akses ' + account.email + '?';
        if (await (window.adminConfirm?.(title,'Anggota ini akan kehilangan akses.','Cabut akses') ?? confirm(title))) save({email: account.email, permissions: {}});
      });
      list.append(row);
    }
  };
}
