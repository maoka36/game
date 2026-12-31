import { inkText } from '../pixel/pixel-text.js';
import { drawPixelMob } from './field-mobs.js';
import { drawPixelTree } from './field-trees.js';
import { defaultSceneManager } from '../../docs/collab/gemini/world/src/scene-registry.js';
import { footprints } from './road/footprints.js';
import { liveCart, drawPixelProp } from './field-props.js';
import { bakeValley } from './field-ground.js';

const height={slime:35,bandit:60,wolfrider:71};
const calm=s=>s.settings?.skipAnim || s.settings?.reduceFlash;

export function installValley(Renderer) {
  for(const base of footprints)defaultSceneManager.registerSegment(base);
  Renderer.prototype.drawValleyCart=function(g,s,passing){
    const {cartX,cartY,ropeCut,cleared}=s.westCart;
    const t=calm(s)?0:this.engine.time;
    const x=passing?.x??cartX,y=passing?.y??cartY;
    const d=Math.hypot(x-this.engine.sim.leader.x,y-this.engine.sim.leader.y);
    if(d>Math.max(this.viewW,this.viewH)+120)return true;
    g.save();
    if(d<43)g.globalAlpha=.5;
    liveCart(g,x,y,passing?t*2:this.engine.cartEvent.wheelAngle,t,!passing&&!ropeCut,!!passing);
    g.restore();
    if(!passing && !cleared)inkText(g,ropeCut?'正在过桥':'车轴卡绳',x,y+29,'#ffecaf');
    return true;
  };
  Renderer.prototype.drawValleyWolf=function(g,w,s){
    const def={art:'wolf',rank:'normal',name:'桥狼',atk:1,radius:20,level:3};
    return this.drawValleyMob(g,{...w,def},s);
  };
  Renderer.prototype.drawValleyOre=function(g,mined){
    const def={art:'vein_iron',rank:'ore',radius:14};
    g.save();
    if(mined)g.globalAlpha=.42;
    drawPixelMob(g,{x:1640,y:2020,def},0);
    g.restore();
    inkText(g,mined?'已采':'露头精钢',1640,2038,'#c5ebff');
  };
  Renderer.prototype.drawValley=function(g,ox,oy,w,h){
    this.terrain??=bakeValley();
    g.save();
    g.imageSmoothingEnabled=false;
    g.drawImage(this.terrain,ox/2,oy/2,w/2,h/2,0,0,w,h);
    g.restore();
  };
  Renderer.prototype.drawValleyProp=function(g,p,s) {
    const t=calm(s)?0:this.engine.time;
    const {x,y}=this.engine.sim.leader;
    // Only fade the piece between the camera and the smith.
    const fire=p.kind==='campfire';
    const close=Math.abs(p.x-x)<(fire?22:65) && p.y>=y && p.y-y<(fire?20:140);
    if(close){g.save();g.globalAlpha=.44;}
    if(p.kind==='windmill')this.drawFieldMill(g,p,s.village.windmillFixed);
    else if(!drawPixelProp(g,p,t) && !drawPixelTree(g,p,t)) {
      if(close)g.restore();
      return false;
    }
    if(close)g.restore();
    return true;
  };
  Renderer.prototype.drawValleyMob=function(g,e,s){
    if(!drawPixelMob(g,e,calm(s)?0:this.engine.time))return false;
    const leader=this.engine.sim.leader;
    const {art,rank,atk,name,level}=e.def;
    const d=Math.hypot(leader.x-e.x,leader.y-e.y);
    const hurt=e.hp<e.maxHp;
    if(d>132 && !hurt && rank!=='boss' && rank!=='elite')return true;
    const x=Math.round(e.x), y=Math.round(e.y)-(rank==='boss'?78:rank==='ore'?48:height[art]||70);
    const danger=atk>leader.atk*.85;
    const attn=rank==='boss' || rank==='elite';
    const color=attn?'#ffcc6f':danger?'#ffb69e':'#fff2ce';
    const label=rank==='ore'||!atk?name:(attn?'★ ':level+'级 ')+name;
    if (Math.abs(leader.x-x)>54 || leader.y<y-12 || leader.y>y+72)
      inkText(g,label,x,y-4,color);
    if(atk>0||hurt){
      const w=attn?56:36;
      g.fillStyle='#271727';g.fillRect(x-w/2-1,y,w+2,5);
      g.fillStyle=attn?'#f16043':danger?'#ffa852':'#9dcc72';
      g.fillRect(x-w/2,y+1,Math.round(w*Math.max(0,e.hp/e.maxHp)),3);
    }
    return true;
  };
}
