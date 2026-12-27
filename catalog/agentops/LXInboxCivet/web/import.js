const importer=$('importer');
let restored,reading=0;
function resetImport(){
  restored=null;$('problem').textContent='';$('settings').hidden=true;$('apply').hidden=true;
  $('inspect').hidden=false;$('inspect').disabled=false;$('compare').checked=false;
  $('compareLabel').hidden=sample;$('rules').hidden=false;$('compareHint').hidden=true;
  $('maps').replaceChildren();$('settings').querySelector('details').open=false;
}
$('load').onclick=()=>{
  resetImport();
  for(const [id,key] of Object.entries({loadTitle:'fileTitle',limits:'limits',choose:'choose',inspect:'inspect',
    apply:'apply',ownerLabel:'owner',stateLabel:'states',compareCopy:'compare',compareHint:'compareHint',columns:'columns',cancel:'cancel'}))
    label($(id),key);
  $('raw').placeholder=t('paste');$('raw').setAttribute('aria-label',t('paste'));
  $('raw').value='';$('file').value='';$('owner').value=sample?'':review.owner;
  $('states').value=Civet.defaults.join(', ');$('filename').textContent='';
  importer.showModal();
};
$('choose').onclick=()=>$('file').click();
$('cancel').onclick=()=>importer.close();
importer.onclose=()=>{reading++;$('raw').value='';$('file').value='';restored=null};
$('raw').oninput=()=>{reading++;resetImport();$('file').value='';$('filename').textContent=''};
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  const ticket=++reading;
  resetImport();$('filename').textContent=file.name;
  $('raw').value='';$('inspect').disabled=true;$('problem').textContent=t('progress');
  try{
    if(file.size>2097152)throw Error('large');
    const data=await file.arrayBuffer();
    if(ticket!==reading)return;
    $('raw').value=new TextDecoder('utf-8',{fatal:true}).decode(data);$('problem').textContent='';
  }catch(e){if(ticket===reading)problem(e)}
  finally{if(ticket===reading)$('inspect').disabled=false}
};
function problem(e){
  const errors={state:'badStates',id:'badId',columns:'badColumns',url:'badUrl',duplicate:'duplicate',large:'large',owner:'missingOwner'};
  $('problem').textContent=t(errors[e.message]||'bad');$('problem').className='bad';
}
$('inspect').onclick=()=>{
  const raw=$('raw').value.trim();
  $('problem').className='';
  try{
    if(!raw)throw Error();
    const json=raw.startsWith('{')?JSON.parse(raw):null;
    if(json?.format==='civet/1'){
      restored=Civet.validate(json);$('problem').textContent=t('restore')+' · '+json.owner+' · '+json.rows.length;
    }else{
      const {heads}=Civet.parse(raw);
      $('settings').hidden=false;
      let needMapping=false;
      for(const key of Civet.keys){
        const select=node('select','');select.id='map-'+key;
        const found=Civet.match(heads,key);
        if(!found&&['id','owners','title','state'].includes(key))needMapping=true;
        select.add(new Option(t('auto')+(found?' · '+found:''),''));
        for(const head of heads)select.add(new Option(head,head));
        $('maps').append(node('label','',t(key),select));
      }
      $('settings').querySelector('details').open=needMapping&&heads.length>0;
      $('problem').textContent=t('staged');
    }
    $('inspect').hidden=true;$('apply').hidden=false;
    (restored?$('apply'):$('owner')).focus();
  }catch(e){problem(e)}
};
$('compare').onchange=()=>{
  $('rules').hidden=$('compare').checked;
  $('compareHint').hidden=!$('compare').checked;
};
$('apply').onclick=()=>{
  try{
    const compare=!sample&&$('compare').checked;
    let result;
    if(restored)result={review:restored};
    else{
      const mapping={};
      for(const key of Civet.keys){
        const v=$('map-'+key).value;if(v)mapping[key]=v;
      }
      const args={data:$('raw').value,mapping};
      if(compare)args.review=review;
      else{
        args.owner=$('owner').value.trim();
        if(!args.owner){$('owner').focus();throw Error('owner')}
        args.states=$('states').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean);
      }
      result=Civet.run(compare?'compare':'screen',args);
    }
    if(!compare&&!safeToReplace())return;
    const old=compare?review:undefined;
    const {review:next,...stats}=result;
    setInbox(next,false,old,restored?null:stats);
    dirty=compare;
    importer.close();
  }catch(e){problem(e)}
};
example();
