// Original illustrations drawn locally, with a shared pastel palette.
function drawPicture(canvas) {
  const ctx = canvas.getContext('2d');
  const scene = canvas.dataset.art;
  const hero = scene === 'hero';
  canvas.width = hero ? 640 : 320;
  canvas.height = hero ? 440 : 190;
  const {width, height} = canvas;
  const ink = '#4d3958', pink = '#f4a9c3', mint = '#acdacf', lilac = '#b79ce3', gold = '#f9cc79';
  function oval(x,y,rx,ry,color,rotation=0) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);
    ctx.fillStyle=color; ctx.fill();
  }
  function box(x,y,w,h,color,r=10) {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=color; ctx.fill();
  }
  function line(points,color,w=3) {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    points.slice(1).forEach(point=>ctx.lineTo(...point));
    ctx.strokeStyle=color; ctx.lineWidth=w; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke();
  }
  function label(text,x,y,size,color=ink) {
    ctx.font='bold '+size+'px sans-serif'; ctx.textAlign='center'; ctx.fillStyle=color; ctx.fillText(text,x,y);
  }
  function flower(x,y,s,color) {
    line([[x,y],[x,y+s*2.3]],'#67a895',s/5);
    oval(x+s*.36,y+s*1.5,s*.55,s*.2,'#80b9a1',-.6);
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*2/5;
      oval(x+Math.cos(a)*s*.7,y+Math.sin(a)*s*.7,s*.53,s*.53,color);
    }
    oval(x,y,s*.39,s*.39,'#ffdb85');
  }
  function animal(x,y,s,type) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    const rabbit=type==='rabbit', fur=rabbit?'#fff5ee':'#d6a886';
    oval(0,68,69,10,'#8363aa26');
    oval(0,38,43,40,fur);
    if(rabbit) {
      oval(-28,-64,17,46,fur,-.25); oval(22,-65,16,45,fur,.19);
      oval(-29,-68,8,32,'#f6bbce',-.25); oval(23,-69,7,30,'#f6bbce',.19);
    } else {
      oval(-40,-34,20,21,fur); oval(40,-34,20,21,fur);
      oval(-40,-34,11,12,'#f0c9ac'); oval(40,-34,11,12,'#f0c9ac');
    }
    oval(0,-4,58,44,fur);
    oval(-18,-6,4,6,ink);oval(18,-6,4,6,ink);
    oval(-31,7,8,4,pink);oval(31,7,8,4,pink);
    oval(0,5,5,3,ink);line([[-7,12],[-3,15],[0,12],[4,15],[8,12]],ink,2);
    box(-31,33,62,31,rabbit?lilac:mint,11);
    oval(-40,45,12,9,fur,-.3);oval(40,45,12,9,fur,.3);
    if(rabbit) flower(0,44,6,'#fff9e8'); else label('♥',0,54,16,'#426a60');
    ctx.restore();
  }
  function child(x,y,s,color,skin='#f4c7a8') {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    box(-22,5,44,42,color,14);
    oval(0,-14,21,23,ink);oval(0,-10,17,18,skin);
    oval(-8,-23,15,8,ink,-.32);oval(-6,-10,2,2,ink);oval(6,-10,2,2,ink);
    line([[-4,-3],[0,0],[4,-3]],ink,1.6);
    ctx.restore();
  }
  function book(x,y) {
    box(x-42,y,84,48,lilac,8);box(x-36,y-5,72,44,'#fff9ef',6);
    line([[x,y-4],[x,y+39]],lilac,2);
    for(const dy of [8,17,26]) {
      line([[x-28,y+dy],[x-9,y+dy]],'#c7b5e3',2);
      line([[x+9,y+dy],[x+28,y+dy]],'#c7b5e3',2);
    }
  }
  if(hero) {
    oval(332,216,193,162,'#f3e4ff'); oval(330,217,151,126,'#fde7f3');
    oval(310,348,253,55,'#d6eee1');oval(420,362,118,32,'#c5e6d7');
    oval(270,371,143,23,'#fff5df');
    for(const [x,y,s,c] of [[101,310,15,pink],[145,346,9,lilac],[512,282,15,pink],[544,329,12,lilac],[479,347,11,'#f6aa95'],[196,382,9,pink],[418,391,10,'#f6aa95']]) flower(x,y,s,c);
    animal(261,247,1.37,'rabbit');animal(403,268,1.11,'bear');book(323,330);
    label('✦',144,190,34,'#bc99da');label('✧',514,182,39,'#bd92d4');
    label('✦',400,107,23,'#ed94bb');label('✧',187,100,27,'#dda0bf');
    return;
  }
  if(scene==='garden' || scene==='seed') {
    box(0,0,width,height,'#efe5fa',20);oval(160,182,155,56,'#ccead9');
    if(scene==='garden') {
      flower(160,73,36,pink); flower(77,115,12,lilac); flower(245,107,15,'#fff0b6');
    } else {
      oval(160,151,28,9,'#b4948b');
      line([[160,149],[160,120]],'#67a895',4);
      oval(151,123,12,5,'#80b9a1',.5);
      oval(169,116,12,5,'#80b9a1',-.5);
      label('✧',183,96,20,'#a078b9');
    }
    return;
  }
  if (scene.startsWith('cue:')) {
    box(0,0,width,height,'#f4eafa',20);
    oval(160,152,113,19,'#dbc9ed');
    const symbols=scene.slice(4).split(' ');
    symbols.forEach((symbol,i)=>{
      const x=160+(i-(symbols.length-1)/2)*Math.min(66,240/symbols.length);
      oval(x,91,34,35,i%2?'#e1f4eb':'#fff2e8');
      ctx.font=(symbols.length>3?'34':'42')+'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle=ink;
      ctx.fillText(symbol,x,91);
    });
    return;
  }
  const n=Number(scene);
  box(0,0,width,height,['#fff0e8','#eee6fb','#e6f5ef'][n%3],18);
  oval(160,151,113,17,'#765a9614');
  if(n===0) {
    ctx.save();ctx.translate(125,94);ctx.rotate(-.16);
    box(-48,-31,102,70,lilac);box(-33,-37,100,70,pink);box(-22,-43,100,70,gold);ctx.restore();
    box(210,78,30,63,mint,7);box(215,68,20,18,'#559d88',5);
    line([[65,125],[123,83]],ink,6);line([[67,114],[122,133]],ink,6);
    oval(58,130,10,10,'#fff');oval(58,109,10,10,'#fff');
  } else if(n===1) {
    box(109,27,148,87,'#73b09d');box(119,38,128,64,'#97cbb9');
    line([[176,61],[218,61]],'#fff5ee');line([[176,76],[229,76]],'#fff5ee');
    child(145,92,.96,pink);child(65,141,.72,lilac);child(245,141,.72,gold);
  } else if(n===2) {
    child(159,70,.91,gold);child(92,115,.85,lilac);child(229,115,.85,mint);
    oval(160,133,54,26,'#c68fac');box(137,113,45,29,'#fff8e9',5);
    line([[143,133],[158,119],[174,129]],'#80baa5');
  } else if(n===3) {
    [81,159,237].forEach((x,i)=>{child(x,110,.75,[pink,mint,lilac][i]);oval(x,47,16,16,'#fff9ef');label(i+1,x,54,20);});
  } else if(n===4 || n===5) {
    box(107,29,107,132,lilac,12);box(117,39,87,111,'#fff8ed',7);box(141,23,39,19,pink,6);
    for(const y of [66,91,116]) {
      line([[129,y],[134,y+5],[141,y-4]],'#488a78');
      line([[150,y],[188,y]],'#a995bc');
    }
    if(n===5) line([[206,126],[247,66]],'#e992ab',12);
    else label('♥',78,102,30,'#b873a1');
  } else if(n===6) {
    child(160,86,1.15,lilac);book(160,108);
    label('✦',91,69,30,'#ab70b6');label('✧',223,93,28,'#ab70b6');
  } else {
    child(104,104,.9,pink); child(215,104,.9,mint);
    line([[123,119],[154,99],[164,99],[194,119]],'#a17492',7);
    label('♥',160,70,33,'#b873a1');
  }
}
