(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const q=globalThis.GrabbyFileOptical;
  const cap=2*1024*1024;
  const L={
    en:{
      title:"Grabby Go · File transfer",civic:"Grabby Go · Civic demo",unavailable:"QR support is unavailable in this browser.",choose:"Choose a file to start.",
      large:"This file exceeds the 2 MiB limit.",chosen:(n,s)=>n+" · "+s,preparing:"Preparing the QR frames…",sendError:"Could not prepare the file as QR frames.",
      show:(n,s)=>"Showing "+n+" QR frames. Repeats until paused. File size: "+s+".",paused:"QR playback paused.",frame:(i,n,at,total)=>"Frame "+i+" / "+n+" · loop position "+at+" / "+total,estimate:(n)=>"One loop at this setting: about "+n+" (not a transfer estimate).",
      selectError:"Enter available frame numbers, for example 1, 4–7.",idle:"Waiting for a Grabby Go file QR.",cameraDenied:"Camera unavailable. Allow access or use Read QR image. If a local HTML file is blocked, open the prepared HTTPS app.",
      cameraRunning:"Camera on. Aim it at the sender’s screen.",cameraStopped:"Camera stopped. Received frames remain here.",noImage:"No valid Grabby Go file QR found in the selected image.",
      wrongTransfer:"This is a different transfer. Finish the current one or reset the receiver.",badFrame:"Frame rejected. Keep scanning for a clean repeat.",rx:(n,t)=>n+" / "+t+" frames received.",
      missing:(n,items)=>"Missing "+n+" · "+items,checking:"All frames received. Checking file integrity…",verifyError:"The file did not pass the integrity check. Restart scanning; nothing was saved.",
      done:"File verified. Select Save file to download it.",saved:"Download requested. Grabby Go did not open the file.",confirm:"Clear this transfer and the received frames?"
    },
    "pt-BR":{
      title:"Grabby Go · Transferir arquivos",civic:"Grabby Go · Demonstração cívica",unavailable:"Os QR não estão disponíveis neste navegador.",choose:"Escolha um arquivo para começar.",
      large:"Este arquivo ultrapassa o limite de 2 MiB.",chosen:(n,s)=>n+" · "+s,preparing:"Preparando os quadros QR…",sendError:"Não foi possível preparar os QR do arquivo.",
      show:(n,s)=>"Exibindo "+n+" quadros QR. Eles se repetem até você pausar. Tamanho do arquivo: "+s+".",paused:"Reprodução dos QR pausada.",frame:(i,n,at,total)=>"Quadro "+i+" / "+n+" · posição na sequência "+at+" / "+total,estimate:(n)=>"Uma repetição neste ajuste: cerca de "+n+" (não é o tempo de transferência).",
      selectError:"Digite números de quadros disponíveis, por exemplo: 1, 4–7.",idle:"Aguardando um QR de arquivo do Grabby Go.",cameraDenied:"Câmera indisponível. Permita o acesso ou use Ler imagem de QR. Se o HTML local estiver bloqueado, abra o app HTTPS preparado.",
      cameraRunning:"Câmera ligada. Aponte para a tela emissora.",cameraStopped:"Câmera desligada. Os quadros recebidos continuam aqui.",noImage:"Nenhum QR de arquivo válido do Grabby Go apareceu na imagem selecionada.",
      wrongTransfer:"Este é outro envio. Conclua o atual ou limpe o receptor.",badFrame:"Quadro rejeitado. Continue lendo até chegar uma repetição válida.",rx:(n,t)=>n+" / "+t+" quadros recebidos.",
      missing:(n,items)=>"Faltam "+n+" · "+items,checking:"Todos os quadros chegaram. Conferindo a integridade…",verifyError:"O arquivo falhou na verificação de integridade. Recomece a leitura. Nada foi salvo.",
      done:"Arquivo verificado. Selecione Salvar arquivo para baixá-lo.",saved:"Download solicitado. O Grabby Go não abriu o arquivo.",confirm:"Limpar este envio e os quadros já recebidos?"
    }
  };
  const lang=()=>$("language").value==="pt-BR"?"pt-BR":"en";
  const t=(key,...parts)=>typeof L[lang()][key]==="function"?L[lang()][key](...parts):L[lang()][key];
  const status={};
  function text(which,key,...params){
    status[which]={key,params};$("file-"+which+"-status").textContent=t(key,...params);
  }
  function size(n){
    const f=new Intl.NumberFormat(lang(),{maximumFractionDigits:1});
    return (n<1024?f.format(n)+" B":n<1024*1024?f.format(n/1024)+" KiB":f.format(n/(1024*1024))+" MiB");
  }
  let chosen=null, pendingSend=false, sendEpoch=0, frames=[], order=[], position=0, playTimer=null;
  const delay=()=>Number($("file-rate").value)||420;
  function controls(){
    $("file-show").disabled=!q||!chosen||chosen.size>cap||pendingSend;
    $("file-pause").disabled=!frames.length||playTimer===null;
    $("file-resume").disabled=!frames.length||playTimer!==null;
  }
  function stopPlayback(show=false){
    if(playTimer!==null)clearInterval(playTimer);
    playTimer=null;
    if(show&&frames.length)text("send","paused");
    controls();
  }
  function draw(){
    if(!frames.length||!order.length)return false;
    const i=order[position];
    try{q.draw($("file-qr"),frames[i]);}
    catch{stopPlayback();text("send","sendError");return false;}
    $("file-frame").textContent=t("frame",i+1,frames.length,position+1,order.length);
    $("file-jump").placeholder=String(i+1);
    const seconds=Math.ceil(order.length*delay()/1000), minutes=Math.floor(seconds/60);
    $("file-loop-estimate").textContent=t("estimate",minutes?minutes+" min "+(seconds%60)+" s":seconds+" s");
    return true;
  }
  function play(){
    if(!frames.length||!order.length)return;
    stopPlayback();
    if(!draw())return;
    playTimer=setInterval(()=>{position=(position+1)%order.length;draw();},delay());
    text("send","show",frames.length,size(chosen?.size??0));
    controls();
  }
  function resetPlayback(){
    sendEpoch++;pendingSend=false;stopPlayback();frames=[];order=[];position=0;
    $("file-qr-box").hidden=true;$("file-frame").textContent="";$("file-loop-estimate").textContent="";$("file-repeat-list").value="";
    controls();
  }
  function pickText(){
    $("file-choice").textContent=chosen?t("chosen",chosen.name,size(chosen.size)):t("choose");
  }
  $("file-source").addEventListener("change",()=>{
    chosen=$("file-source").files?.[0]??null;resetPlayback();pickText();
    if(!q)text("send","unavailable");
    else if(chosen&&chosen.size>cap)text("send","large");
    else {$("file-send-status").textContent="";delete status.send;}
  });
  $("file-show").addEventListener("click",async()=>{
    if(!q||!chosen||pendingSend)return;
    if(chosen.size>cap){text("send","large");return;}
    resetPlayback();
    const at=++sendEpoch, selected=chosen;
    pendingSend=true;controls();text("send","preparing");
    try{
      const bytes=new Uint8Array(await selected.arrayBuffer());
      const encoded=await q.encodeFile({name:selected.name,bytes},{chunkBytes:384});
      if(at!==sendEpoch)return;
      if(!Array.isArray(encoded)||!encoded.length)throw new Error("empty sequence");
      frames=encoded;order=Array.from({length:frames.length},(_,i)=>i);position=0;
      $("file-qr-box").hidden=false;$("file-jump").max=String(frames.length);
      play();
    }catch{if(at===sendEpoch)text("send","sendError");}
    finally{if(at===sendEpoch){pendingSend=false;controls();}}
  });
  $("file-pause").addEventListener("click",()=>stopPlayback(true));
  $("file-resume").addEventListener("click",play);
  $("file-rate").addEventListener("change",()=>{if(playTimer!==null)play();else if(frames.length)draw();});
  function subset(s){
    const result=new Set();
    if(!s.trim())return [];
    for(const part of s.split(",")){
      const r=/^\s*(\d{1,6})(?:\s*[-–]\s*(\d{1,6}))?\s*$/.exec(part);
      if(!r)return [];
      const start=Number(r[1]),end=Number(r[2]??r[1]);
      if(start<1||end<start||end>frames.length)return [];
      for(let n=start;n<=end;n++)result.add(n-1);
    }
    return [...result];
  }
  $("file-jump-go").addEventListener("click",()=>{
    const target=Number($("file-jump").value)-1;
    if(!Number.isInteger(target)||target<0||target>=frames.length){text("send","selectError");return;}
    stopPlayback(true);
    if(!order.includes(target))order=Array.from({length:frames.length},(_,i)=>i);
    position=order.indexOf(target);draw();
  });
  $("file-repeat").addEventListener("click",()=>{
    const next=subset($("file-repeat-list").value);
    if(!next.length){text("send","selectError");return;}
    order=next;position=0;play();
  });
  $("file-repeat-all").addEventListener("click",()=>{
    order=Array.from({length:frames.length},(_,i)=>i);position=0;play();
  });

  let incoming=null, completed=null, rxEpoch=0, verifying=false, camera=null, cameraEpoch=0, scanTimer=null;
  function ranges(){
    if(!incoming||completed)return "";
    const ranges=[];
    const positions=incoming.parts;
    let i=0;
    while(i<incoming.total&&ranges.length<12){
      if(positions.has(i)){i++;continue;}
      const start=i;while(i<incoming.total&&!positions.has(i))i++;
      ranges.push(start+1===i?String(i):(start+1)+"–"+i);
    }
    return ranges.join(", ")+(i<incoming.total?" …":"");
  }
  function showReceive(){
    $("file-progress").max=incoming?.total??1;
    $("file-progress").value=incoming?.parts.size??0;
    const left=incoming?incoming.total-incoming.parts.size:0;
    $("file-missing").textContent=left?t("missing",left,ranges()):"";
    $("file-result").textContent=completed?t("chosen",completed.name,size(completed.bytes.byteLength)):"";
    $("file-save").disabled=!completed;
    $("file-reset").disabled=!incoming&&!completed;
    $("file-camera").disabled=!q||Boolean(camera)||Boolean(completed);
    $("file-stop-camera").disabled=!camera;
    $("file-images-button").disabled=!q||Boolean(completed);
  }
  function resetReceive(ask=true){
    if(ask&&(incoming||completed)&&!confirm(t("confirm")))return;
    rxEpoch++;incoming=null;completed=null;verifying=false;
    showReceive();text("receive",q?"idle":"unavailable");
  }
  function stopCamera(show=false){
    cameraEpoch++;clearInterval(scanTimer);scanTimer=null;
    if(camera){for(const track of camera.getTracks())track.stop();camera=null;}
    $("file-camera-preview").srcObject=null;$("file-camera-preview").hidden=true;
    showReceive();if(show)text("receive","cameraStopped");
  }
  function identity(p){return [p.transferId,p.hash,p.stride,p.length,p.total].join("|");}
  async function receive(frame){
    if(!q||!frame||completed||verifying)return false;
    let p;
    try{p=q.parseFrame(frame);}catch{text("receive","badFrame");return false;}
    const sig=identity(p);
    if(!incoming)incoming={sig,total:p.total,parts:new Map()};
    if(sig!==incoming.sig){text("receive","wrongTransfer");return false;}
    if(incoming.parts.has(p.index)){
      if(incoming.parts.get(p.index)!==frame)text("receive","badFrame");
      return true;
    }
    incoming.parts.set(p.index,frame);showReceive();
    if(incoming.parts.size!==incoming.total){
      text("receive","rx",incoming.parts.size,incoming.total);
      return true;
    }
    const at=rxEpoch, expected=incoming;
    verifying=true;text("receive","checking");
    try{
      const result=await q.assemble([...expected.parts.values()]);
      if(at!==rxEpoch)return false;
      if(!result||!(result.bytes instanceof Uint8Array)||result.bytes.byteLength>cap||typeof result.name!=="string"||!result.name)throw new Error("invalid completion");
      completed=result;
      expected.parts.clear();
      // Retain the verified frame count, but discard the encoded QR strings.
      incoming={...expected,parts:{size:expected.total}};
      stopCamera();showReceive();text("receive","done");
      return true;
    }catch{
      if(at===rxEpoch){incoming=null;showReceive();text("receive","verifyError");}
      return false;
    }finally{if(at===rxEpoch)verifying=false;}
  }
  function capture(source,w,h){
    if(!q||!w||!h)return null;
    const canvas=$("file-capture"),scale=Math.min(1,1280/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)return null;
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    return q.scan(ctx.getImageData(0,0,canvas.width,canvas.height));
  }
  $("file-camera").addEventListener("click",async()=>{
    if(!q||completed)return;
    stopCamera();
    const at=++cameraEpoch;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
      if(at!==cameraEpoch){stream.getTracks().forEach(track=>track.stop());return;}
      const video=$("file-camera-preview");camera=stream;video.srcObject=stream;video.hidden=false;showReceive();
      await video.play();
      if(at!==cameraEpoch)return;
      scanTimer=setInterval(()=>{try{const frame=capture(video,video.videoWidth,video.videoHeight);if(frame)receive(frame);}catch{}},150);
      text("receive","cameraRunning");
    }catch{if(at===cameraEpoch){stopCamera();text("receive","cameraDenied");}}
  });
  $("file-stop-camera").addEventListener("click",()=>stopCamera(true));
  $("file-reset").addEventListener("click",()=>resetReceive(true));
  $("file-images-button").addEventListener("click",()=>$("file-images").click());
  $("file-images").addEventListener("change",async()=>{
    const selected=Array.from($("file-images").files??[]);$("file-images").value="";
    if(!q||completed)return;
    let found=false;
    const at=rxEpoch;
    for(const f of selected){
      if(at!==rxEpoch||completed)break;
      if(f.size>16*1024*1024)continue;
      let bitmap=null;
      try{
        bitmap=await createImageBitmap(f);
        if(at!==rxEpoch||completed)break;
        const frame=capture(bitmap,bitmap.width,bitmap.height);
        if(frame){found=true;await receive(frame);}
      }catch{}finally{bitmap?.close();}
    }
    if(!found&&at===rxEpoch&&!completed)text("receive","noImage");
  });
  $("file-save").addEventListener("click",()=>{
    if(!completed)return;
    // Never use the file type to render or navigate. The user chooses when to save.
    const url=URL.createObjectURL(new Blob([completed.bytes],{type:"application/octet-stream"}));
    const a=document.createElement("a");
    a.href=url;a.download=completed.name;a.rel="noopener noreferrer";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
    text("receive","saved");
  });
  function title(){document.title=t($("file-view").hidden?"civic":"title");}
  function view(mode){
    const civic=mode==="civic";
    $("file-view").hidden=civic;$("civic-view").hidden=!civic;
    $("file-tab").setAttribute("aria-pressed",String(!civic));
    $("civic-tab").setAttribute("aria-pressed",String(civic));
    if(civic){stopCamera();if(pendingSend)resetPlayback();else if(playTimer!==null)stopPlayback(true);}
    else {$("stop-camera").click();$("pause").click();}
    title();
  }
  $("file-tab").addEventListener("click",()=>view("file"));
  $("civic-tab").addEventListener("click",()=>view("civic"));
  $("language").addEventListener("change",()=>{
    title();pickText();showReceive();if(frames.length)draw();
    for(const [which,data] of Object.entries(status))text(which,data.key,...data.params);
  });
  addEventListener("pagehide",()=>{stopPlayback();stopCamera();});
  pickText();controls();showReceive();text("receive",q?"idle":"unavailable");
  if(!q)text("send","unavailable");
  title();
})();
