// 160×52 strip at the head of a page. Keep a single live clock per open page.
export function firelight(id,still,kit=false) {
  return canvas=>{
    canvas.classList.add('town-cut');
    canvas.width=160;
    canvas.height=52;
    const g=canvas.getContext('2d');
    const night='#181629', edge='#211a28';
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
    function pine(x,y,h) {
      rect(x-1,y-h,2,h,night);
      for(let i=1;i<5;i++)rect(x-i*2,y-h+i*4,i*4+1,6,night);
    }
    function draw(t){
      const frost=id==='keep', flame=Math.sin(t*1.8);
      rect(0,0,160,52,frost?'#28324f':'#342944');
      for(let i=0;i<5;i++)rect(0,10+i*5,160,5,(frost?
        ['#384363','#445672','#456580','#578099','#739199']:
        ['#503852','#66435a','#995759','#c5785d','#efac69'])[i]);
      for(let i=0;i<39;i++)rect((i*59)%160,(i*11)%17,1,1,i%4?'#947083':'#ffe9ae');
      rect(112,5,9,9,'#ffdf99');rect(115,4,8,8,frost?'#28324f':'#342944');
      for(let i=0;i<160;i+=2){
        const y=24+Math.floor(Math.sin(i*.09)*4+Math.cos(i*.23)*2);
        rect(i,y,2,31-y,'#423653');
        if(frost || id==='pit')rect(i,y,2,3,'#9ab6ca');
      }
      rect(0,30,160,22,'#332639');
      if(id==='mill'){
        rect(24,14,10,18,'#241f32');rect(22,14,14,3,'#16142a');rect(28,23,2,4,'#ffc15c');
        for(let i=1;i<10;i++)for(const d of [-1,1]){
          rect(28+i*d,14+i*d,3,2,'#251c2c');rect(28-i*d,14+i*d,3,2,'#251c2c');
        }
      } else if(id==='ford'){
        rect(0,29,160,7,'#615071');
        for(let i=0;i<23;i++)rect((i*21+t%4)%160,29+i%7,i%6+1,1,'#cc8865');
        rect(0,22,50,3,edge);for(let i=0;i<4;i++)rect(6+i*13,24,3,8,edge);
      } else if(frost){
        rect(9,22,39,10,edge);
        for(let i=0;i<3;i++){
          rect(9+15*i,14,9,18,edge);rect(8+15*i,13,11,2,'#d1eaf4');rect(12+15*i,18,2,4,'#ffc95c');
        }
      } else {
        rect(15,12,3,20,edge);rect(37,12,3,20,edge);rect(10,12,35,4,edge);rect(25,15,1,10,edge);rect(23,21,5,5,'#609cb8');rect(24,22,3,3,'#bdffff');
      }
      for(const x of [0,52,61,134,148,157])pine(x,36,25+x%9);
      rect(0,36,160,16,night);
      for(let i=0;i<4;i++)rect(39+8*i,41-2*i,86-i*16,6,['#372438','#603140','#8e4036','#d2693d'][i]);
      for(let i=0;i<12;i++){
        const x=78+Math.cos(i*.524)*13, y=40+Math.sin(i*.524)*4;
        rect(x-2,y,6,4,'#362037');rect(x-2,y,5,2,i>6?'#cc693c':'#8c5051');
      }
      for(let i=0;i<13;i++){
        const y=39-i, x=78+Math.sin(t+i*.4)*i*.22;
        rect(x-8+i/2,y,16-i,1,'#f57629');if(i<9)rect(x-5+i/2,y,11-i,1,'#ffdf62');
        if(i<5)rect(x-3+i/2,y,6-i,1,'#fff9c6');
      }
      for(let i=0;i<5;i++)rect(71+i*3+flame,28-(i*7+t*2)%17,1,2,'#ffba52');
      // The smith seen from behind with a cup warming between both hands.
      rect(95,39,24,6,edge);rect(97,39,22,2,'#965138');
      rect(101,23,14,17,edge);rect(101,26,11,12,'#473049');rect(101,26,2,12,'#ca6843');
      rect(98,14,15,11,edge);rect(101,12,10,2,edge);rect(97,17,15,6,'#30365b');
      rect(99,14,10,3,'#485781');rect(99,15,5,1,'#c18e6c');rect(96,19,3,6,'#ffb264');
      rect(99,24,16,3,'#369497');rect(99,24,6,1,'#b7deb5');rect(112,27,4,9,'#276071');
      rect(95,31,8,5,'#733c32');rect(94,30,5,3,'#efa267');rect(91,27,6,4,'#bd7a47');rect(90,26,8,1,'#ffd47f');
      rect(93,22+flame,1,3,'#dcbba2');rect(94,20+flame,1,2,'#947979');
      if(frost)for(let i=0;i<31;i++)rect((i*41+160-t%160)%160,(i*17+t)%50,1,1,'#d4e7ed');
      if(kit) {
        const cards={
          mill:['####..####','####..####','.###..###.','.###..###.','.###..###.','.###..###.','.###..###.','####..####'],
          ford:['...####...','..######..','.########.','..######..','.########.','..######..','.########.','..######..'],
          pit:['....##....','..######..','.########.','.########.','##########','.##....##.','.##....##.','.##....##.'],
          keep:['##......##','###....###','##########','##########','.########.','.########.','.########.','..######..']
        };
        rect(10,8,38,36,'#191425');rect(11,9,36,34,'#996342');rect(12,10,34,32,'#332534');
        cards[id].forEach((row,j)=>[...row].forEach((cell,i)=>{
          if(cell==='#')rect(14+i*3,14+j*3,3,3,[0,7].includes(j)?'#e6ad54':
            ['#8aa8b4','#d4e7de','#8595aa','#576184','#adcad0'][i%5]);
        }));
        rect(16,14,1,1,'#fff4c1');rect(42,37,1,1,'#fff4c1');
      }
    }
    draw(0);
    if(still)return;
    let tick=0;
    const timer=setInterval(()=>draw(++tick),150);
    return ()=>clearInterval(timer);
  };
}
