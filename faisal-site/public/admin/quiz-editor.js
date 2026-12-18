(() => {
  const h = window.h;
  if (!window.CMS || !window.createClass) return;

  const QuizQuestions = window.createClass({
    getInitialState() { return { index: 0, added: [] }; },
    select(index, added = this.state.added) {
      this.setState({ index, added });
      window.dispatchEvent(new CustomEvent('quiz-preview-selection', {
        detail: { index, section: this.props.field.get('name') },
      }));
    },
    render() {
      const { value, field, onChange, forID } = this.props;
      const questions = value?.toJS?.() ?? value ?? [];
      const recall = field.get('name') === 'recall';
      const index = Math.min(this.state.index, Math.max(0, questions.length - 1));
      const q = questions[index];
      const editable = field.get('allow_edit') !== false || this.state.added.includes(q?.id);
      const allowAdd = field.get('allow_add') === true;
      const allowRemove = field.get('allow_remove') === true;
      const patch = change => onChange(questions.map((item, i) => i === index ? { ...item, ...change } : item));
      const input = (label, key, multiline = false) => h('label', null, label,
        h(multiline ? 'textarea' : 'input', {
          value: q[key] ?? '', rows: multiline ? 4 : undefined, readOnly: !editable,
          onChange: event => patch({ [key]: event.target.value }),
        }));
      const add = () => {
        const id = Math.max(0, ...questions.map(item => Number(item.id) || 0)) + 1;
        const item = { id, topic: '', question: '', ...(recall ? {answer:''} : {options:['',''], explanation:''}) };
        onChange([...questions, item]);
        this.select(questions.length, [...this.state.added, id]);
      };
      return h('section', { className:'quiz-writing', 'aria-label':recall ? 'Soal jawaban singkat' : 'Soal pilihan ganda' },
        h('div', { className:'quiz-writing-nav' },
          h('label', null, 'Pilih soal',
            h('select', { id:forID, value:index, disabled:!q, onChange:event=>this.select(Number(event.target.value)) },
              q ? questions.map((item,i)=>h('option',{key:item.id,value:i}, (i+1)+' · '+(item.question || 'Soal baru').slice(0,75))) : h('option',{value:0},'Belum ada soal'))),
          h('div', { className:'quiz-writing-actions' },
            h('button',{type:'button', disabled:index===0,onClick:()=>this.select(index-1)},'Sebelumnya'),
            h('button',{type:'button', disabled:index>=questions.length-1,onClick:()=>this.select(index+1)},'Berikutnya'),
            allowAdd && h('button',{type:'button',className:'quiz-add',onClick:add},'Tambah soal'))),
        q && h('div', { className:'quiz-writing-body', onFocus:()=>window.dispatchEvent(new CustomEvent('quiz-preview-selection', {detail:{index,section:field.get('name')}})) },
          h('h2',null,'Soal '+(index+1)+' dari '+questions.length),
          input('Pertanyaan','question',true),
          !recall && h('details', {open: q.image ? true : undefined},
            h('summary', null, 'Gambar soal (opsional)'),
            editable && h('label', null, 'Unggah gambar', h('input', {
              type:'file', accept:'image/jpeg,image/png,image/webp',
              onChange:async event=>{
                const file=event.target.files?.[0];
                if (!file) return;
                if (file.size>5*1024*1024) {
                  this.setState({imageStatus:'Ukuran gambar maksimal 5 MB.'});
                  return;
                }
                this.setState({uploading:true,imageStatus:'Mengunggah…'});
                try {
                  const bytes=new Uint8Array(await file.arrayBuffer());
                  let binary='';
                  for(let offset=0;offset<bytes.length;offset+=8192) {
                    binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
                  }
                  const response=document.querySelector('meta[name="admin-preview"]')
                    ? await fetch('/api/study-account/admin-preview/images',{method:'POST',body:file})
                    : await fetch('/api/v1',{method:'POST',headers:{'Content-Type':'application/json'},
                    body:JSON.stringify({action:'uploadQuizImage',params:{content:btoa(binary)}})});
                  const data=await response.json();
                  if (!response.ok) throw Error(data.error);
                  const latest=this.props.value?.toJS?.() ?? this.props.value ?? [];
                  this.props.onChange(latest.map(item=>item.id===q.id
                    ? {...item,image:data.path,imageWidth:undefined,imageHeight:undefined} : item));
                  this.setState({imageStatus:'Gambar terpasang. Simpan draf untuk menyimpan perubahan.'});
                } catch(error) {
                  this.setState({imageStatus:error.message || 'Gambar gagal diunggah.'});
                } finally {
                  this.setState({uploading:false});
                }
              },
              disabled:this.state.uploading,
            })),
            h('p',{role:'status'},this.state.imageStatus || 'JPG, PNG, atau WebP · Maksimal 5 MB.'),
            q.image && h('img',{src:q.image,alt:q.imageCaption || '',style:{maxWidth:'100%',maxHeight:200}}),
            input('Deskripsi gambar','imageCaption'),
            editable && q.image && h('button', {type:'button', onClick:()=>patch({
              image:undefined,imageCaption:undefined,imageWidth:undefined,imageHeight:undefined,
            })}, 'Hapus gambar')),
          !recall && h('fieldset',null,h('legend',null,'Pilihan jawaban'),
            h('p',null,'Tandai lingkaran di samping pilihan yang benar.'),
            (q.options ?? []).map((option,i)=>{
              const letter = String.fromCharCode(65+i);
              return h('div',{className:'quiz-choice',key:i},
                h('input',{type:'radio',name:forID+'-answer',checked:q.correct===i,disabled:!editable,'aria-label':'Pilihan '+letter+' benar',onChange:()=>patch({correct:i})}),
                h('label',null,letter,h('textarea',{rows:2,value:option,readOnly:!editable,'aria-label':'Pilihan '+letter,onChange:event=>patch({options:q.options.map((text,j)=>i===j?event.target.value:text)})})),
                q.correct===i && h('small',{className:'correct-label'},'Jawaban benar'),
                editable && q.options.length>2 && h('button',{type:'button','aria-label':'Hapus pilihan '+letter,onClick:()=>patch({
                  options:q.options.filter((_,j)=>j!==i),
                  correct:q.correct===i?null:q.correct>i?q.correct-1:q.correct,
                })},'Hapus'));
            }),
            editable && (q.options?.length ?? 0)<5 && h('button',{type:'button',onClick:()=>patch({options:[...(q.options ?? []),'']})},'Tambah pilihan')),
          recall ? input('Jawaban','answer',true) : input('Pembahasan','explanation',true),
          h('details',null,h('summary',null,'Topik, sumber, dan catatan'),
            input('Topik','topic'),input('Sumber (opsional)','source'),recall && input('Catatan (opsional)','note',true)),
          allowRemove && h('button',{type:'button',className:'quiz-remove',onClick:()=>{
            if (window.confirm('Hapus soal '+(index+1)+' dari paket ini?')) onChange(questions.filter((_,i)=>i!==index));
          }},'Hapus soal')));
    },
  });
  CMS.registerWidget('quiz-questions', QuizQuestions);
})();
