// The second tap of a double tap must not answer the next question or press what appears under the finger.
(function (options) {
  var last = null;
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.detail) return; // keyboard and scripts
    var quick = last && e.timeStamp - last.time < 400 && Math.abs(e.clientX - last.x) < 30 && Math.abs(e.clientY - last.y) < 30;
    if (quick && (e.target !== last.target || e.target.closest(options))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    last = { time: e.timeStamp, x: e.clientX, y: e.clientY, target: e.target };
  }, true);
})('#options-container .option-btn');
(function(){
  'use strict';

  var TOTAL=8;
  var ICONS=['💬','🎤','💔','💼','🕰️','🌊','📝','🌙'];
  var PATTERNS=[
    {key:'appease',emoji:'🤝'},
    {key:'perfect',emoji:'◆'},
    {key:'control',emoji:'🧭'},
    {key:'withdraw',emoji:'🌫️'},
    {key:'assert',emoji:'🔥'},
    {key:'caretake',emoji:'💜'}
  ];
  var SURFACES=['direct','en_jung_shadow_primary','shadow_trigger_reset','shadow_quiz_guide','clarity_board'];
  var PRIVATE_KEYS=['answer','answers','score','scores','result','result_type','type','pattern','percentile'];

  function t(key,fallback){
    var value=window.i18n&&window.i18n.t?window.i18n.t(key):key;
    return value===key?(fallback||key):value;
  }
  function show(screen){
    document.querySelectorAll('.screen').forEach(function(node){node.classList.remove('active')});
    screen.classList.add('active');
    window.scrollTo(0,0);
  }
  function normalizeSurface(value){return SURFACES.indexOf(value)>-1?value:'direct'}
  function track(name,params){
    var payload=Object.assign({},params||{});
    PRIVATE_KEYS.forEach(function(key){delete payload[key]});
    if(typeof window.gtag==='function') window.gtag('event',name,payload);
  }
  function context(surface){
    return {entry_surface:normalizeSurface(surface),language:window.i18n?window.i18n.currentLang:'en',app_version:'shadow_reflection_v3'};
  }
  function launchParams(){
    var params=new URLSearchParams(window.location.search||'');
    return {surface:normalizeSurface(params.get('surface')||'direct'),auto:params.get('start')==='1'};
  }

  async function init(){
    var startScreen=document.getElementById('start-screen');
    var questionScreen=document.getElementById('question-screen');
    var resultScreen=document.getElementById('result-screen');
    var startBtn=document.getElementById('start-btn');
    var restartBtn=document.getElementById('restart-btn');
    var downloadCardBtn=document.getElementById('download-card-btn');
    var shareBtn=document.getElementById('share-btn');
    var relatedCta=document.getElementById('related-cta');
    var evidence=document.getElementById('evidence-details');
    var langSelect=document.getElementById('lang-select');
    var themeToggle=document.getElementById('theme-toggle');
    var questionText=document.getElementById('question-text');
    var questionIcon=document.getElementById('question-icon');
    var questionCounter=document.getElementById('question-counter');
    var progressFill=document.getElementById('progress-fill');
    var optionsContainer=document.getElementById('options-container');
    var toast=document.getElementById('toast');
    var launch=launchParams();
    var current=0,answers=[],currentResult=null,autoConsumed=false,evidenceTracked=false,busy=false;

    try{await window.i18n.init()}catch(error){console.warn('Shadow reflection locale fallback',error)}

    function updateRelated(){
      var lang=window.i18n?window.i18n.currentLang:'en';
      var url=new URL('/future-self/',window.location.origin);
      url.searchParams.set('lang',lang);
      url.searchParams.set('source','shadow_work');
      url.searchParams.set('surface','shadow_reflection_result');
      if (relatedCta) {
        relatedCta.href=url.pathname+'?'+url.searchParams.toString();
        if (!relatedCta.dataset.trackedCta) {
          relatedCta.dataset.trackedCta = 'true';
          relatedCta.addEventListener('click', function() {
            track('content_cta_click', {
              cta_surface: 'shadow_work_hero',
              destination: relatedCta.getAttribute('href'),
              source: 'shadow_work',
              lang: lang
            });
          });
        }
      }

      document.querySelectorAll('.related-grid a').forEach(function(link) {
        var baseHref = link.getAttribute('data-base-href') || link.getAttribute('href');
        try {
          var u = new URL(baseHref, window.location.origin);
          u.searchParams.set('lang', lang);
          u.searchParams.set('source', 'shadow_work_result');
          link.href = u.pathname + u.search;
        } catch (_) {}
        if (!link.dataset.trackedCta) {
          link.dataset.trackedCta = 'true';
          link.addEventListener('click', function() {
            track('content_cta_click', {
              cta_surface: 'shadow_work_related',
              destination: link.getAttribute('href'),
              source: 'shadow_work',
              lang: lang
            });
          });
        }
      });

      var stores = { de: 'www.amazon.de', fr: 'www.amazon.fr', es: 'www.amazon.es', ja: 'www.amazon.co.jp', ko: 'www.amazon.com' };
      var host = stores[lang] || 'www.amazon.com';
      var curatedUrls = {
        manAndHisSymbols: 'https://' + host + '/dp/0440351839?tag=dopabrain-20',
        meetingTheShadow: 'https://' + host + '/dp/087477618X?tag=dopabrain-20'
      };
      document.querySelectorAll('#curated-resources-card .curated-item').forEach(function(link) {
        var key = link.getAttribute('data-curated-key');
        if (curatedUrls[key]) link.setAttribute('href', curatedUrls[key]);
        if (!link.dataset.trackedCurated) {
          link.dataset.trackedCurated = 'true';
          link.addEventListener('click', function() {
            var activeLang = window.i18n ? window.i18n.currentLang : lang;
            track('curated_resource_click', {
              app_name: 'shadow-work',
              resource_key: key,
              content_locale: activeLang,
              cta_surface: 'curated_resources'
            });
            track('content_cta_click', {
              cta_type: 'curated_book',
              destination: link.getAttribute('href'),
              source: 'shadow_work'
            });
          });
        }
      });
    }
    function renderQuestion(){
      var n=current+1;
      questionCounter.textContent=n+' / '+TOTAL;
      progressFill.style.width=(n/TOTAL*100)+'%';
      questionIcon.textContent=ICONS[current];
      questionText.textContent=t('question.'+current,'Question '+n);
      optionsContainer.innerHTML='';
      ['a','b','c','d','e','f'].forEach(function(letter,index){
        var button=document.createElement('button');
        button.type='button';
        button.className='option-btn';
        button.textContent=t('question.'+current+letter,'Option '+(index+1));
        button.addEventListener('click',function(){choose(index)});
        optionsContainer.appendChild(button);
      });
    }
    function start(origin){
      current=0;clearResult();busy=false;
      show(questionScreen);renderQuestion();
      track('shadow_reflection_start',Object.assign(context(launch.surface),{start_origin:origin}));
    }
    function choose(index){
      if(busy)return;
      busy=true;answers[current]=index;
      if(current<TOTAL-1){current+=1;renderQuestion();busy=false;return}
      currentResult=calculate();renderResult();show(resultScreen);busy=false;
      track('shadow_reflection_complete',Object.assign(context(launch.surface),{scenario_count:TOTAL}));
    }
    function calculate(){
      var counts=[0,0,0,0,0,0];
      answers.forEach(function(index){if(index>=0&&index<PATTERNS.length)counts[index]+=1});
      return {counts:counts,answers:answers.slice(),view:window.ShadowReading.read(answers,counts)};
    }
    function name(index){return t('pattern.'+PATTERNS[index].key,PATTERNS[index].key)}
    function copy(key){return t(key,' ').trim()}
    function titleText(){
      var picked=currentResult.view.title;
      return picked.length?picked.map(name).join(' + '):copy('depth.ui.spread');
    }
    function emojiText(){
      var picked=currentResult.view.title;
      return picked.length?picked.map(function(index){return PATTERNS[index].emoji}).join(' '):'🌗';
    }
    function tallyText(){return currentResult.view.order.map(function(index){return name(index).replace(/ /g,'\u00a0')+'\u00a0'+currentResult.counts[index]}).join('\u00a0· ')}
    function fill(id,nodes){
      var box=document.getElementById(id);box.textContent='';
      nodes.forEach(function(node){if(node)box.appendChild(node)});
      return box;
    }
    function line(tag,className,text){
      if(!text)return null;
      var node=document.createElement(tag);node.className=className;node.textContent=text;return node;
    }
    function answerItem(question){
      var letter=window.ShadowReading.letters[currentResult.answers[question]];
      var item=document.createElement('div');item.className='reading-item';
      [line('p','reading-situation',copy('depth.situation.'+question)),line('p','reading-choice',copy('question.'+question+letter)),line('p','reading-note',copy('depth.reading.'+question+letter))]
        .forEach(function(node){if(node)item.appendChild(node)});
      return item;
    }
    function clearResult(){
      currentResult=null;answers=[];
      ['result-emoji','result-title','result-count','result-core','reading-evidence','reading-odd','reading-groups','reading-scene','reading-unused','reading-rest','result-prompt'].forEach(function(id){document.getElementById(id).textContent=''});
      document.getElementById('reading-rest-box').open=false;
    }
    function renderResult(){
      if(!currentResult)return;
      var view=currentResult.view;
      document.getElementById('result-emoji').textContent=emojiText();
      document.getElementById('result-title').textContent=titleText();
      document.getElementById('result-title').classList.toggle('is-long',view.title.length!==1);
      document.getElementById('result-count').textContent=tallyText();
      fill('result-core',view.core.map(function(key){return line('p','core-line',copy(key))}).concat(view.note?line('p','core-note',copy(view.note)):null));
      fill('reading-evidence',view.evidence.map(answerItem));
      document.getElementById('reading-odd-box').hidden=view.mode==='spread';
      fill('reading-odd',view.odd>-1?[answerItem(view.odd)]:view.oddKey?[line('p','reading-note',copy(view.oddKey))]:[]);
      fill('reading-groups',view.groups.map(function(group){
        var row=document.createElement('div');row.className='scene-row';
        row.appendChild(line('dt','',copy(group.key))||document.createElement('dt'));
        row.appendChild(line('dd','',group.patterns.map(name).join(', ')));
        return row;
      }));
      document.getElementById('reading-scene').textContent=copy(view.scene);
      document.getElementById('reading-unused').textContent=copy(view.unused);
      document.getElementById('reading-rest-box').hidden=!view.rest.length;
      fill('reading-rest',view.rest.map(answerItem));
      fill('result-prompt',[line('p','',copy(view.moment)),line('p','',copy(view.attempt))]);
      updateRelated();
    }
    function neutralUrl(){
      var url=new URL('https://dopabrain.com/shadow-work/');
      url.searchParams.set('lang',window.i18n.currentLang||'en');
      return url.toString();
    }
    function announce(message){
      toast.textContent=message;toast.classList.add('show');
      window.setTimeout(function(){toast.classList.remove('show')},1800);
    }
    function copied(){announce(t('result.copied','Link copied'));track('shadow_reflection_share',Object.assign(context('direct'),{method:'copy'}))}
    function downloadStoryCard(){
      if(!currentResult)return;
      var view=currentResult.view,lang=window.i18n.currentLang||'en';
      var canvas=document.createElement('canvas');
      canvas.width=1080;canvas.height=1920;
      var ctx=canvas.getContext('2d');
      var grad=ctx.createLinearGradient(0,0,1080,1920);
      grad.addColorStop(0,'#0c0b16');grad.addColorStop(0.55,'#211c35');grad.addColorStop(1,'#171426');
      ctx.fillStyle=grad;ctx.fillRect(0,0,1080,1920);
      ctx.fillStyle='rgba(167,139,250,0.16)';ctx.beginPath();ctx.arc(540,470,240,0,Math.PI*2);ctx.fill();
      ctx.textAlign='center';
      ctx.fillStyle='#a78bfa';ctx.font='bold 34px sans-serif';ctx.fillText('DOPABRAIN · SHADOW REFLECTION',540,170);
      ctx.fillStyle='#ffffff';ctx.font=(view.title.length>1?'120px':'160px')+' sans-serif';ctx.fillText(emojiText(),540,525);
      var blocks=[
        {text:titleText(),font:'bold ',size:64,color:'#ffffff',gap:26},
        {text:tallyText(),lang:'en',font:'bold ',size:34,color:'#a78bfa',gap:56}
      ].concat(view.core.map(function(key){return {text:copy(key),font:'',size:42,color:'#f7f3ff',gap:34}}),[
        {text:copy(view.moment),font:'',size:34,color:'#cbd5e1',gap:0,top:30}
      ]);
      // Shrinks the whole text together until it fits between the picture and the address.
      var laid,scale=1,height;
      do{
        height=0;
        laid=blocks.map(function(block){
          var size=Math.round(block.size*scale);ctx.font=block.font+size+'px sans-serif';
          var lines=window.ShadowReading.wrap(block.text,block.lang||lang,function(part){return ctx.measureText(part).width<=880});
          var step=Math.round(size*1.45);height+=(block.top||0)+lines.length*step+block.gap;
          return {lines:lines,size:size,step:step,block:block};
        });
        scale-=0.05;
      }while(height>880&&scale>0.5);
      var y=790;
      laid.forEach(function(row){
        ctx.fillStyle=row.block.color;ctx.font=row.block.font+row.size+'px sans-serif';y+=row.block.top||0;
        row.lines.forEach(function(text){y+=row.step;ctx.fillText(text,540,y)});
        y+=row.block.gap;
      });
      ctx.fillStyle='#94a3b8';ctx.font='bold 30px sans-serif';ctx.fillText('dopabrain.com/shadow-work/',540,1790);
      try{SaveShare.download(SaveShare.png(canvas),'shadow-reflection.png')}catch(_){}
      track('save_image',Object.assign(context('direct'),{save_surface:'result_story_1080x1920'}));
    }

    startBtn.addEventListener('click',function(){start('intro_button')});
    restartBtn.addEventListener('click',function(){track('shadow_reflection_restart',context('direct'));clearResult();show(startScreen)});
    if(downloadCardBtn)downloadCardBtn.addEventListener('click',downloadStoryCard);
    shareBtn.addEventListener('click',function(){
      var value=neutralUrl();
      if(navigator.share&&matchMedia('(pointer: coarse)').matches){
        navigator.share({title:document.title,text:t('result.shareText',''),url:value}).then(function(){track('shadow_reflection_share',Object.assign(context('direct'),{method:'native'}))}).catch(function(){});
        return;
      }
      SaveShare.copy(value).then(function(ok){if(ok)copied()});
    });
    relatedCta.addEventListener('click',function(){
      track('shadow_reflection_related_click',Object.assign(context('direct'),{target_slug:'emotion-iceberg'}));
      if(typeof gtag==='function'){
        gtag('event','content_cta_click',{
          link_id:'shadow_reflection_related_emotion_iceberg',
          link_text:(relatedCta.textContent||'').trim().slice(0,40),
          target_url:relatedCta.href||'',
          source_page:'shadow_work'
        });
      }
    });
    evidence.addEventListener('toggle',function(){if(evidence.open&&!evidenceTracked){evidenceTracked=true;track('shadow_reflection_evidence_open',context('direct'))}});
    themeToggle.addEventListener('click',function(){
      var next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
      document.documentElement.setAttribute('data-theme',next);localStorage.setItem('shadow_reflection_theme',next);
    });
    langSelect.value=window.i18n.currentLang;
    langSelect.addEventListener('change',async function(){
      await window.i18n.setLanguage(this.value);updateRelated();
      if(questionScreen.classList.contains('active'))renderQuestion();
      if(resultScreen.classList.contains('active'))renderResult();
    });

    var savedTheme=localStorage.getItem('shadow_reflection_theme');
    if(savedTheme==='light'||savedTheme==='dark')document.documentElement.setAttribute('data-theme',savedTheme);
    updateRelated();
    var loader=document.getElementById('app-loader');if(loader)loader.classList.add('hidden');
    window.setTimeout(function(){if(document.visibilityState==='visible')track('shadow_reflection_view',context(launch.surface))},500);
    if(launch.auto)window.setTimeout(function(){if(!autoConsumed&&startScreen.classList.contains('active')){autoConsumed=true;start(launch.surface)}},250);
  }

  init().catch(function(error){
    console.error('Shadow reflection init error',error);
    var loader=document.getElementById('app-loader');if(loader)loader.classList.add('hidden');
  });
})();
