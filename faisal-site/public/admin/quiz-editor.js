(() => {
  const h = window.h;
  if (!window.CMS || !window.createClass) return;

  const QuizQuestions = window.createClass({
    componentDidMount(){document.addEventListener('keydown',this.navigate);},
    componentWillUnmount(){document.removeEventListener('keydown',this.navigate);},
    navigate(e){
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented)return;
      if(e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('[role=dialog]:not([hidden]),.review-confirm:not([hidden])')||document.querySelector('dialog[open],:popover-open,[role=menu]:not([hidden]),[aria-haspopup][aria-expanded=true]'))return;
      const section=document.getElementById(this.props.forID)?.closest('.quiz-writing');
      const current=e.target.closest('.quiz-writing')||document.querySelector('.quiz-writing');
      if(!section||current!==section)return;
      const button=section.querySelectorAll('.quiz-writing-actions button')[e.key==='ArrowRight'?1:0];
      if(button&&!button.disabled){e.preventDefault();button.click();}
    },
    getInitialState() { return { index: 0, added: [], search:'' }; },
    select(index, added = this.state.added) {
      this.setState({ index, added }, () => {
        document.getElementById(this.props.forID)?.closest('.quiz-writing')
          ?.querySelector('.quiz-writing-body h2')?.scrollIntoView({block:'nearest'});
      });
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
        const id = Math.max(this.lastId||0,(this.props.entry?.getIn?.(['data','_nextIds',field.get('name')])||1)-1,0, ...questions.map(item => Number(item.id) || 0)) + 1;
        this.lastId=id;
        const item = { id, topic: '', question: '', ...(recall ? {answer:''} : {options:['',''], explanation:''}) };
        onChange([...questions, item]);
        this.select(questions.length, [...this.state.added, id]);
        this.setState({search:''},()=>document.getElementById(forID)?.closest('.quiz-writing')?.querySelector('textarea')?.focus());
      };
      return h('section', { className:'quiz-writing', 'aria-label':recall ? 'Soal jawaban singkat' : 'Soal pilihan ganda' },
        h('div', { className:'quiz-writing-nav' },
          h('input',{type:'search',placeholder:'Cari teks atau nomor soal',value:this.state.search,'aria-label':'Cari soal',
            onChange:e=>{
              const search=e.target.value, term=search.trim().toLowerCase();
              const match=questions.findIndex((item,i)=>String(i+1)===term || (!/^\d+$/.test(term)&&item.question?.toLowerCase().includes(term)));
              if(term && match>=0)this.select(match);
              this.setState({search});
            }}),
          h('label', null, 'Pilih soal',
            h('select', { id:forID, value:index, disabled:!q, onChange:event=>{this.select(Number(event.target.value));this.setState({search:''});} },
              q ? questions.map((item,i)=>this.state.search && !(String(i+1)===this.state.search || item.question?.toLowerCase().includes(this.state.search.toLowerCase()))?null:h('option',{key:item.id,value:i}, (i+1)+' · '+(item.question || 'Soal baru').slice(0,75))) : h('option',{value:0},'Belum ada soal'))),
          h('div', { className:'quiz-writing-actions' },
            h('button',{type:'button', title:'Sebelumnya (←)',disabled:index===0,onClick:()=>this.select(index-1)},'Sebelumnya'),
            h('button',{type:'button', title:'Berikutnya (→)',disabled:index>=questions.length-1,onClick:()=>this.select(index+1)},'Berikutnya'),
            allowAdd && h('button',{type:'button',className:'quiz-add',onClick:add},'+ Tambah soal'),
            allowRemove && q && h('button',{type:'button',className:'quiz-remove',onClick:async()=>{
              if(!await window.adminConfirm('Hapus soal '+(index+1)+'?', 'Perubahan berlaku setelah draf diterbitkan.'))return;
              onChange(questions.filter((_,i)=>i!==index));
              this.select(Math.max(0,Math.min(index,questions.length-2)));
              this.setState({search:''});
            }},'Hapus soal'))),
        !q && h('p',null,'Belum ada soal. Tambahkan soal untuk mulai menulis.'),
        q && h('div', { className:'quiz-writing-body', onFocus:()=>window.dispatchEvent(new CustomEvent('quiz-preview-selection', {detail:{index,section:field.get('name')}})) },
          h('h2',null,'Soal '+(index+1)+' dari '+questions.length),
          input('Pertanyaan','question',true),
          !recall && h('div',null,h('strong',null,'Gambar soal (opsional)'),
            h(window.AdminImageInput,{key:q.id,value:q.image,disabled:!editable,onChange:path=>{
              const latest=this.props.value?.toJS?.() ?? this.props.value ?? [];
              this.props.onChange(latest.map(item=>item.id===q.id
                ? {...item,image:path||undefined,imageWidth:undefined,imageHeight:undefined,imageCaption:path?item.imageCaption:undefined}:item));
            }}),
            q.image&&input('Deskripsi gambar','imageCaption')),
          !recall && h('fieldset',null,h('legend',null,'Pilihan jawaban'),
            h('p',null,'Tandai lingkaran di samping pilihan yang benar.'),
            (q.options ?? []).map((option,i)=>{
              const letter = String.fromCharCode(65+i);
              return h('div',{className:'answer-row',key:i},
                h('label',{className:'answer-target'},h('input',{type:'radio',name:forID+'-answer',checked:q.correct===i,disabled:!editable,'aria-label':'Pilihan '+letter+' benar',onChange:()=>patch({correct:i})})),
                h('label',null,h('span',null,letter,q.correct===i && h('small',{className:'answer-key'},'✓ Jawaban benar')),h('textarea',{rows:2,value:option,readOnly:!editable,'aria-label':'Pilihan '+letter,onChange:event=>patch({options:q.options.map((text,j)=>i===j?event.target.value:text)})})),

                editable && q.options.length>2 && h('button',{type:'button','aria-label':'Hapus pilihan '+letter,title:'Hapus pilihan '+letter,onClick:async()=>{
                  if(!await window.adminConfirm('Hapus pilihan '+letter+'?',option||'Pilihan ini akan dihapus.'))return;
                  patch({
                  options:q.options.filter((_,j)=>j!==i),
                  correct:q.correct===i?null:q.correct>i?q.correct-1:q.correct,
                });}},h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},
                  h('path',{d:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'}))));
            }),
            editable && (q.options?.length ?? 0)<5 && h('button',{type:'button',onClick:()=>patch({options:[...(q.options ?? []),'']})},'Tambah pilihan')),
          recall ? input('Jawaban','answer',true) : input('Pembahasan','explanation',true),
          h('details',null,h('summary',null,'Topik, sumber, dan catatan'),
            input('Topik (opsional)','topic'),input('Sumber (opsional)','source'),recall && input('Catatan (opsional)','note',true))));
    },
  });
  CMS.registerWidget('quiz-questions', QuizQuestions);
})();
