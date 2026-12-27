"use strict";
(() => {
  // Условные площади зон в десятых долях квадратного метра.
  // В единственной жилой комнате на 42 м² место для сна отделено рейками.
  // Две спальни на 92 м² объединены в одном шаге с переключателем.
  const layouts = {
    42:{ hall:42, living:126, bedroom:93, bath:41, kitchen:88, balcony:30 },
    64:{ hall:64, living:198, bedroom:146, bath:52, kitchen:135, balcony:45 },
    92:{ hall:96, living:260, bedroom:176, guest:108, bath:70, kitchen:152, balcony:58 }
  };
  Object.entries(layouts).forEach(([area,table]) => {
    if (Object.values(table).reduce((a,b)=>a+b,0) !== Number(area)*10)
      throw new Error("Проверьте сумму площадей для квартиры "+area+" м².");
  });
  const sequence=["door","hall","living","bedroom","bath","kitchen","balcony","plan"];
  const text={
    door:["У входа","Front door"], hall:["Прихожая","Entrance hall"], living:["Гостиная","Living room"],
    bedroom:["Спальня","Bedroom"], niche:["Спальная зона","Sleeping area"], bedrooms:["Спальни","Bedrooms"],
    main:["Основная","Main"], guest:["Гостевая","Guest room"], bath:["Ванная","Bathroom"],
    kitchen:["Кухня","Kitchen"], balcony:["Балкон","Balcony"], plan:["Вид сверху","Overview"],
    enlarged:["Развернуть вид сверху","Enlarge overview"], collapse:["Свернуть вид сверху","Close enlarged view"],
    open:["Открыть дверь","Open door"], audio:["Звук камина","Fireplace"], off:["Выключить звук камина","Mute the fireplace"], on:["Включить звук камина","Play fireplace sounds"],
    badFile:["Не удалось включить звук. Проверьте громкость и наличие MP3 в папке тура.","Cannot play fireplace audio. Check sound settings and the MP3 in the tour folder."],
    toFloor:["Назад к этажу","Back to floor"], close:["Закрыть","Close"], nav:["Навигация по квартире","Apartment navigation"],
    more:["Дальше","Next"], start:["Сначала","Restart"], prev:["Назад","Previous"], apartment:["Квартира","Apartment"],
    floor:["Этаж","Floor"], roomLabel:["Комната","Room"], area:["м²","m²"], note:["Площади комнат условные","Room sizes are illustrative"],
    demo:["Демо-планировка. Площади комнат условные.","Illustrative layout and room sizes."],
    scroll:["Листайте колёсиком или стрелками","Use the wheel or arrow keys"],
    swipe:["Проведите вверх, чтобы продолжить","Swipe up to continue"],
    wait:["Загружаем интерьер…","Loading the interior…"],retry:["Повторить","Retry"],
    fail:["Проверьте файлы тура в папке assets/tour.","Check the tour images in assets/tour."]
  };
  const root=document.querySelector("#tour");
  const el=sel=>root.querySelector(sel);
  const scene=el(".t-camera"), curtain=el(".t-doorway"), leaf=el(".t-leaf");
  const plan=el(".t-plan"), panel=el("#t-card"), dots=el(".t-dots");
  const audio=el("#t-fire"), audioButton=el(".t-audio"), options=el(".t-media-options");
  const embedded=window.APARTMENT_ASSETS || {};
  const images=new Map();
  const file=name=>embedded[name] || "./assets/tour/"+name+".webp";
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch=()=>matchMedia("(pointer:coarse)").matches;
  const pos={hall:[50,48],living:[61,48],bedroom:[69,55],guest:[54,51],bath:[44,51],kitchen:[59,47],balcony:[48,53]};
  const round=n=>String(n).padStart(2,"0");
  const icon=n=>'<svg class="ico" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
  let en=0, flat, layout, floorBack, index=0, currentKey="door", moving=false, ticket=0;
  let autoTimer,waitTimer,touchStart=null,wheelSum=0,lastWheel=0,blockUntil=0,queued=null;
  const t=k=>text[k][en];
  const area=n=>new Intl.NumberFormat(en?"en-US":"ru-RU",{maximumFractionDigits:1}).format(n/10)+" "+t("area");
  const paired=()=>!!layout.guest;
  const sceneName=k=>k==="bedroom" ? t(paired()?"bedrooms":flat.area===42?"niche":"bedroom") : t(k);
  const amount=k=>layout[k]+(k==="bedroom"?(layout.guest||0):0);

  const narrow=matchMedia("(max-aspect-ratio: 4/5)");
  const phoneShots=["hall","living","bedroom","bath","kitchen"];
  function imageFor(key){
    if(narrow.matches && phoneShots.includes(key)) key+="-p";
    if(images.has(key)) return images.get(key);
    const img=new Image();
    img.decoding="async";img.alt="";img.draggable=false;
    const complete=new Promise((resolve,reject)=>{
      img.onload=async()=>{try{await img.decode()}catch{} resolve(img)};
      img.onerror=()=>{images.delete(key);reject(new Error("Missing image "+key))};
    });
    img.src=file(key);
    images.set(key,complete);
    return complete;
  }
  function prefetch(n){
    if (n<0 || n>=sequence.length) return;
    const key=sequence[n];
    imageFor(key==="plan"?"plan"+flat.area:key).catch(()=>{});
  }
  function photo(key,img){
    const pic=img.cloneNode();
    pic.className="t-shot";
    pic.style.setProperty("--x",pos[key][0]+"%");
    pic.style.setProperty("--y",pos[key][1]+"%");
    return pic;
  }
  narrow.addEventListener("change",async()=>{
    if(!root.open || index===7) return;
    const key=index===0?"hall":currentKey, id=ticket;
    if(!phoneShots.includes(key))return;
    try {
      const pic=await imageFor(key);
      if(id===ticket && scene.lastElementChild)scene.lastElementChild.src=pic.src;
    }catch{}
  });
  function animate(node,frames,duration,delay=0,easing="cubic-bezier(.36,.03,.18,1)"){
    if(reduced() || !node.animate) return Promise.resolve();
    return node.animate(frames,{duration,delay,easing,fill:"both"}).finished.catch(()=>{});
  }
  const cancel=node=>node.getAnimations().forEach(a=>a.cancel());
  function closeLarge(){
    plan.classList.remove("large");
    el(".t-plan-image").setAttribute("aria-label",t("enlarged"));
    el(".t-exit").setAttribute("aria-label",t("toFloor"));
    el(".t-foot").inert=false;
  }
  function zoomPlan(){
    if(plan.hidden) return;
    if(plan.classList.contains("large")) return closeLarge();
    plan.classList.add("large");
    el(".t-plan-image").setAttribute("aria-label",t("collapse"));
    el(".t-exit").setAttribute("aria-label",t("collapse"));
    el(".t-foot").inert=true;
  }
  function summary(){
    const total=Object.values(layout).reduce((x,y)=>x+y,0);
    const lines=Object.entries(layout).map(([k,a])=>
      '<button class="t-roomline" data-visit="'+k+'"><span>'+
      (k==="bedroom" && paired()?t("bedroom"):sceneName(k))+'</span><span>'+area(a)+'</span>'+icon("arrow")+'</button>').join("");
    return '<p class="t-meter">'+t("apartment")+' '+flat.id+'</p><div class="t-title"><h2 id="tour-name">'+t("plan")+'</h2><b>'+area(total)+'</b></div>'+
      lines+'<p class="t-note">'+t("demo")+'</p>';
  }
  function caption(n,key){
    if(n===0) return '<button class="t-knock" id="tour-name">'+t("open")+icon("arrow")+'</button>';
    if(n===7) return "";
    const name=sequence[n], split=name==="bedroom" && paired();
    const sub=split?'<div class="t-extras">'+["bedroom","guest"].map(k=>
      '<button class="t-switch" aria-pressed="'+(k===key)+'" data-visit="'+k+'">'+t(k==="bedroom"?"main":"guest")+' · '+area(layout[k])+'</button>'
    ).join("")+'</div>':"";
    return '<div class="t-info"><div class="t-meter">'+round(n)+' / 06</div>'+
      '<div class="t-title"><h2 id="tour-name">'+sceneName(name)+'</h2><b>'+area(amount(name))+'</b></div>'+sub+
      (n===1?'<p class="t-note">'+t(touch()?"swipe":"scroll")+'</p>':"")+'</div>';
  }
  function controls(n,key){
    index=n;currentKey=key;
    const isPlan=n===7;
    root.dataset.scene=sequence[n];
    root.dataset.photo=key;
    panel.hidden=isPlan;plan.hidden=!isPlan;
    el(".t-plan-data").innerHTML=isPlan?summary():"";
    panel.innerHTML=caption(n,key);
    cancel(panel);
    if(!isPlan) animate(panel,[{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"none"}],360);
    [...dots.children].forEach((btn,i)=>{
      if(i===n) btn.setAttribute("aria-current","step");
      else btn.removeAttribute("aria-current");
    });
    el(".t-prev").disabled=n===0;
    const next=isPlan?t("start"):sceneName(sequence[n+1]);
    el(".t-next span").textContent=next;
    el(".t-next").setAttribute("aria-label",next);
    el(".t-next .round").innerHTML=isPlan?'<svg class="ico" viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg>':icon("arrow");
  }

  // Дверь вращается вокруг левого косяка. Проём и прихожая — два независимых слоя.
  async function enter(id){
    const l=scene.firstElementChild;
    cancel(panel);
    const wall=animate(curtain,[
      {transform:"scale(1)",opacity:1},
      {offset:.33,transform:"scale(1.05)",opacity:1},
      {offset:.84,transform:"scale(3.75)",opacity:1},
      {transform:"scale(4.5)",opacity:0}
    ],1870,0,"cubic-bezier(.56,0,.24,1)");
    const swing=animate(leaf,[
      {transform:"rotateY(0deg)",filter:"brightness(1)"},
      {transform:"rotateY(-104deg)",filter:"brightness(.45)"}
    ],1330,0,"cubic-bezier(.4,.02,.22,1)");
    const through=animate(l,[{transform:"scale(.92)",filter:"brightness(.53)"},{transform:"scale(1)",filter:"brightness(1)"}],1870);
    animate(panel,[{opacity:1},{opacity:0}],260);
    await Promise.all([wall,swing,through]);
    if(id!==ticket) return;
    curtain.hidden=true;
    cancel(leaf);cancel(curtain);cancel(l);
    controls(1,"hall");
  }
  function showDoor(hall,door){
    cancel(curtain);cancel(leaf);
    scene.replaceChildren(photo("hall",hall));
    curtain.style.setProperty("--door-image",'url("'+door.src+'")');
    curtain.hidden=false;
    controls(0,"door");
  }
  async function change(n,key,img,id){
    const forward=n>=index;
    const from=scene.lastElementChild;
    const wasPlan=index===7;
    const goingToPlan=n===7;
    if(goingToPlan){
      el(".t-plan-image img").src=img.src;
      el(".t-plan-image img").alt=t("plan")+" · "+area(flat.area*10);
      controls(n,key);
      cancel(plan);
      await animate(plan,[{opacity:0,transform:"scale(1.14)"},{opacity:1,transform:"none"}],840);
      if(id===ticket){scene.replaceChildren();curtain.hidden=true;cancel(plan)}
      return;
    }
    const pic=photo(key,img);
    scene.appendChild(pic);
    if(wasPlan){
      await animate(plan,[{opacity:1,transform:"scale(1)"},{opacity:0,transform:"scale(1.12)"}],460);
      if(id!==ticket) return;
      cancel(plan);
    }
    if(!curtain.hidden){curtain.hidden=true}
    controls(n,key);
    const zoomOut=forward ? "scale(1.23)" : "scale(.98)";
    const items=[];
    if(from){
      items.push(animate(from,[{transform:"scale(1)"},{transform:zoomOut}],850));
    }
    items.push(animate(pic,[
      {opacity:wasPlan?1:0,transform:forward?"scale(1.075)":"scale(1.19)"},
      {offset:.68,opacity:1,transform:"scale(1.012)"},
      {opacity:1,transform:"scale(1)"}
    ],950,0,"cubic-bezier(.32,.08,.19,1)"));
    await Promise.all(items);
    if(id===ticket){from?.remove();cancel(pic)}
  }
  function busy(value){
    clearTimeout(waitTimer);
    const text=el(".t-load");text.hidden=true;
    if(value) waitTimer=setTimeout(()=>{text.textContent=t("wait");text.hidden=false},360);
  }
  async function go(n,alternate,initial=false){
    if(!root.open || n<0 || n>=sequence.length) return;
    const key=alternate==="guest" && n===3 && paired()?"guest":sequence[n];
    clearTimeout(autoTimer);
    if(moving){queued={n,key};return}
    if(!initial && n===index && key===currentKey) return;
    const id=++ticket;
    moving=true;queued=null;busy(true);
    closeLarge();
    try{
      if(n===0){
        const [hall,door]=await Promise.all([imageFor("hall"),imageFor("door")]);
        if(id!==ticket) return;
        busy(false);showDoor(hall,door);
        if(initial && !reduced()) autoTimer=setTimeout(()=>go(1),1250);
      }else if(n===1 && index===0 && scene.firstElementChild && !curtain.hidden){
        busy(false);
        await enter(id);
      }else{
        const img=await imageFor(n===7?"plan"+flat.area:key);
        if(id!==ticket) return;
        busy(false);
        await change(n,key,img,id);
      }
      if(id!==ticket) return;
      prefetch(n+1);
      if(n===3 && paired()) imageFor("guest").catch(()=>{});
    }catch(error){
      if(id!==ticket) return;
      busy(false);
      const message=el(".t-load");
      message.hidden=false;
      message.innerHTML=t("fail")+' <button>'+t("retry")+'</button>';
      message.querySelector("button").onclick=()=>go(n,alternate,true);
      console.warn(error);
    }finally{
      if(id===ticket){
        moving=false;
        if(queued){const next=queued;queued=null;go(next.n,next.key)}
      }
    }
  }
  const step=dir=>{
    if(moving) return;
    if(plan.classList.contains("large")) { closeLarge();return }
    go(index+dir);
  };
  root.addEventListener("wheel",e=>{
    if(e.ctrlKey||!root.open) return;
    e.preventDefault();
    const now=performance.now(),delta=(Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX)*(e.deltaMode===1?18:e.deltaMode===2?120:1);
    const gap=now-lastWheel;
    if(gap>170 || delta*wheelSum<0) wheelSum=0;
    lastWheel=now;
    if(moving || now<blockUntil || (gap<100 && Math.abs(delta)<3)) return;
    wheelSum+=delta;
    if(Math.abs(wheelSum)<27) return;
    step(Math.sign(wheelSum));wheelSum=0;blockUntil=now+750;
  },{passive:false});
  root.addEventListener("touchstart",e=>{
    touchStart=e.touches.length===1 && !e.target.closest("button,.t-media-options")?e.touches[0]:null;
  },{passive:true});
  root.addEventListener("touchcancel",()=>{touchStart=null});
  root.addEventListener("touchend",e=>{
    const start=touchStart; touchStart=null;
    if(!start||e.touches.length) return;
    const x=start.clientX-e.changedTouches[0].clientX,y=start.clientY-e.changedTouches[0].clientY;
    if(Math.max(Math.abs(x),Math.abs(y))>36) step(Math.sign(Math.abs(y)>=Math.abs(x)?y:x));
  },{passive:true});
  root.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return;
    if(["ArrowDown","ArrowRight","PageDown","ArrowUp","ArrowLeft","PageUp","Home","End"].includes(e.key)) {
      e.preventDefault();e.stopPropagation();
      if(e.key==="Home") go(0);
      else if(e.key==="End") go(7);
      else step(["ArrowDown","ArrowRight","PageDown"].includes(e.key)?1:-1);
    }
  });
  root.addEventListener("click",e=>{
    const btn=e.target.closest("button");
    if(!btn) {if(index===0&&!moving) go(1);return}
    if(btn.dataset.stop!==undefined) go(+btn.dataset.stop);
    else if(btn.dataset.visit) go(btn.dataset.visit==="guest"?3:sequence.indexOf(btn.dataset.visit),btn.dataset.visit);
    else if(btn.matches(".t-knock")) go(1);
    else if(btn.matches(".t-next")) index===7?go(0):step(1);
    else if(btn.matches(".t-prev")) step(-1);
    else if(btn.matches(".t-plan-image")) zoomPlan();
    else if(btn.matches(".t-return,.t-exit")) finish();
  });

  // Запись загружается только по запросу и выключается при выходе из тура.
  let playing=false, soundTicket=0, noticeTimer;
  function audioLabel(){
    const active=!audio.paused && playing;
    audioButton.setAttribute("aria-pressed",String(active));
    audioButton.setAttribute("aria-label",t(active?"off":"on"));
    audioButton.title=t(active?"off":"on");
    el(".t-audio span").textContent=t("audio");
  }
  function quiet(){
    ++soundTicket;
    playing=false;audio.pause();audioLabel();
    clearTimeout(noticeTimer);options.hidden=true;
  }
  async function play(){
    if(!root.open) return;
    const id=++soundTicket;
    playing=true;
    options.hidden=true;
    if(!audio.hasAttribute("src")) audio.src=embedded.fire || "./assets/tour/crackling-fire-fireplace.mp3";
    try{
      await audio.play();
      if(id!==soundTicket || !root.open) return;
      audioLabel();
    }catch{
      if(id!==soundTicket || !root.open) return;
      quiet();
      options.textContent=t("badFile");options.hidden=false;
      noticeTimer=setTimeout(()=>{options.hidden=true},4500);
    }
  }
  audio.volume=.55;
  audioButton.onclick=()=>playing?quiet():play();
  document.addEventListener("visibilitychange",()=>{if(document.hidden && root.open)quiet()});
  window.addEventListener("pagehide",quiet);
  function finish(){
    if(plan.classList.contains("large")) { closeLarge();return }
    if(!root.open) return;
    ++ticket;moving=false;queued=null;touchStart=null;clearTimeout(autoTimer);busy(false);quiet();
    if(audio.readyState)audio.currentTime=0;
    root.getAnimations({subtree:true}).forEach(a=>a.cancel());
    root.close();
    floorBack?.();
    floorBack=null;
    curtain.hidden=true;panel.innerHTML="";plan.hidden=true;options.hidden=true;
    el(".t-plan-data").replaceChildren();
    delete root.dataset.photo;
    scene.replaceChildren();
    el(".t-plan-image img").removeAttribute("src");curtain.style.removeProperty("--door-image");
    images.clear();
  }
  root.addEventListener("cancel",e=>{e.preventDefault();finish()});
  window.ChertaTour={
    open(apartment,language,returnToFloor){
      if(root.open) return;
      en=language==="en"?1:0;flat=apartment;layout=layouts[flat.area];
      floorBack=returnToFloor;
      index=0;currentKey="door";moving=false;wheelSum=0;lastWheel=0;blockUntil=0;
      root.dataset.paired=paired()?"yes":"no";root.dataset.scene="door";
      el(".t-address").innerHTML=t("apartment")+" "+flat.id+"<i></i>"+(en?t("floor")+" "+flat.floor:flat.floor+" этаж")+"<i></i>"+area(flat.area*10);
      el(".t-return span").textContent=t("toFloor");
      el(".t-prev").setAttribute("aria-label",t("prev"));
      dots.setAttribute("aria-label",t("nav"));
      dots.innerHTML=sequence.map((k,i)=>'<button class="t-dot" data-stop="'+i+'" aria-label="'+sceneName(k)+'"><span>'+sceneName(k)+'</span></button>').join("");
      audioLabel();
      root.showModal();
      el(".t-exit").focus({preventScroll:true});
      go(0,null,true);
    }
  };
})();
