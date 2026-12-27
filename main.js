"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const picture = $("#photo");
  const ready = () => {
    document.body.classList.add("loaded");
    window.setTimeout(() => $("#loader")?.remove(), 500);
  };
  const failed = () => {
    $("#noImage").hidden = false;
    $(".scene").hidden = true;
    ready();
  };
  if (picture.complete && !picture.naturalWidth) failed();
  picture.addEventListener("error",failed,{once:true});
  Promise.all([
    picture.decode ? picture.decode().catch(() => {}) : Promise.resolve(),
    new Promise(resolve => setTimeout(resolve, 920))
  ]).then(ready);

  const copy = {
    ru: {
      page:"cherta_semer — квартиры у воды в Новосибирске", city:"Новосибирск",
      title1:"Город за окном.", title2:"Тишина внутри.",
      line1:"Камерный дом у воды с панорамными окнами.", line2:"Всего три квартиры на этаже.",
      about:"О доме", flats:"Квартиры", contact:"Контакты", menu:"Меню", choose:"Выбрать квартиру",
      visit:"Записаться на просмотр", floorPick:"Выбрать этаж", floorTitle:"Выберите этаж",
      floors:"Этажей", apartments:"Квартир", free:"Свободно", areas:"Площадь, м²", demo:"Демо-проект · Цены условные",
      noImage:"Фасад недоступен. Выберите этаж по кнопке.", select:"Выберите квартиру",
      up:"Этаж выше",down:"Этаж ниже",manage:"Управление этажами",facade:"Интерактивный фасад",close:"Закрыть",back:"Назад",
      availability:"Каждая светлая точка — свободная квартира",
      standard:"Стандарт", basic:"Базовая чистовая отделка", finish:"Отделка",
      roomCount:"Количество комнат", size:"Площадь", floor:"Этаж", status:"Статус", apt:"Квартира",
      price:"Цена с отделкой «Стандарт»", none:"Нет свободных квартир",
      office:"Офис продаж", booking:"Согласуйте удобные дату и время по телефону с офисом продаж.",
      call:"Позвонить в офис", copy:"Скопировать", copied:"Скопировано", manual:"Выделите номер и скопируйте",
      phone:"Телефон",from:"от",outOf:"из",unit:"м²", backFloor:"К выбору этажа", others:"Другие квартиры на этаже",
      aboutMsg:"В доме у воды всего три квартиры на этаже. Панорамные окна выходят на город и вечерние огни набережной.",
      detailMsg:"На иллюстрации показан художественный образ дома. Цены указаны для комплектации «Стандарт».",
      sold:"Эта квартира продана. Посмотрите другие варианты.",reserved:"Квартира в брони. Сейчас она недоступна для выбора.",
      unavailable:"Нет доступных квартир", pricesFor:"Цены с отделкой «Стандарт».",
      terms:["Свободна","Бронь","Продана"]
    },
    en: {
      page:"cherta_semer — Riverside apartments in Novosibirsk", city:"Novosibirsk",
      title1:"The city outside.", title2:"Tranquility within.",
      line1:"A riverside residence with panoramic windows.", line2:"Just three apartments on each floor.",
      about:"The building", flats:"Apartments", contact:"Contact", menu:"Menu", choose:"Find an apartment",
      visit:"Schedule a viewing", floorPick:"Pick a floor", floorTitle:"Choose a floor",
      floors:"Floors", apartments:"Apartments", free:"Available", areas:"Area, m²", demo:"Demo project · Illustrative prices",
      noImage:"Image unavailable. Use the floor selector.", select:"Select an apartment",
      up:"Next floor",down:"Previous floor",manage:"Floor controls",facade:"Interactive building",close:"Close",back:"Back",
      availability:"Each light dot is an available apartment",
      standard:"Standard", basic:"Basic interior finishes", finish:"Finish",
      roomCount:"Living rooms and bedrooms", size:"Floor area", floor:"Floor", status:"Status", apt:"Apartment",
      price:"Price with Standard finishes", none:"None available",
      office:"Sales office", booking:"Call our sales team to arrange a date and time for your viewing.",
      call:"Call the sales office", copy:"Copy", copied:"Copied", manual:"Select the number and copy it",
      phone:"Phone",from:"From",outOf:"of",unit:"m²",backFloor:"Back to floors",others:"Other apartments on this floor",
      aboutMsg:"Just three apartments on each floor, with panoramic views of the city and the evening lights along the river.",
      detailMsg:"The visual is an artist’s impression. All prices include Standard finishes.",
      sold:"This apartment has been sold. Please choose another one.",reserved:"This apartment is on hold and currently unavailable.",
      unavailable:"No apartments available",pricesFor:"Prices include Standard finishes.",
      terms:["Available","Reserved","Sold"]
    }
  };

  let language = "ru";
  try { if(localStorage.getItem("cherta-lang")==="en") language="en"; } catch {}
  const t = key => copy[language][key];
  const ru = () => language === "ru";
  const money = n => new Intl.NumberFormat(ru() ? "ru-RU" : "en-US").format(n) + " ₽";
  const floorName = n => ru() ? n + " этаж" : "Floor " + n;
  const aptName = id => t("apt") + (ru() ? " № " : " ") + id;
  const roomName = n => ru() ? n + "-комн." : n + (n===1 ? " room" : " rooms");
  const icon = name => '<svg class="ico" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const escape = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const statuses = ["свободна","бронь","продана"];

  // Проверяем структуру, чтобы не показать неверные номера или вымышленные цены.
  function readRows(source) {
    const lines = source.trim().split(/\r?\n/).filter(s=>s.trim());
    const names = lines.shift().split(";").map(s=>s.trim());
    const expected = ["этаж","номер","комнаты","площадь_м2","цена_стандарт","цена_комфорт","цена_премиум","статус"];
    if (names.join(";") !== expected.join(";")) throw Error("Проверьте заголовок таблицы.");
    const seen = new Set();
    const result = lines.map((row,i)=>{
      const fields = row.split(";").map(s=>s.trim());
      const [f,id,n,a,s,c,p,status] = fields;
      const values = [f,n,a,s,c,p].map(Number);
      if (fields.length!==8 || !values.every(v=>Number.isSafeInteger(v) && v>0) ||
          +f>20 || !/^[1-9]\d?\.0[123]$/.test(id) || id.split(".")[0]!==f ||
          seen.has(id) || !statuses.includes(status)) throw Error("Проверьте строку " + (i+2) + ".");
      seen.add(id);
      return {id,floor:+f,rooms:+n,area:+a,price:+s,comfort:+c,premium:+p,status:statuses.indexOf(status)};
    });
    if (seen.size!==60) throw Error("Должно быть ровно 60 квартир.");
    return result;
  }

  let rows;
  try { rows = readRows(window.HOUSE.csv); }
  catch(e) {
    $("#dataError").textContent="Не удалось загрузить прайс-лист. Проверьте apartments.js. " + e.message;
    $("#dataError").hidden=false;
    $(".facts").hidden=true;
    $$("[data-open], [data-step]").forEach(el=>el.disabled=true);
    return;
  }
  const building = window.HOUSE;
  const tel = "tel:" + building.phone.replace(/[^+0-9]/g,"");
  $("#phone").href = tel;
  $("#phone span").textContent = building.phone;
  const floors = new Map(Array.from({length:20},(_,i)=>{
    const all = rows.filter(r=>r.floor===i+1).sort((a,b)=>a.id.localeCompare(b.id));
    const free = all.filter(r=>r.status===0);
    return [i+1,{all,count:free.length,min:free.length ? Math.min(...free.map(r=>r.price)) : null}];
  }));
  const free = rows.filter(r=>r.status===0);
  $("#totalFloors").textContent = floors.size;
  $("#total").textContent = rows.length;
  $("#available").textContent = free.length;
  $("#areas").textContent = Math.min(...rows.map(x=>x.area))+"–"+Math.max(...rows.map(x=>x.area));
  const priceFrom = n => n ? t("from")+" "+money(n) : t("none");
  const stock = f => ru() ? "Свободно "+f.count+" из "+f.all.length : f.count+" of "+f.all.length+" available";

  // Границы идут по кромкам балконов сверху вниз. Учитываем перспективу правой стены.
  const edges = [100,141,176,211,244,277,311,344,377,410,442,475,507,540,572,604,637,671,703,736,769];
  const sideY = y => y + (769-y)*0.058;
  const polygons = new Map();
  const panel=$("#panel"), preview=$("#preview"), picked=$("#picked"), hint=$(".pick-hint");
  let active=0, pinned=0, current=0, unit=null;
  let trail=[];
  for (let i=0;i<20;i++) {
    const n=20-i,top=edges[i],bottom=edges[i+1];
    const poly=document.createElementNS("http://www.w3.org/2000/svg","polygon");
    poly.setAttribute("points",[
      [915,top],[1200,top],[1228,sideY(top)],[1228,sideY(bottom)],[1200,bottom],[915,bottom]
    ].map(p=>p.join(",")).join(" "));
    poly.dataset.floor=String(n);
    poly.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch" && !panel.open) showFloor(n)});
    poly.addEventListener("click",()=>openFloor(n));
    polygons.set(n,poly);
    $("#hit").appendChild(poly);
  }
  $("#hit").addEventListener("pointerleave",()=>{ if(!panel.open) showFloor(pinned); });
  function showFloor(n, announce=false) {
    if(active) polygons.get(active).classList.remove("active");
    active=n;
    const compact=matchMedia("(max-width:760px), (max-aspect-ratio:1/1)").matches;
    preview.hidden=!n;
    hint.classList.toggle("inactive",Boolean(n));
    $(".floor-control").classList.toggle("show",Boolean(pinned && pinned===n));
    $("#picked span").textContent = pinned ? floorName(pinned) : t("floorPick");
    $("#picked .ico").style.display=pinned && compact?"none":"";
    $$(".floor-control [data-step]").forEach(el=>{
      el.disabled=!!pinned && (pinned + Number(el.dataset.step)>20 || pinned + Number(el.dataset.step)<1);
    });
    if(!n) return;
    polygons.get(n).classList.add("active");
    const i=20-n, f=floors.get(n);
    preview.style.setProperty("--position",((edges[i]+edges[i+1])/2/958*100)+"%");
    $("#prevTitle").textContent=floorName(n);
    $("#prevPrice").textContent=priceFrom(f.min);
    $("#prevStock").textContent=stock(f);
    if(announce) $("#announce").textContent=[floorName(n),priceFrom(f.min),stock(f)].join(". ");
  }
  function step(dir) {
    pinned=pinned ? Math.min(20,Math.max(1,pinned+dir)) : (dir>0 ? 1:20);
    showFloor(pinned,true);
  }
  $$(".floor-control [data-step]").forEach(btn=>btn.addEventListener("click",()=>step(+btn.dataset.step)));
  $(".floor-control").addEventListener("keydown",e=>{
    if(["ArrowDown","ArrowUp"].includes(e.key)) { e.preventDefault(); step(e.key==="ArrowUp"?1:-1); }
  });
  document.addEventListener("keydown",e=>{
    if(!panel.open && e.key==="Escape"){pinned=0;showFloor(0)}
  });
  const switchLanguage = lang => {
    language=lang;
    document.documentElement.lang=lang;
    document.title=t("page");
    $$("[data-text]").forEach(el=>el.textContent=t(el.dataset.text));
    $$("[data-lang]").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.lang===lang)));
    [[".menu","menu"],["#close","close"],[".floor-control","manage"],[".view","facade"],["[data-step='1']","up"],["[data-step='-1']","down"]].forEach(([selector,key])=>$(selector).setAttribute("aria-label",t(key)));
    showFloor(pinned);
    try { localStorage.setItem("cherta-lang",lang); } catch {}
  };
  $$("[data-lang]").forEach(el=>el.addEventListener("click",()=>switchLanguage(el.dataset.lang)));
  switchLanguage(language);

  const title = text => '<h2 tabindex="-1" id="panelTitle">'+text+'</h2>';
  const note = text => '<p class="note">'+text+'</p>';
  const dots = n => '<span class="dots" aria-hidden="true">'+[0,1,2].map(i=>'<i class="'+(i<n?"yes":"")+'"></i>').join("")+'</span>';
  const badge = s => '<span class="status '+["free","hold","sold"][s]+'">'+t("terms")[s]+'</span>';
  const button = (target,key,cls="light") => '<button class="cta w100 '+cls+'" data-to="'+target+'">'+t(key)+icon("arrow")+'</button>';
  const details = data => '<dl class="details">'+data.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join("")+'</dl>';

  function floorGrid() {
    const tiles = Array.from(floors.entries()).reverse().map(([n,f])=>
      '<button class="tile '+(n===pinned?"active":"")+'" data-n="'+n+'" aria-label="'+
      floorName(n)+", "+stock(f)+", "+priceFrom(f.min)+'">'+n+dots(f.count)+'</button>');
    return title(t("floorTitle"))+note((ru()?"Свободные квартиры ":"Available apartments ")+priceFrom(free.length?Math.min(...free.map(a=>a.price)):null).toLowerCase())+
      '<div class="floor-grid">'+tiles.join("")+'</div><p class="legend">'+dots(2)+t("availability")+'</p>';
  }
  function floorCards() {
    const f=floors.get(current);
    const change=(s,k)=>'<button class="round" data-change="'+s+'" aria-label="'+t(k)+'" '+(floors.has(current+s)?"":"disabled")+'><svg class="ico '+(s<0?"down":"")+'"><use href="#i-chevron"/></svg></button>';
    return '<div class="switch">'+title(floorName(current))+'<div>'+change(-1,"down")+change(1,"up")+'</div></div>'+
      note(stock(f)+". "+t("pricesFor")) + f.all.map(a=>
      '<button class="unit" data-unit="'+a.id+'"><span class="subline"><b>'+aptName(a.id)+'</b>'+badge(a.status)+'</span>'+
      '<span class="subline"><span class="room">'+roomName(a.rooms)+' · '+a.area+' '+t("unit")+'</span>'+
      '<span class="cost">'+money(a.price)+' '+icon("arrow")+'</span></span></button>').join("");
  }
  function flatCard() {
    const a=unit;
    return title(aptName(a.id)) + details([
      [t("status"),badge(a.status)],[t("floor"),a.floor],[t("roomCount"),a.rooms],
      [t("size"),a.area+" "+t("unit")],[t("finish"),t("basic")]
    ]) + '<p class="subline">'+t("price")+'</p><p class="price-big">'+money(a.price)+'</p>'+
      '<button class="cta w100 light start-tour" data-tour>'+ (ru() ? "Тур по квартире" : "Apartment tour") + icon("arrow")+'</button>'+
      (a.status===0 ? button("visit","visit","border") : note(t(a.status===2?"sold":"reserved"))+button("return","others","border"));
  }
  function contact(visit) {
    return title(t(visit?"visit":"contact"))+
      note((visit && unit ? "<strong>"+aptName(unit.id)+" · "+floorName(unit.floor)+"</strong><br>" : "")+
        (visit?t("booking"):t("office")+" · cherta_semer"))+
      '<p class="office"><span>'+t("office")+'</span>'+escape(building.office[language])+'</p>'+
      '<div class="call"><a href="'+tel+'">'+escape(building.phone)+'</a><button class="copy" id="copy" aria-live="polite">'+t("copy")+'</button></div>'+
      '<a class="cta light w100" href="'+tel+'">'+icon("phone")+t("call")+'</a>';
  }
  const screens = {
    menu:()=>title(t("menu"))+["about","floors","visit","contact"].map((id,i)=>
      '<button class="pane-link" data-to="'+id+'">'+t(["about","flats","visit","contact"][i])+icon("arrow")+'</button>').join(""),
    about:()=>title(t("about"))+note(t("aboutMsg"))+details([[t("city"),"cherta_semer"],
      [t("floors"),floors.size],[t("apartments"),rows.length],[t("areas"),$("#areas").textContent]])+
      note(t("detailMsg"))+button("floors","choose"),
    floors:floorGrid, floor:floorCards, apartment:flatCard,
    visit:()=>contact(true), contact:()=>contact(false)
  };

  function render() {
    const page=trail.at(-1), prev=trail.at(-2);
    $("#back").hidden=!prev;
    $("#label").hidden=!!prev;
    $("#back span").textContent = prev==="floors" ? t("backFloor") : prev==="floor" ? floorName(current) : t("back");
    $("#content").innerHTML=screens[page]();
    if(!panel.open) panel.showModal();
    panel.scrollTop=0;
    $("#panelTitle").focus({preventScroll:true});
  }
  function go(page) {
    if (page==="return") return back();
    if(!panel.open) {trail=[];unit=null}
    if(page==="current") return pinned?openFloor(pinned):go("floors");
    trail.push(page);render();
  }
  function openFloor(n) {
    current=n; pinned=n;unit=null;
    showFloor(n);
    if(!panel.open) trail=["floors"];
    if(trail.at(-1)!=="floor") trail.push("floor");
    render();
  }
  function back(){
    if(trail.length<2) return panel.close();
    trail.pop();
    if(trail.at(-1)==="floor") unit=null;
    render();
  }
  $$("[data-open]").forEach(el=>el.addEventListener("click",()=>go(el.dataset.open)));
  $("#back").addEventListener("click",back);
  $("#close").addEventListener("click",()=>panel.close());
  panel.addEventListener("close",()=>{
    if(panel.open) return;
    unit=null;trail=[];
    const hover=$("#hit polygon:hover");
    showFloor(hover && matchMedia("(hover: hover)").matches ? +hover.dataset.floor : pinned);
  });
  panel.addEventListener("click",async e=>{
    if(e.target===panel) {
      const r=panel.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) panel.close();
      return;
    }
    const el=e.target.closest("button");
    if(!el) return;
    if(el.hasAttribute("data-tour") && unit){
      // При медленной загрузке автономного HTML карточка может появиться раньше тура.
      if(!window.ChertaTour){
        const selected=unit;
        el.disabled=true;
        el.textContent=ru()?"Загружаем тур…":"Loading tour…";
        if(document.readyState!=="complete") await new Promise(resolve=>window.addEventListener("load",resolve,{once:true}));
        if(!panel.open || !el.isConnected || selected!==unit) return;
        el.disabled=false;
        if(!window.ChertaTour){
          el.textContent=ru()?"Проверьте файл tour.js":"Check tour.js";
          return;
        }
        el.innerHTML=(ru()?"Тур по квартире":"Apartment tour")+icon("arrow");
      }
      window.ChertaTour.open(unit, language, back);
    } else if(el.id==="copy"){
      try { await navigator.clipboard.writeText(building.phone); el.textContent=t("copied"); }
      catch { const sel=window.getSelection();sel.selectAllChildren($(".call a"));el.textContent=t("manual"); }
    } else if(el.dataset.to) go(el.dataset.to);
    else if(el.dataset.change) openFloor(current+Number(el.dataset.change));
    else if(el.dataset.n) openFloor(+el.dataset.n);
    else if(el.dataset.unit) {
      unit=rows.find(r=>r.id===el.dataset.unit);
      go("apartment");
    }
  });
})();
