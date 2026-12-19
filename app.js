/* Offline UI; local files and camera frames stay on each device. */
(() => {
  "use strict";
  const core=globalThis.CivicRoute;
  const qr=globalThis.CivicOptical;
  const $=id=>document.getElementById(id);
  const dict={
    en:{
      count:n=>n+" observations", received:(n,b,c)=>n+" observations · "+b+" unique batches · "+c+" conflicting groups",
      imported:n=>"Complete batch accepted. "+n+" new observations.", replay:"Exact replay ignored.", none:"None",
      draftEmpty:"Add at least one observation.", cameraFail:"Camera unavailable. Allow camera access and use a trusted local browser context, or use the manual fallback.",
      noQR:"No compatible QR data found.", qrOff:"The offline QR component is unavailable. Manual JSON still works.", storageFail:"Browser storage is unavailable. Keep this page open or export a copy before closing.",
      invalidObservation:"Invalid observation: use only the listed options, a valid date and a reference code.",
      invalidBatch:"Invalid batch: the schema, ID, field list or row limit did not match.",
      duplicateWithinBatch:"Rejected: an observation ID repeats inside the batch.", batchCollision:"Rejected: this batch ID already exists with different data.",
      observationCollision:"Rejected: an observation ID already exists with different data.", invalidTransfer:"QR batch failed validation; no partial observations were imported.",
      fullDraft:"A batch can contain at most 24 observations. Save or transmit it before starting another.",
      trace:(n,total)=>"Synthetic interrupted transfer: "+n+" / "+total+" frames received; zero observations committed before recovery.",demoManual:(n,c)=>"Synthetic JSON demonstration loaded: "+n+" observations, "+c+" conflicting group; optical recovery was not run.",clearWarning:"Clear this phone draft? Export or transmit it first if you still need it.", demoDone:(n,c)=>"Synthetic demo loaded: "+n+" observations, "+c+" conflicting group. An interrupted batch and an exact replay were simulated.",
      pendingLine:(id,n,k)=>id+" · "+n+" / "+k+" frames · incomplete",
      batch:"Batch", id:"Observation ID", point:"Point", indicator:"Indicator", period:"Window", outcome:"Observation",reference:"Reference code", state:"Review status", good:"No issue observed",issue:"Issue observed",not_observed:"Not observed",conflict:"Conflict", missing:"No records", crossing:"Crossing",sidewalk:"Sidewalk",lighting:"Lighting",
      repeat:(i,n)=>"Frame "+i+" / "+n+" · repeating", paused:"QR sequence paused.", started:"Camera on. Point it at the sender's screen.",
      waiting:"No batch committed. Continue scanning; QR frames may arrive out of order."
    },
    "pt-BR":{
      fiction:"DEMO FICTÍCIA",language:"Idioma",eyebrow:"ACESSIBILIDADE CÍVICA · EVIDÊNCIAS OFFLINE",title:"Evidências de percurso a pé",
      route:"Praça de Desembarque do Aeroporto Municipal de Vila Ipê → Portão principal da Escola Municipal Horizonte",
      scope:"Apenas vias públicas fictícias. Sem interiores do aeroporto ou da escola, dados pessoais, fotos, GPS ou controle de acesso. Não certifica acessibilidade.",
      p1:"Travessia pública após a praça de desembarque",p2:"Calçada pública na avenida de ligação",p3:"Travessia pública em frente ao portão principal",field:"Celular de campo",desk:"Notebook da coordenação",
      sample:"Lote fictício de teste",loadSample:"Carregar exemplo no emissor",record:"Registrar observação",privacy:"Use só um código de referência para a anotação. As observações não incluem imagens. Quadros da câmera de QR não são salvos nem enviados.",
      point:"Ponto",indicator:"Indicador",crossing:"Travessia",sidewalk:"Calçada",lighting:"Iluminação",date:"Data",period:"Janela",allDay:"Só a data",
      outcome:"Observação",good:"Sem problema observado",issue:"Problema observado",not_observed:"Não observado",reference:"Código de referência",
      add:"Adicionar observação",draft:"Lote em preparação",send:"Iniciar sequência de QR",pause:"Pausar QR",save:"Salvar lote JSON (manual)",clear:"Novo rascunho",
      receive:"Receber e revisar",lightOnly:"Os QR carregam os dados do lote, não um link. Aponte a câmera do notebook para a tela emissora. Sequências interrompidas não adicionam observações até ficarem completas.",
      camera:"Iniciar câmera",stopCamera:"Parar câmera",readImage:"Ler imagem de QR",manual:"Importar lote JSON (manual)",demo:"Carregar demonstração fictícia",
      incomplete:"Lotes QR incompletos",report:"Relatório de revisão",interpret:"Desconhecido indica ausência de registro ou de observação, não ausência de problemas. Registros divergentes continuam visíveis para revisão, sem média nem sobrescrita.",
      details:"Observações independentes",export:"Exportar CSV",footer:"Outra câmera com visão da tela também pode ler o lote. Verificar integridade não autentica quem enviou.",
      count:n=>n+" observações", received:(n,b,c)=>n+" observações · "+b+" lotes únicos · "+c+" grupos em divergência",
      imported:n=>"Lote completo aceito. "+n+" novas observações.", replay:"Reenvio idêntico ignorado.", none:"Nenhum",
      draftEmpty:"Adicione ao menos uma observação.", cameraFail:"Câmera indisponível. Permita o acesso à câmera e use um contexto local confiável no navegador, ou use a alternativa manual.",
      noQR:"Nenhum QR de dados compatível encontrado.", qrOff:"Módulo QR offline indisponível. O JSON manual ainda funciona.", storageFail:"Armazenamento do navegador indisponível. Mantenha a página aberta ou exporte uma cópia antes de fechar.",
      invalidObservation:"Observação inválida. Use as opções, uma data válida e um código de referência.",invalidBatch:"Lote inválido: o formato, ID, campos ou limite de linhas não conferem.",
      duplicateWithinBatch:"Rejeitado: há ID de observação repetido no lote.",batchCollision:"Rejeitado: este ID de lote já tem outros dados.",
      observationCollision:"Rejeitado: um ID de observação já tem outros dados.",invalidTransfer:"Falha na verificação do lote QR. Nenhuma observação parcial foi importada.",
      fullDraft:"Um lote comporta até 24 observações. Salve ou envie este antes de começar outro.",
      trace:(n,total)=>"Interrupção fictícia: "+n+" / "+total+" quadros recebidos; nenhuma observação importada antes da recuperação.",demoManual:(n,c)=>"Demonstração JSON fictícia carregada: "+n+" observações, "+c+" grupo em divergência; recuperação óptica não executada.",clearWarning:"Limpar o rascunho deste celular? Exporte ou envie antes se ainda precisar dele.",
      demoDone:(n,c)=>"Demonstração fictícia carregada: "+n+" observações, "+c+" grupo em divergência. Foram simulados um lote interrompido e um reenvio idêntico.",
      pendingLine:(id,n,k)=>id+" · "+n+" / "+k+" quadros · incompleto",
      batch:"Lote",id:"ID da observação",state:"Estado da revisão",conflict:"Divergência",missing:"Sem registros",
      repeat:(i,n)=>"Quadro "+i+" / "+n+" · em repetição",paused:"Sequência QR pausada.",started:"Câmera ligada. Aponte para a tela emissora.",
      waiting:"Nenhuma observação foi importada. Continue lendo; os QR podem chegar fora de ordem."
    }
  };
  let lang="en";
  const t=(k,...args)=>{const v=dict[lang][k]??dict.en[k];return typeof v==="function"?v(...args):v??k;};
  const storeKey="vila-ipe-civic-evidence-v1";
  let storageOK=true;
  function load(){try{return JSON.parse(localStorage.getItem(storeKey)||"{}");}catch{storageOK=false;return {};}}
  const saved=load()||{};
  function id(prefix) { const v=crypto.getRandomValues(new Uint8Array(10)); return prefix+"-"+Array.from(v,n=>n.toString(16).padStart(2,"0")).join("").toUpperCase(); }
  let ledger;
  try{ledger=core.createLedger(saved.received||[]);}catch{ledger=core.createLedger();}
  let draft, batchId;
  try{
    draft=(saved.draft||[]).map(core.observation);
    if(draft.length>core.limit) draft=[];
    batchId=draft.length?core.batch({schema:core.schema,batch_id:saved.batchId,observations:draft}).batch_id:id("BATCH");
  }catch{draft=[];batchId=id("BATCH");}
  const pending=new Map(), done=new Set();
  if(qr && Array.isArray(saved.pending)) {
    for(const entry of saved.pending.slice(0,8)) {
      if(!Array.isArray(entry)) continue;
      for(const raw of entry.slice(0,128)) try{ cacheFrame(raw); }catch{}
    }
  }
  function persist(){
    try{
      localStorage.setItem(storeKey,JSON.stringify({received:ledger.save(),draft,batchId,pending:[...pending.values()].map(x=>[...x.frames.values()])}));
    }catch{
      if(storageOK){storageOK=false;message($("desk-pane").hidden?"field":"desk","storageFail",true);}
    }
  }
  const notices={};
  function message(which,key,bad=false,...params){
    notices[which]={key,bad,params};
    const el=$(which+"-status");
    el.className=bad?"status error":"status";
    el.textContent=t(key,...params);
  }
  function error(which,e,fallback){message(which,Object.hasOwn(dict.en,e?.code)?e.code:fallback,true);}
  function cell(tag,text){const e=document.createElement(tag);e.textContent=text??"";return e;}
  function table(id,head,rows){
    const h=document.createElement("thead"), b=document.createElement("tbody"), tr=document.createElement("tr");
    head.forEach(k=>{const th=cell("th",k);th.scope="col";tr.append(th);});h.append(tr);
    for(const {items,conflict} of rows){
      const row=document.createElement("tr");if(conflict)row.className="conflict";
      for(const value of items)row.append(cell("td",value));
      b.append(row);
    }
    $(id).replaceChildren(h,b);
  }
  function renderDraft(){
    $("draft-summary").textContent=t("count",draft.length)+" · "+batchId;
    table("draft-table",["id","point","indicator","period","outcome","reference"].map(k=>t(k)),draft.map(r=>({items:[r.observation_id,r.site_id,t(r.indicator),r.window,t(r.value),r.reference]})));
    $("send").disabled=!draft.length||!qr;
    $("save").disabled=!draft.length;
  }
  function renderDesk(){
    const r=ledger.report();
    $("review-summary").textContent=t("received",r.rows.length,r.batches,r.conflicts);
    const pendingRows=[];
    for(const [id,p] of pending)pendingRows.push(cell("li",t("pendingLine",id,p.frames.size,p.total)));
    if(!pendingRows.length)pendingRows.push(cell("li",t("none")));
    $("pending").replaceChildren(...pendingRows);
    const covered=new Set(r.groups.map(g=>g.site_id+"|"+g.indicator));
    const summary=r.groups.map(g=>({conflict:g.conflict,items:[g.site_id,t(g.indicator),g.window,t(g.state),g.good,g.issue,g.not_observed]}));
    for(const site of core.sites)for(const ind of core.indicators)if(!covered.has(site+"|"+ind))summary.push({items:[site,t(ind),"",t("missing"),"","",""]});
    table("review-table",["point","indicator","period","state","good","issue","not_observed"].map(k=>t(k)),summary);
    table("detail-table",["batch","id","point","indicator","period","outcome","reference","state"].map(k=>t(k)),r.rows.map(x=>({conflict:x.conflict_in_group,items:[x.batch_id,x.observation_id,x.site_id,t(x.indicator),x.window,t(x.value),x.reference,x.conflict_in_group?t("conflict"):""]})));
    $("export").disabled=!r.rows.length;
  }
  function switchTo(which){
    if(which==="field")stopCamera();
    else stopQR(false);
    for(const mode of ["field","desk"]){
      $(mode+"-pane").hidden=mode!==which;
      $(mode+"-tab").setAttribute("aria-pressed",String(mode===which));
    }
    if(!storageOK&&!notices[which])message(which,"storageFail",true);
  }
  function translate(){
    lang=$("language").value==="pt-BR"?"pt-BR":"en";
    document.documentElement.lang=lang;
    document.title="Grab Go · "+$("page-title").textContent;
    for(const el of document.querySelectorAll("[data-t]")) {
      const k=el.dataset.t;
      if(dict[lang][k] || dict.en[k])el.textContent=t(k);
      else if(!el.dataset.english)el.dataset.english=el.textContent;
      if(lang==="en"&&!dict.en[k]&&el.dataset.english)el.textContent=el.dataset.english;
    }
    document.title="Grab Go · "+$("page-title").textContent;
    for(const [which,n] of Object.entries(notices))message(which,n.key,n.bad,...n.params);
    renderDraft();renderDesk();renderFrame();renderTrace();
  }
  // The default language exists in HTML; cache it before translating fixed labels.
  for(const el of document.querySelectorAll("[data-t]"))el.dataset.english=el.textContent;
  $("language").addEventListener("change",translate);
  $("field-tab").addEventListener("click",()=>switchTo("field"));
  $("desk-tab").addEventListener("click",()=>switchTo("desk"));
  const today=new Date();
  $("date").value=[today.getFullYear(),today.getMonth()+1,today.getDate()].map(v=>String(v).padStart(2,"0")).join("-");
  $("observation").addEventListener("submit",e=>{
    e.preventDefault();
    if(draft.length>=core.limit){message("field","fullDraft",true);return;}
    try{
      draft.push(core.observation({observation_id:id("OBS"),site_id:$("site").value,indicator:$("indicator").value,window:$("date").value+($("period").value?" "+$("period").value:""),value:$("value").value,reference:$("reference").value.trim().toUpperCase()}));
      batchId=id("BATCH");
      $("reference").value="";
      $("field-status").textContent="";delete notices.field;
      stopQR(false,true);persist();renderDraft();
    }catch(e){error("field",e,"invalidObservation");}
  });
  function payload(){return core.batch({schema:core.schema,batch_id:batchId,observations:draft});}
  function download(name,mime,body){
    const url=URL.createObjectURL(new Blob([body],{type:mime}));
    const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  $("save").addEventListener("click",()=>{try{download(batchId+".json","application/json",JSON.stringify(payload(),null,2)+"\n");}catch(e){error("field",e,"draftEmpty");}});
  $("clear").addEventListener("click",()=>{
    if(draft.length&&!confirm(t("clearWarning")))return;
    draft=[];batchId=id("BATCH");stopQR(false,true);persist();renderDraft();
  });
  $("load-sample").addEventListener("click",()=>{
    const f=globalThis.CivicFixture?.deliveries;
    const sample=f?.find(x=>x.batch_id==="BATCH-"+$("sample").value);
    if(!sample)return;
    if(draft.length&&!confirm(t("clearWarning")))return;
    try{
      const parsed=core.batch(sample);
      draft=parsed.observations;batchId=parsed.batch_id;stopQR(false,true);persist();renderDraft();
    }catch(e){error("field",e,"invalidBatch");}
  });
  let demoTrace=null;
  let frames=[], frameIndex=0, timer=null, sending=0;
  function renderFrame(){
    if(!frames.length||!qr)return;
    qr.draw($("qr"),frames[frameIndex]);
    $("qr-progress").textContent=t("repeat",frameIndex+1,frames.length);
  }
  function stopQR(show=false,hide=false){
    sending++;clearInterval(timer);timer=null;if(hide){frames=[];$("qr-box").hidden=true;}if(show)message("field","paused");
  }
  $("pause").addEventListener("click",()=>stopQR(true));
  $("send").addEventListener("click",async()=>{
    stopQR(false,true);
    if(!qr){message("field","qrOff",true);return;}
    const attempt=++sending;
    try{
      const next=await qr.encode(JSON.stringify(payload()));
      if(attempt!==sending)return;
      frames=next;frameIndex=0;$("qr-box").hidden=false;renderFrame();
      timer=setInterval(()=>{frameIndex=(frameIndex+1)%frames.length;renderFrame();},900);
    }catch(e){error("field",e,"invalidTransfer");}
  });
  function accept(raw){
    const result=ledger.ingest(raw);
    persist();renderDesk();
    if(result.kind==="replay")message("desk","replay");
    else message("desk","imported",false,result.added);
    return result;
  }
  function cacheFrame(raw){
    const p=qr.decode(raw);
    const key=p.batchId+"|"+p.hash;
    if(done.has(key))return null;
    let slot=pending.get(p.batchId);
    if(!slot){
      if(pending.size>=8) throw new Error("full");
      slot={total:p.total,hash:p.hash,frames:new Map(),busy:false};
      pending.set(p.batchId,slot);
    }
    if(slot.total!==p.total||slot.hash!==p.hash)throw new Error("mix");
    if(slot.frames.has(p.index)&&slot.frames.get(p.index)!==raw)throw new Error("duplicate");
    slot.frames.set(p.index,raw);
    return {p,slot,key};
  }
  async function addFrame(raw){
    if(!qr){message("desk","qrOff",true);return;}
    try{
      const seen=cacheFrame(raw);
      if(!seen)return;
      const {p,slot,key}=seen;
      if(slot.frames.size!==slot.total){persist();renderDesk();message("desk","waiting");return;}
      if(slot.busy)return;
      slot.busy=true;
      try{
        const decoded=JSON.parse(await qr.assemble([...slot.frames.values()]));
        if(decoded.batch_id!==p.batchId)throw new Error("mismatch");
        const validated=core.batch(decoded);
        pending.delete(p.batchId);
        accept(validated);
        done.add(key);
      }catch(e){
        pending.delete(p.batchId);persist();renderDesk();error("desk",e,"invalidTransfer");
      }
    }catch(e){error("desk",e,"invalidTransfer");}
  }
  let stream=null, scanTimer=null, cameraAttempt=0;
  function stopCamera(){
    cameraAttempt++;clearInterval(scanTimer);scanTimer=null;
    if(stream){stream.getTracks().forEach(s=>s.stop());stream=null;}
    $("camera-preview").srcObject=null;$("camera-preview").hidden=true;
  }
  function getFrame(source,sw,sh){
    if(!qr || !sw || !sh)return null;
    const scale=Math.min(1,1280/Math.max(sw,sh)),canvas=$("capture");
    canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
    const context=canvas.getContext("2d",{willReadFrequently:true});
    context.drawImage(source,0,0,canvas.width,canvas.height);
    return qr.scan(context.getImageData(0,0,canvas.width,canvas.height));
  }
  $("camera").addEventListener("click",async()=>{
    if(!qr){message("desk","qrOff",true);return;}
    stopCamera();const attempt=++cameraAttempt;
    try{
      const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      if(attempt!==cameraAttempt){next.getTracks().forEach(s=>s.stop());return;}
      stream=next;const video=$("camera-preview");video.srcObject=stream;video.hidden=false;
      await video.play();
      if(attempt!==cameraAttempt)return;
      scanTimer=setInterval(()=>{try{const frame=getFrame(video,video.videoWidth,video.videoHeight);if(frame)addFrame(frame);}catch{}},220);
      message("desk","started");
    }catch{stopCamera();message("desk","cameraFail",true);}
  });
  $("stop-camera").addEventListener("click",stopCamera);
  $("image-button").addEventListener("click",()=>$("image").click());
  $("image").addEventListener("change",async()=>{
    const file=$("image").files[0];$("image").value="";
    if(!qr){message("desk","qrOff",true);return;}
    if(!file||file.size>8*1024*1024){message("desk","noQR",true);return;}
    let image;
    try{image=await createImageBitmap(file);const f=getFrame(image,image.width,image.height);if(f)await addFrame(f);else message("desk","noQR",true);}
    catch{message("desk","noQR",true);}finally{image?.close();}
  });
  $("manual-button").addEventListener("click",()=>$("manual-file").click());
  $("manual-file").addEventListener("change",async()=>{
    const file=$("manual-file").files[0];$("manual-file").value="";
    if(!file||file.size>64*1024){message("desk","invalidBatch",true);return;}
    try{accept(JSON.parse(await file.text()));}catch(e){error("desk",e,"invalidBatch");}
  });
  function renderTrace(){
    $("demo-trace").hidden=!demoTrace;
    $("demo-trace").textContent=demoTrace?t("trace",...demoTrace):"";
  }
  $("demo").addEventListener("click",async()=>{
    const fixture=globalThis.CivicFixture?.deliveries;
    if(!Array.isArray(fixture)||fixture.length!==4){message("desk","invalidBatch",true);return;}
    try{
      accept(fixture[0]);
      demoTrace=null;
      if(qr){
        try{
          const encoded=await qr.encode(JSON.stringify(core.batch(fixture[1])));
          if(encoded.length>1){
            const n=ledger.report().rows.length;
            await addFrame(encoded[0]);
            if(pending.has(fixture[1].batch_id)&&ledger.report().rows.length===n)demoTrace=[1,encoded.length];
          }
          for(const text of [...encoded].reverse())await addFrame(text);
        }catch{}
      }
      if(!ledger.save().some(b=>b.batch_id===fixture[1].batch_id))accept(fixture[1]);
      accept(fixture[2]);accept(fixture[3]);renderTrace();
      const r=ledger.report();message("desk",demoTrace?"demoDone":"demoManual",false,r.rows.length,r.conflicts);
    }catch(e){error("desk",e,"invalidBatch");}
  });
  $("export").addEventListener("click",()=>download("grab-go-observations.csv","text/csv;charset=utf-8",core.csv(ledger.report().rows)));
  addEventListener("pagehide",()=>{stopCamera();stopQR();});
  switchTo("field");renderDraft();renderDesk();
})();
