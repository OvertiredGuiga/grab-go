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
      sample:"Static test QR. Point the receiving camera at it.",pasteInvalid:"Paste the entire Grabby Go QR text, starting with GGF1|.",pasteBusy:"Wait for the current file check to finish.",selectError:"Enter available frame numbers, for example 1, 4–7.",idle:"Waiting for a Grabby Go file QR.",cameraDenied:"Camera unavailable. Allow access or use Read QR image. If a local HTML file is blocked, open the prepared HTTPS app.",
      cameraRunning:"Camera on. Aim it at the sender’s screen.",cameraStopped:"Camera stopped. Received frames remain here.",noImage:"No valid Grabby Go file QR found in the selected image.",
      wrongTransfer:"This is a different transfer. Finish the current one or reset the receiver.",badFrame:"Frame rejected. Keep scanning for a clean repeat.",rx:(n,t)=>n+" / "+t+" frames received.",
      missing:(n,items)=>"Missing "+n+" · "+items,checking:"All frames received. Checking file integrity…",verifyError:"The file did not pass the integrity check. Restart scanning; nothing was saved.",
      done:"File verified. Select Save file to download it.",saved:"Download requested. Grabby Go did not open the file.",confirm:"Clear this transfer and the received frames?"
    },
    "pt-BR":{
      title:"Grabby Go · Transferir arquivos",civic:"Grabby Go · Demonstração cívica",unavailable:"Os QR não estão disponíveis neste navegador.",choose:"Escolha um arquivo para começar.",
      large:"Este arquivo ultrapassa o limite de 2 MiB.",chosen:(n,s)=>n+" · "+s,preparing:"Preparando os quadros QR…",sendError:"Não foi possível preparar os QR do arquivo.",
      show:(n,s)=>"Exibindo "+n+" quadros QR. Eles se repetem até você pausar. Tamanho do arquivo: "+s+".",paused:"Reprodução dos QR pausada.",frame:(i,n,at,total)=>"Quadro "+i+" / "+n+" · posição na sequência "+at+" / "+total,estimate:(n)=>"Uma repetição neste ajuste: cerca de "+n+" (não é o tempo de transferência).",
      sample:"QR de teste fixo. Aponte a câmera do receptor para ele.",pasteInvalid:"Cole o texto inteiro do QR do Grabby Go, começando com GGF1|.",pasteBusy:"Aguarde a verificação do arquivo atual.",selectError:"Digite números de quadros disponíveis, por exemplo: 1, 4–7.",idle:"Aguardando um QR de arquivo do Grabby Go.",cameraDenied:"Câmera indisponível. Permita o acesso ou use Ler imagem de QR. Se o HTML local estiver bloqueado, abra o app HTTPS preparado.",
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
  let chosen=null, pendingSend=false, sendEpoch=0, frames=[], order=[], position=0, playTimer=null, manual=false, sample=false;
  const delay=()=>Number($("file-rate").value)||850;
  function controls(){
    $("file-show").disabled=!q||!chosen||chosen.size>cap||pendingSend;
    $("file-test").disabled=!q||pendingSend;
    $("file-prev").disabled=order.length<2;
    $("file-next").disabled=order.length<2;
    $("file-pause").disabled=!frames.length||playTimer===null;
    $("file-resume").disabled=!frames.length||playTimer!==null||manual||sample;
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
    $("file-loop-estimate").textContent=manual||sample?"":t("estimate",minutes?minutes+" min "+(seconds%60)+" s":seconds+" s");
    return true;
  }
  function play(){
    if(!frames.length||!order.length)return;
    stopPlayback();
    if(!draw())return;
    if(manual||sample){text("send",sample?"sample":"paused");controls();return;}
    playTimer=setInterval(()=>{position=(position+1)%order.length;draw();},delay());
    text("send","show",frames.length,size(chosen?.size??0));
    controls();
  }
  function resetPlayback(){
    sendEpoch++;pendingSend=false;stopPlayback();frames=[];order=[];position=0;manual=false;sample=false;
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
  async function prepare(test=false){
    if(!q||(!test&&!chosen)||pendingSend)return;
    if(!test&&chosen.size>cap){text("send","large");return;}
    resetPlayback();
    const at=++sendEpoch, selected=chosen, mode=$("file-send-mode").value;
    sample=test;manual=mode==="manual";pendingSend=true;
    $("file-rate").value=mode==="fast"?"420":"850";
    controls();text("send","preparing");
    try{
      const bytes=test?new TextEncoder().encode("Grabby Go camera test.\n"):new Uint8Array(await selected.arrayBuffer());
      const encoded=await q.encodeFile({name:test?"grabby-camera-test.txt":selected.name,bytes},{chunkBytes:mode==="fast"&&!test?384:224});
      if(at!==sendEpoch)return;
      if(!Array.isArray(encoded)||!encoded.length)throw new Error("empty sequence");
      frames=encoded;order=Array.from({length:frames.length},(_,i)=>i);position=0;
      $("file-qr-box").hidden=false;$("file-jump").max=String(frames.length);
      play();
    }catch{if(at===sendEpoch)text("send","sendError");}
    finally{if(at===sendEpoch){pendingSend=false;controls();}}
  }
  $("file-show").addEventListener("click",()=>prepare());
  $("file-test").addEventListener("click",()=>prepare(true));
  function step(n){
    if(order.length<2)return;
    stopPlayback(true);position=(position+order.length+n)%order.length;draw();
  }
  $("file-prev").addEventListener("click",()=>step(-1));
  $("file-next").addEventListener("click",()=>step(1));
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
    $("file-camera").disabled=!q||cameraWaiting||Boolean(camera)||Boolean(completed);
    $("file-stop-camera").disabled=!camera;
    $("file-images-button").disabled=!q||Boolean(completed);
    $("file-paste-add").disabled=!q||Boolean(completed);
  }
  function resetReceive(ask=true){
    if(ask&&(incoming||completed)&&!confirm(t("confirm")))return;
    rxEpoch++;incoming=null;completed=null;verifying=false;
    $("file-paste").value="";
    showReceive();text("receive",q?"idle":"unavailable");
  }
  function stopCamera(show=false){
    cameraWaiting=false;cameraEpoch++;clearInterval(scanTimer);scanTimer=null;
    if(camera){for(const track of camera.getTracks())track.stop();camera=null;}
    $("file-camera-preview").srcObject=null;$("file-camera-preview").hidden=true;
    showReceive();if(show)text("receive","cameraStopped");
    cameraHint();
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
  function captureData(source,w,h,mode="full"){
    if(!q||!w||!h||!Number.isFinite(w)||!Number.isFinite(h))return null;
    const centered=mode!=="full";
    const side=Math.floor(Math.min(w,h)*(mode==="center"?0.72:0.94));
    const sw=centered?side:w, sh=centered?side:h;
    if(sw<21||sh<21)return null;
    const sx=centered?Math.floor((w-sw)/2):0, sy=centered?Math.floor((h-sh)/2):0;
    const edge=mode==="full"?1280:976;
    const scale=Math.min(1,edge/Math.max(sw,sh),Math.sqrt(1050000/(sw*sh)));
    const dw=Math.max(21,Math.floor(sw*scale)), dh=Math.max(21,Math.floor(sh*scale));
    const canvas=$("file-capture");
    if(canvas.width!==dw)canvas.width=dw;
    if(canvas.height!==dh)canvas.height=dh;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)return null;
    ctx.drawImage(source,sx,sy,sw,sh,0,0,dw,dh);
    return ctx.getImageData(0,0,dw,dh);
  }
  // Existing QR-image handler keeps compatibility; no crop required for a QR image.
  function capture(source,w,h){
    const image=captureData(source,w,h);
    return image?q.scan(image):null;
  }
  let cameraHintState=null;
  function hintCopy(key,w,h){
    const dim=w&&h?w+"×"+h+" · ":"";
    const phrases={
      en:{
        opening:"Opening the camera…",
        waiting:"Waiting for live video. If the preview stays black, stop and start the camera again.",
        searching:dim+"Scanning. Center one large QR, move closer, and pause the sender if needed.",
        found:dim+"A file QR was detected. Keep the screen steady or retry the missing frames.",
        civic:"This is a civic-demo QR. Switch to Civic demo or show a file-transfer QR.",
        other:"A QR was detected, but it is not a Grabby Go file QR.",
        invalid:"A file QR was detected but could not be read cleanly. Move closer, reduce reflections, or pause on one frame.",
        blocked:"Camera blocked or unavailable. Check the browser and system permissions, or use Read QR image.",
        issue:"Live scanning could not read this video frame. Try stopping and restarting the camera."
      },
      "pt-BR":{
        opening:"Abrindo a câmera…",
        waiting:"Aguardando vídeo da câmera. Se a prévia continuar preta, pare e inicie a câmera de novo.",
        searching:dim+"Buscando QR. Centralize um QR grande, aproxime e pause o emissor se precisar.",
        found:dim+"QR de arquivo detectado. Mantenha a tela firme ou repita os quadros faltantes.",
        civic:"Este QR é da demonstração cívica. Troque para Demonstração cívica ou mostre um QR de arquivo.",
        other:"Houve leitura de um QR, mas ele não é um QR de arquivo do Grabby Go.",
        invalid:"Um QR de arquivo foi detectado, mas a leitura falhou. Aproxime, reduza reflexos ou pause em um quadro.",
        blocked:"Câmera bloqueada ou indisponível. Confira as permissões ou use Ler imagem de QR.",
        issue:"A leitura ao vivo não conseguiu processar este quadro. Tente parar e reiniciar a câmera."
      }
    };
    return phrases[lang()][key];
  }
  function cameraHint(key=null,w=0,h=0){
    const node=$("file-camera-diagnostic");
    cameraHintState=key?{key,w,h}:null;
    if(!node)return;
    node.hidden=!key;
    if(key){
      const message=hintCopy(key,w,h);
      if(node.textContent!==message)node.textContent=message;
    }
  }
  $("language").addEventListener("change",()=>{if(cameraHintState)cameraHint(cameraHintState.key,cameraHintState.w,cameraHintState.h);});
  function inspectCameraText(value){
    if(typeof value!=="string"||!value)return {kind:"none"};
    if(value.startsWith("CR1|"))return {kind:"civic"};
    if(!value.startsWith("GGF1|"))return {kind:"other"};
    try{q.parseFrame(value);return {kind:"found",frame:value};}
    catch{return {kind:"invalid"};}
  }
  async function detectNative(detector,image){
    let timeout;
    try{
      const matches=await Promise.race([
        detector.detect(image),
        new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error("detector timeout")),160);})
      ]);
      let found={kind:"none"};
      for(const candidate of Array.isArray(matches)?matches:[]){
        const checked=inspectCameraText(candidate?.rawValue);
        if(checked.frame)return checked;
        if(checked.kind==="invalid"||found.kind==="none")found=checked;
      }
      return found;
    }finally{clearTimeout(timeout);}
  }
  function fallbackDecode(image,tryInverted){
    if(typeof globalThis.jsQR==="function"){
      const found=globalThis.jsQR(image.data,image.width,image.height,{inversionAttempts:tryInverted?"attemptBoth":"dontInvert"});
      return inspectCameraText(found?.data);
    }
    const frame=q.scan(image);
    return frame?{kind:"found",frame}:{kind:"none"};
  }

  let cameraWaiting=false;
  $("file-camera").addEventListener("click",async()=>{
    if(!q||completed||camera||cameraWaiting)return;
    stopCamera();
    const at=++cameraEpoch;
    cameraWaiting=true;$("file-camera").disabled=true;
    cameraHint("opening");
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error("camera unavailable");
      const stream=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}
      });
      if(at!==cameraEpoch){stream.getTracks().forEach(track=>track.stop());return;}
      cameraWaiting=false;
      const video=$("file-camera-preview");
      video.muted=true;video.playsInline=true;
      camera=stream;video.srcObject=stream;video.hidden=false;showReceive();
      text("receive","cameraRunning");
      cameraHint("waiting");
      // Never hold the scan startup on a slow or delayed play() promise.
      Promise.resolve().then(()=>video.play()).catch(()=>{if(at===cameraEpoch)cameraHint("waiting");});
      let nativeDetector=null;
      try{
        if(typeof globalThis.BarcodeDetector==="function")nativeDetector=new globalThis.BarcodeDetector({formats:["qr_code"]});
      }catch{}
      let busy=false,step=0,serial=0,lastHint=0;
      const crops=["center","wide","full","center","full"];
      scanTimer=setInterval(async()=>{
        if(busy||at!==cameraEpoch||completed)return;
        const w=video.videoWidth,h=video.videoHeight;
        if(!w||!h||video.readyState<2){cameraHint("waiting");return;}
        busy=true;
        try{
          const mode=crops[step++%crops.length];
          const image=captureData(video,w,h,mode);
          if(!image)return;
          let decoded={kind:"none"};
          if(nativeDetector){
            try{decoded=await detectNative(nativeDetector,image);}
            catch{nativeDetector=null;}
          }
          if(at!==cameraEpoch)return;
          if(!decoded.frame){
            const fallback=fallbackDecode(image,step%6===0);
            if(fallback.kind!=="none")decoded=fallback;
          }
          if(decoded.frame){
            serial++;
            cameraHint("found",w,h);
            if(at===cameraEpoch)void receive(decoded.frame);
            lastHint=Date.now();
          }else if(decoded.kind!=="none"){
            cameraHint(decoded.kind,w,h);
            lastHint=Date.now();
          }else if(Date.now()-lastHint>(serial?2200:750)){
            cameraHint("searching",w,h);
            lastHint=Date.now();
          }
        }catch{
          if(at===cameraEpoch&&Date.now()-lastHint>1200){cameraHint("issue");lastHint=Date.now();}
        }finally{busy=false;}
      },125);
    }catch{
      if(at===cameraEpoch){stopCamera();text("receive","cameraDenied");cameraHint("blocked");}
    }finally{if(at===cameraEpoch){cameraWaiting=false;showReceive();}}
  });
  $("file-stop-camera").addEventListener("click",()=>stopCamera(true));
  $("file-reset").addEventListener("click",()=>resetReceive(true));
  $("file-paste-add").addEventListener("click",async()=>{
    const field=$("file-paste"), code=field.value.trim();
    if(completed||!q)return;
    if(verifying){text("receive","pasteBusy");return;}
    try{q.parseFrame(code);}catch{text("receive","pasteInvalid");return;}
    if(await receive(code)&&field.value.trim()===code)field.value="";
  });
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
