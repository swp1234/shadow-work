(function(root){
  'use strict';
  // Turns the eight chosen columns (0-5) into locale keys. No randomness, no storage: same answers, same reading.
  var LETTERS=['a','b','c','d','e','f'];
  var GROUPS=[{key:'close',items:[0,2]},{key:'work',items:[1,3,6]},{key:'alone',items:[4,5,7]}];
  var OPEN=4;
  // For each leading reaction: which missing reaction is the most useful one to talk about first.
  var CONTRAST=[[4,2,3,1,5],[4,3,5,0,2],[3,0,5,4,1],[4,2,5,0,1],[0,3,5,1,2],[4,2,3,1,0]];
  var CONTRAST_SPREAD=[4,2,3,1,5,0];

  function pairKey(a,b){return 'depth.pair.'+LETTERS[Math.min(a,b)]+LETTERS[Math.max(a,b)]}
  function groupOf(q){return GROUPS.filter(function(g){return g.items.indexOf(q)>-1})[0]}

  // Up to n questions answered with one of the patterns, taking a new situation group each time while possible.
  function pick(answers,patterns,n,used){
    var out=[];
    while(out.length<n){
      var best=-1,bestCost=99;
      answers.forEach(function(p,q){
        if(patterns.indexOf(p)<0||used.indexOf(q)>-1||out.indexOf(q)>-1)return;
        var cost=out.filter(function(x){return groupOf(x)===groupOf(q)}).length*2+out.filter(function(x){return answers[x]===p}).length;
        if(cost<bestCost){best=q;bestCost=cost}
      });
      if(best<0)break;
      out.push(best);
    }
    return out;
  }

  function sceneKey(answers){
    var sets=GROUPS.map(function(g){return g.items.map(function(q){return answers[q]})});
    function apart(i){return !sets[i].some(function(p){return sets.some(function(s,j){return j!==i&&s.indexOf(p)>-1})})}
    if(sets[0].some(function(p){return sets[1].indexOf(p)>-1&&sets[2].indexOf(p)>-1}))return 'through';
    if(apart(2))return 'alone';
    if(apart(0))return 'close';
    if(apart(1))return 'work';
    return 'mixed';
  }

  function read(answers,counts){
    var rank=[0,1,2,3,4,5].sort(function(x,y){return counts[y]-counts[x]||x-y});
    var a=rank[0],b=rank[1],s1=counts[a],s2=counts[b],s3=counts[rank[2]];
    var mode=s1===8?'all':s1>=5?'clear':s1<=2?'spread':s1===s2?'tie':s2>s3?'lead':'many';
    var title=mode==='spread'?[]:mode==='tie'||mode==='lead'?[a,b]:[a];
    var core=mode==='spread'?['depth.mode.spread']:title.length===2?[pairKey(a,b)]:['depth.one.'+LETTERS[a]];
    if(mode==='clear'&&s2>1&&s2>s3)core.push(pairKey(a,b));

    var evidence;
    if(mode==='spread')evidence=pick(answers,rank.filter(function(p){return counts[p]===s1}),3,[]);
    else if(mode==='tie')evidence=pick(answers,[a],1,[]).concat(pick(answers,[b],1,[]));
    else if(mode==='lead'){evidence=pick(answers,[a],2,[]);evidence=evidence.concat(pick(answers,[b],1,evidence))}
    else evidence=pick(answers,[a],3,[]);

    var odd=-1,oddKey='';
    if(mode!=='spread'){
      answers.forEach(function(p,q){
        if(title.indexOf(p)>-1)return;
        if(odd<0){odd=q;return}
        var now=answers[odd];
        if(counts[p]<counts[now]||(counts[p]===counts[now]&&p===OPEN&&now!==OPEN))odd=q;
      });
      if(odd<0)oddKey='depth.odd.'+(mode==='all'?'all':'tie');
    }

    var lead=a;
    if(mode==='tie')lead=answers.lastIndexOf(a)>answers.lastIndexOf(b)?a:b;
    var wish=mode==='spread'?CONTRAST_SPREAD:CONTRAST[lead];
    var missing=wish.filter(function(p){return counts[p]===0});
    var least=wish.filter(function(p){return title.indexOf(p)<0}).sort(function(x,y){return counts[x]-counts[y]||wish.indexOf(x)-wish.indexOf(y)})[0];
    var other=missing.length?missing[0]:least;

    return {
      mode:mode,title:title,core:core,
      note:mode==='spread'?'':'depth.mode.'+mode,
      order:rank.filter(function(p){return counts[p]>0}),
      evidence:evidence,odd:odd,oddKey:oddKey,
      scene:'depth.scene.'+sceneKey(answers),
      groups:GROUPS.map(function(g){
        var seen=rank.filter(function(p){return g.items.some(function(q){return answers[q]===p})});
        return {key:'depth.group.'+g.key,patterns:seen};
      }),
      unused:'depth.unused.'+(missing.length?LETTERS[missing[0]]:'none'),
      moment:'depth.moment.'+(mode==='spread'?'spread':LETTERS[lead]),
      attempt:'depth.try.'+LETTERS[other],
      rest:answers.map(function(p,q){return q}).filter(function(q){return evidence.indexOf(q)<0&&q!==odd})
    };
  }

  // Lines that fit the width. Chinese and Japanese have no spaces, so they break between words or characters.
  function wrap(text,lang,fits){
    var spaced=lang!=='zh'&&lang!=='ja',units=[];
    if(spaced)units=text.split(/[ \n]+/).filter(Boolean);
    else{
      var parts=typeof Intl!=='undefined'&&Intl.Segmenter?Array.from(new Intl.Segmenter(lang,{granularity:'word'}).segment(text),function(s){return s.segment}):Array.from(text);
      parts.forEach(function(part){
        var last=units[units.length-1];
        if(units.length&&(/^[、。，．！？：；」』）”’…・ー\s]/.test(part)||/[「『（“‘]$/.test(last)))units[units.length-1]=last+part;
        else units.push(part);
      });
    }
    var glue=spaced?' ':'',lines=[],line='';
    units.forEach(function(unit){
      var next=line?line+glue+unit:unit;
      if(fits(next)){line=next;return}
      if(line)lines.push(line);
      line='';
      if(fits(unit)){line=unit;return}
      Array.from(unit).forEach(function(ch){if(line&&!fits(line+ch)){lines.push(line);line=''}line+=ch});
    });
    if(line)lines.push(line);
    return lines;
  }

  root.ShadowReading={read:read,wrap:wrap,letters:LETTERS};
})(typeof window!=='undefined'?window:globalThis);
