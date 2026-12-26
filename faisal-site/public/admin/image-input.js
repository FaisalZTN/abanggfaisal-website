(() => {
  if (!window.CMS || !window.createClass) return;
  const h=window.h, limit=1024*1024;
  const size=n=>n>=limit?(n/limit).toLocaleString('id-ID',{maximumFractionDigits:1})+' MB':Math.ceil(n/1024)+' KB';
  async function compress(file){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Pilih JPG, PNG atau WebP.');
    const bitmap=await createImageBitmap(file);
    try{
      if(file.size<=limit)return file;
      const canvas=document.createElement('canvas');
      const max=Math.max(bitmap.width,bitmap.height);
      for(let edge=Math.min(max,3200);edge>=1;edge=Math.floor(edge*.72)){
        canvas.width=Math.max(1,Math.round(bitmap.width*edge/max));
        canvas.height=Math.max(1,Math.round(bitmap.height*edge/max));
        const ctx=canvas.getContext('2d');
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        for(const quality of [.9,.78,.65]){
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
          if(blob?.size && blob.size<=limit)return blob;
        }
      }
      throw Error('Gambar belum bisa diperkecil. Pilih gambar lain.');
    }finally{bitmap.close();}
  }
  function base64(bytes){
    const parts=[];
    for(let i=0;i<bytes.length;i+=12288)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+12288))));
    return parts.join('');
  }
  const api='/api/study-account/admin-preview';
  const online=!!document.querySelector('meta[name=admin-preview]');
  const proxy=async(action,params)=>{
    const res=await fetch(online?api+'/decap':'/api/v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,params})});
    if(!res.ok)throw Error('Gambar gagal diunggah. Periksa izin dan coba lagi.');
    return res.json();
  };
  const previews = new Map();
  function releasePreview(widget) {
    const path = widget.previewPath;
    widget.previewPath = null;
    const entry = previews.get(path);
    if (!entry) return;
    entry.users.delete(widget);
    if (!entry.users.size) {
      previews.delete(path);
      URL.revokeObjectURL(entry.url);
    }
  }
  function retainPreview(widget, path, blob) {
    if (widget.previewPath === path) return;
    releasePreview(widget);
    let entry = previews.get(path);
    if (!entry && blob) {
      entry = { url: URL.createObjectURL(blob), users: new Set() };
      previews.set(path, entry);
    }
    if (entry) {
      entry.users.add(widget);
      widget.previewPath = path;
    }
  }
  const previewUrl = path => previews.get(path)?.url || path;
  const ImageInput=window.createClass({
    getInitialState(){return {busy:false,drag:false,message:''};},
    async componentDidMount(){
      const {value,cover}=this.props;
      if (!cover || !online || !value?.startsWith('/uploads/')) return;
      if (previews.has(value)) {
        retainPreview(this, value);
        return;
      }
      try{
        const asset=await proxy('getMediaFile',{path:'faisal-site/public'+value});
        if(!this.closed && this.props.value === value && asset?.content){
          const bytes=Uint8Array.from(atob(asset.content),c=>c.charCodeAt(0));
          retainPreview(this, value, new Blob([bytes]));
          this.forceUpdate();
        }
      }catch{
        // A published file can still be served by the site's static assets.
      }
    },
    componentDidUpdate(previous){
      if (previous.value === this.props.value || this.previewPath === this.props.value) return;
      releasePreview(this);
      void this.componentDidMount();
    },
    componentWillUnmount(){this.closed=true;releasePreview(this);},
    async upload(file){
      if(!file||this.state.busy||this.props.disabled)return;
      this.setState({busy:true,drag:false,message:'Menyiapkan gambar…'});
      try{
        const blob=await compress(file);
        let path;
        if(this.props.cover){
          const name=crypto.randomUUID()+'.'+blob.type.split('/')[1];
          const asset={path:'faisal-site/public/uploads/'+name,encoding:'base64',content:base64(new Uint8Array(await blob.arrayBuffer()))};
          await proxy('persistMedia',{asset});
          path='/uploads/'+name;
          if (!this.closed) retainPreview(this, path, blob);
        }else if(online){
          const res=await fetch(api+'/images',{method:'POST',body:blob});
          if(!res.ok)throw Error('Gambar gagal diunggah. Periksa izin dan coba lagi.');
          path=(await res.json()).path;
        }else path=(await proxy('uploadQuizImage',{content:base64(new Uint8Array(await blob.arrayBuffer()))})).path;
        if(this.closed)return;
        this.props.onChange(path);
        this.setState({message:(blob===file?'Terunggah · '+size(blob.size):'Dikompres · '+size(file.size)+' → '+size(blob.size))+' · Simpan draf untuk menyimpan gambar.'});
      }catch(e){if(!this.closed)this.setState({message:e.message});}
      finally{if(!this.closed)this.setState({busy:false});}
    },
    render(){
      const {value,disabled,onChange}=this.props;
      const {drag,busy,message}=this.state;
      return h('div',{className:'upload-box'},
        value&&h('img',{src:previewUrl(value),alt:'Pratinjau gambar'}),
        !disabled&&h('button',{type:'button',className:'drop-area',disabled:busy,'data-drag':drag,
          onClick:()=>this.input.click(),onDragOver:e=>{e.preventDefault();this.setState({drag:true});},
          onDragLeave:()=>this.setState({drag:false}),onDrop:e=>{e.preventDefault();this.upload(e.dataTransfer.files[0]);}
        },value?'Seret gambar baru atau klik untuk mengganti':'Seret gambar ke sini atau klik untuk memilih'),
        h('input',{type:'file',hidden:true,accept:'image/jpeg,image/png,image/webp',ref:n=>{this.input=n;},onChange:e=>{this.upload(e.target.files[0]);e.target.value='';}}),
        h('small',{role:'status'},message||'JPG, PNG, WebP · Otomatis diperkecil hingga 1 MB'),
        value&&!disabled&&h('button',{type:'button',disabled:busy,onClick:async()=>{
          if(await window.adminConfirm('Hapus gambar?','Gambar akan dilepas dari draf.')){onChange('');this.setState({message:''});}
        }},'Hapus gambar'));
    }
  });
  window.AdminImageInput=ImageInput;
  window.adminImageURL=previewUrl;
  CMS.registerWidget('journal-cover',window.createClass({
    render(){return h(ImageInput,{...this.props,cover:true});}
  }));
  CMS.registerWidget('journal-slug',window.createClass({
    componentDidMount(){
      if(!/\/new\/?(?:\?|$)/.test(location.hash))return;
      this.title=document.querySelector('input[id^="title-field-"]');
      this.title?.addEventListener('input',this.sync);
      this.sync();
    },
    componentWillUnmount(){this.title?.removeEventListener('input',this.sync);},
    sync(){
      if(!location.hash.includes('/new'))return;
      const title=this.title?.value||'';
      const slug=title.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      if(slug!==(this.props.value||''))this.props.onChange(slug);
    },
    render(){return h('input',{readOnly:true,type:'text',id:this.props.forID,value:this.props.value||'',placeholder:'Alamat dibuat dari judul'});}
  }));
})();
