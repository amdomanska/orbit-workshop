'use strict';
(() => {
  const flights = [
    ['NX101','Mars','Nova Express','09:25',0],
    ['GX315','Omega 315','Galactic Express','09:40',1],
    ['ST208','Zeta 8','Starline','09:50',2],
    ['ST315','Omega 315','Starline','10:05',2],
    ['NX315','Omega 315','Nova Express','10:10',0],
    ['GX420','Kepler 42','Galactic Express','10:20',0],
    ['ST520','Neptune','Starline','10:35',1]
  ];
  const palettes = { alien:['#7777ce','#7777ce','#7777ce'], human:['#63b57a','#ed7777','#f4d34f'], accessible:['#63b57a','#ed7777','#f4d34f'] };
  const flightLabels=['On time','Cancelled','Delayed'];
  const shuttleLabels=['Ready to board','Out of service','Charging'];
  const gateLabels=['Circle','Triangle','Diamond'];
  const statusSymbols=['✓','×','◷'];
  const gateSymbols=['●','▲','◆'];
  const chatData = {
    flight:[['Which flight to Omega 315 is the earliest available?','Take Nova Express flight NX315 at 10:10. It is on time. The earlier flights are cancelled or delayed; the delayed flight is now expected at 11:00.'],['How long does the journey take?','The journey takes about three hours.'],['Can I take luggage on board?','Yes! You can take one bag on board.']],
    gate:[['Which gate is boarding my flight?','Flight NX315 is boarding at Gate B.'],['Where are the toilets?','The toilets are beside the café in the main terminal.'],['When does boarding close?','Boarding closes at 10:00.']],
    shuttle:[['How long does the shuttle journey take?','It takes about five minutes.'],['Can I take my luggage on the shuttle?','Yes, you can bring your luggage.'],['Which shuttle is ready to board?','Shuttle C is ready to board.']]
  };
  // Decorative SVGs; all actionable names and status descriptions are real HTML.
  const gateArt = colour => `<svg aria-hidden="true" viewBox="0 0 180 125"><rect x="8" y="8" width="164" height="109" rx="12" fill="#15182c" stroke="#8d7db3" stroke-width="2"/><rect x="31" y="37" width="118" height="80" rx="7" fill="#45536b" stroke="#aab6ca" stroke-width="2"/><path d="M90 37V117" stroke="#b5bfd2" stroke-width="2"/><rect x="42" y="48" width="36" height="40" rx="4" fill="#1b334d"/><rect x="102" y="48" width="36" height="40" rx="4" fill="#1b334d"/><rect x="44" y="17" width="92" height="12" rx="6" fill="${colour}"/><path d="M22 117H158" stroke="#b4dfcf" stroke-width="3"/></svg>`;
  const shuttleArt = colour => `<svg aria-hidden="true" viewBox="0 0 180 125"><path d="M23 91L12 67Q12 33 44 26H134Q163 32 168 60L157 91Z" fill="#929bb8" stroke="#eceafa" stroke-width="2"/><rect x="30" y="38" width="92" height="31" rx="7" fill="#25445f" stroke="#a5d5ef"/><path d="M61 38V69M91 38V69" stroke="#a5d5ef"/><rect x="129" y="40" width="21" height="40" rx="4" fill="#445371"/><rect x="38" y="78" width="73" height="9" rx="4" fill="${colour}"/><ellipse cx="44" cy="96" rx="18" ry="5" fill="#80d9e7"/><ellipse cx="135" cy="96" rx="18" ry="5" fill="#80d9e7"/><path d="M25 111H155" stroke="#75668e" stroke-width="2" stroke-dasharray="7 5"/></svg>`;
  window.mountSpaceport = function(root, params) {
    const host=root.querySelector('[data-spaceport]');
    const presenter=params.get('mode')==='teacher';
    let mode='alien', screen='intro', pending=null, waitStarted=0, chats=0, questions=0, waiting=0, started=0;
    let disposed=false, chatStage=null;
    host.innerHTML=`<section class="panel sp-main" data-sp-main></section>${presenter?`<section class="panel sp-presenter" aria-labelledby="sp-presenter-title"><h2 id="sp-presenter-title">Presenter controls</h2><label for="sp-mode">Interface design</label><select id="sp-mode"><option value="alien">Alien interface</option><option value="human">Human-adapted interface</option><option value="accessible">Inclusive interface (colour, symbols and text)</option></select><button class="secondary" type="button" data-sp-restart>Restart mission</button></section>`:''}<dialog class="sp-chat" aria-labelledby="sp-chat-title"><header><div><p class="eyebrow">Intergalactic Airport</p><h2 id="sp-chat-title" tabindex="-1">Customer service</h2></div><button class="secondary" type="button" data-sp-end>End chat</button></header><div class="sp-chat-log" role="log" aria-label="Conversation" aria-live="polite"></div><div class="sp-wait" role="status" aria-live="polite" hidden></div><div class="sp-questions" aria-label="Questions to ask"></div></dialog>`;
    const main=host.querySelector('[data-sp-main]'), dialog=host.querySelector('dialog'), log=dialog.querySelector('.sp-chat-log'), wait=dialog.querySelector('.sp-wait'), choices=dialog.querySelector('.sp-questions'), end=dialog.querySelector('[data-sp-end]');
    const heading=()=>main.querySelector('h2');
    const focusHeading=()=>heading()?.focus();
    const swatch=(n,labels,symbols=statusSymbols,legend=false)=>`<span class="sp-mark"><span class="sp-dot" style="--sp-colour:${palettes[mode][n]}" ${legend||mode==='accessible'?'aria-hidden="true"':'role="img" aria-label="Colour indicator"'}></span>${legend?`<span>${mode==='accessible'?`<span aria-hidden="true">${symbols[n]} </span>`:''}${labels[n]}</span>`:mode==='accessible'?`<span class="sp-description"><span aria-hidden="true">${symbols[n]}</span> ${labels[n]}</span>`:''}</span>`;
    const key=(labels,symbols=statusSymbols)=>`<div class="sp-key" aria-label="Colour key">${labels.map((_,i)=>swatch(i,labels,symbols,true)).join('')}</div>`;
    const help=()=>`<button type="button" class="primary sp-help" data-sp-help><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h3v6H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 1-2ZM21 13h-3v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-1-2ZM18 19q0 3-6 3"/></svg> Talk to customer service</button>`;
    const title=(text,withHelp=false)=>`<div class="sp-heading"><h2 tabindex="-1">${text}</h2>${withHelp?help():''}</div>`;
    const next=(label='Continue')=>`<button type="button" class="primary" data-sp-next>${label}</button>`;
    const feedback='<p class="sp-feedback" role="status" aria-live="polite"></p>';
    const correct={flight:'NX315',gate:'B',shuttle:'C'};
    const successes={flight:['Your boarding pass is ready!','Flight NX315 · Nova Express · Omega 315 · 10:10'],gate:['You found the right gate!','Gate B · Flight NX315'],shuttle:['You found the right shuttle!','Shuttle C will take you to your spaceship.']};
    function render(moveFocus=true) {
      main.dataset.screen=screen;
      if(screen==='intro') main.innerHTML=`${title('Welcome to the Intergalactic Airport!')}<div class="sp-intro-art" aria-hidden="true">✦ <span>◎</span> ✧</div><p>You are at the intergalactic airport. You need to catch the earliest available flight to <strong>Omega 315</strong> in the <strong>Tiger Eye Galaxy</strong>.</p><p>Be careful! Aliens can see many more colours than we Earthlings do. Some colours are simply indistinguishable to us.</p><p>If you get stuck, you can talk to customer service.</p>${next('Start mission')}`;
      else if(screen==='flight') main.innerHTML=`${title('Flight information',true)}<p>Choose the earliest available flight to <strong>Omega 315</strong>.</p>${key(flightLabels)}<div class="sp-table-wrap"><table class="sp-flights"><caption class="sr-only">Departures. Select a flight using its flight number.</caption><thead><tr><th scope="col">Flight</th><th scope="col">Destination</th><th scope="col">Provider</th><th scope="col">Departure</th><th scope="col">Status</th></tr></thead><tbody>${flights.map(([id,dest,provider,time,n])=>`<tr data-sp-row="${id}"><th scope="row"><button type="button" class="sp-flight-button" data-sp-choice="${id}" aria-label="Select flight ${id}, ${dest}, ${provider}, ${time}">${id}</button></th><td>${dest}</td><td>${provider}</td><td>${time}</td><td>${swatch(n,flightLabels)}</td></tr>`).join('')}</tbody></table></div>${feedback}`;
      else if(screen==='gate') main.innerHTML=`${title('Gate information',true)}<p><strong>Attention passengers of flight NX315.</strong> You can now proceed to your gate.</p><p class="sp-target">Your gate is marked with ${mode==='accessible'?'this symbol:':'this colour:'} ${swatch(1,gateLabels,gateSymbols)}</p><div class="sp-cards">${['A','B','C'].map((id,n)=>`<button class="sp-option" type="button" data-sp-choice="${id}">${gateArt(palettes[mode][n])}<strong>Gate ${id}</strong>${swatch(n,gateLabels,gateSymbols)}</button>`).join('')}</div>${feedback}`;
      else if(screen==='shuttle') main.innerHTML=`${title('Shuttle terminal',true)}<p>Your spaceship is parked away from the terminal. Please take a shuttle to reach it.</p><p>Choose a shuttle that is <strong>ready to board</strong>.</p>${key(shuttleLabels)}<div class="sp-cards">${['A','B','C'].map((id,i)=>{const n=[1,2,0][i];return `<button class="sp-option" type="button" data-sp-choice="${id}">${shuttleArt(palettes[mode][n])}<strong>Shuttle ${id}</strong>${swatch(n,shuttleLabels)}</button>`}).join('')}</div>${feedback}`;
      else if(screen.endsWith('-success')) {const [headline,detail]=successes[screen.replace('-success','')];main.innerHTML=`<div class="sp-success"><span class="sp-success-icon" aria-hidden="true">✓</span><h2 tabindex="-1">Congratulations!</h2><p class="sp-success-title">${headline}</p><p>${detail}</p>${next()}</div>`;}
      else if(screen==='complete') main.innerHTML=`<div class="sp-success"><div class="sp-intro-art" aria-hidden="true">✦ <span>◎</span> ✧</div><h2 tabindex="-1">Mission complete!</h2><p class="sp-success-title">Enjoy your journey to Omega 315!</p><p>You have reached your spaceship.</p><div class="sp-stats"><div><strong>${chats}</strong>Customer service connections</div><div><strong>${questions}</strong>Questions asked</div><div><strong>${Math.round(waiting/1000)} seconds</strong>Waiting for assistance</div></div><p>How could the airport make this journey easier?</p></div>`;
      if(moveFocus) focusHeading();
    }
    function advance() {
      const sequence={intro:'flight','flight-success':'gate','gate-success':'shuttle','shuttle-success':'complete'};
      if(screen==='intro') started=performance.now();
      if(sequence[screen]) {screen=sequence[screen];render();}
    }
    function choose(id) {
      if(!correct[screen])return;
      if(id===correct[screen]) {screen+='-success';render();}
      else main.querySelector('.sp-feedback').textContent='That is not the correct choice. You can talk to customer service for help.';
    }
    function message(text,from='adviser') {
      const p=document.createElement('p');p.className='sp-message '+from;p.textContent=text;log.append(p);log.scrollTop=log.scrollHeight;
    }
    function stopWaiting() {
      if(pending!==null){clearTimeout(pending);pending=null;waiting+=performance.now()-waitStarted;}
      wait.hidden=true;wait.replaceChildren();
    }
    function delay(text,ms,done) {
      stopWaiting();wait.hidden=false;wait.innerHTML='<span class="sp-spinner" aria-hidden="true"></span><span></span>';wait.lastElementChild.textContent=text;waitStarted=performance.now();
      pending=setTimeout(()=>{stopWaiting();if(!disposed&&dialog.open)done();},ms);
    }
    function showQuestions() {
      choices.replaceChildren();
      chatData[chatStage].forEach(([q,a])=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=q;b.addEventListener('click',()=>{questions++;message(q,'passenger');choices.querySelectorAll('button').forEach(x=>x.disabled=true);end.focus();delay('Your adviser is typing an answer…',2000,()=>{message(a);message('Is there anything else I can help you with?');choices.querySelectorAll('button').forEach(x=>x.disabled=false);});});choices.append(b);});
    }
    function openChat() {
      if(!chatData[screen]||dialog.open)return;
      chatStage=screen;chats++;log.replaceChildren();choices.replaceChildren();dialog.showModal();dialog.querySelector('h2').focus();delay('Connecting you to a customer service adviser… Please wait.',7000,()=>{message('Hello! Welcome to Galactic Customer Service. How can I help you today?');showQuestions();});
    }
    function closeChat() {stopWaiting();if(dialog.open)dialog.close();}
    dialog.addEventListener('close',()=>{stopWaiting();log.replaceChildren();choices.replaceChildren();chatStage=null;main.querySelector('[data-sp-help]')?.focus();});
    dialog.addEventListener('cancel',e=>{e.preventDefault();closeChat();});
    end.addEventListener('click',closeChat);
    main.addEventListener('click',e=>{const b=e.target.closest('button');if(b){if(b.hasAttribute('data-sp-help'))openChat();else if(b.hasAttribute('data-sp-next'))advance();else if(b.dataset.spChoice)choose(b.dataset.spChoice);return;}const row=e.target.closest('[data-sp-row]');if(row)choose(row.dataset.spRow);});
    if(presenter){const select=host.querySelector('#sp-mode');select.addEventListener('change',()=>{mode=select.value;render(false);});host.querySelector('[data-sp-restart]').addEventListener('click',()=>{closeChat();screen='intro';chats=questions=waiting=started=0;render();});}
    render(false);
    return ()=>{disposed=true;closeChat();};
  };
})();
