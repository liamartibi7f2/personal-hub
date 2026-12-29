/* Small integer pixel surfaces for Silent Library. Only the finished frame crosses
   the browser Canvas boundary. All caches belong to one renderer. */
const SilentRaster=(()=>{
  'use strict';
  const {min,max,round,ceil,floor,sqrt}=Math;
  // ImageData uses RGBA bytes. Pack channels in the host's Uint32 order.
  const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
  const pack=(r,g,b,a)=>little?(a<<24|b<<16|g<<8|r)>>>0:(r<<24|g<<16|b<<8|a)>>>0;
  const alpha=v=>little?v>>>24:v&255;
  const red=v=>little?v&255:v>>>24,green=v=>(v>>>(little?8:16))&255,blue=v=>(v>>>(little?16:8))&255;
  function mix(d,s,f,a){
    return pack(round(red(d)+(red(s)-red(d))*f),round(green(d)+(green(s)-green(d))*f),
      round(blue(d)+(blue(s)-blue(d))*f),a);
  }
  function over(d,s,a){
    if(a>=255)return s;
    if(a<=0)return d;
    // Most translucent pixels (light, haze, hit flashes) land on an opaque
    // background. Interpolate red/blue together, preserving the alpha byte.
    if(little&&d>=0xff000000){
      const k=round(a*256/255),l=256-k;
      const rb=(((s&0xff00ff)*k+(d&0xff00ff)*l)>>>8)&0xff00ff;
      const g=(((s&0xff00)*k+(d&0xff00)*l)>>>8)&0xff00;
      return (0xff000000|rb|g)>>>0;
    }
    if(!d)return pack(red(s),green(s),blue(s),round(a));
    const out=a+alpha(d)*(1-a/255);
    return mix(d,s,a/out,round(out));
  }
  class Surface {
    constructor(width,height,parse){
      this.width=width;this.height=height;this.parse=parse;
      this.image=new ImageData(width,height);
      this.data=new Uint32Array(this.image.data.buffer);
      this.bottom=height;this.stack=[];
      this.columns=new Uint16Array(width);this.zoom=1;this.sourceWidth=0;
      this.x=this.y=0;this.sx=this.sy=this.globalAlpha=1;
    }
    clear(){this.data.fill(0)}
    save(){this.stack.push(this.x,this.y,this.sx,this.sy,this.globalAlpha,this.bottom)}
    restore(){
      const a=this.stack;
      this.bottom=a.pop();this.globalAlpha=a.pop();this.sy=a.pop();this.sx=a.pop();this.y=a.pop();this.x=a.pop();
    }
    translate(x,y){this.x+=x*this.sx;this.y+=y*this.sy}
    scale(x,y){this.sx*=x;this.sy*=y}
    rect(x,y,w,h,col){
      const x0=round(this.x+this.sx*x),x1=round(this.x+this.sx*(x+w));
      const y0=round(this.y+this.sy*y),y1=round(this.y+this.sy*(y+h));
      const l=max(0,min(x0,x1)),r=min(this.width,max(x0,x1));
      const top=max(0,min(y0,y1)),end=min(this.bottom,max(y0,y1));
      const a=alpha(col)*this.globalAlpha;
      if(l>=r||top>=end||a<=0)return;
      const data=this.data;
      for(let j=top*this.width;j<end*this.width;j+=this.width){
        if(a===255){
          if(r-l>16)data.fill(col,j+l,j+r);
          else for(let i=j+l;i<j+r;i++)data[i]=col;
        }else for(let i=j+l;i<j+r;i++)data[i]=over(data[i],col,a);
      }
    }
    tint(color){
      const s=this.parse(color),f=alpha(s)/255,d=this.data;
      for(let i=0;i<d.length;i++)if(d[i])d[i]=mix(d[i],s,f,alpha(d[i]));
    }
    sky(height,stops){
      let k=1;
      for(let y=0;y<this.height;y++){
        const f=min(1,(y+.5)/height);
        if(f>stops[k][0])k++;
        const [u,a]=stops[k-1],[v,b]=stops[k];
        this.data.fill(mix(this.parse(a),this.parse(b),(f-u)/(v-u),255),y*this.width,(y+1)*this.width);
      }
    }
    glow(x,y,r,color,opacity){
      x=round(this.x+x*this.sx);y=round(this.y+y*this.sy);r=round(r*this.sy);
      const s=this.parse(color),a=this.globalAlpha*opacity*alpha(s);
      if(a<=0||r<1)return;
      const data=this.data;
      const intensity=a/r;
      for(let j=max(-r,-y);j<=min(r,this.bottom-y-1);j++){
        const dx=floor(sqrt(r*r-j*j)),row=(j+y)*this.width+x;
        for(let i=max(-dx,-x);i<=min(dx,this.width-x-1);i++){
          data[row+i]=over(data[row+i],s,a-intensity*sqrt(i*i+j*j));
        }
      }
    }
    // Sample strips relative to the whole sprite so a scaled shatter has no seams.
    blit(src,x,y,scale=1,first=0,last=src.height){
      x=round(x+this.x);y=round(y+this.y);
      const left=max(0,-x),right=min(this.width-x,round(src.width*scale));
      const top=max(-y,round(first*scale)),end=min(this.bottom-y,round(last*scale));
      const from=src.data,to=this.data,opacity=this.globalAlpha;
      if(opacity<=0||left>=right||top>=end)return;
      if(src.opaque&&scale===1&&opacity===1){
        if(left===0&&right===this.width&&src.width===right){
          to.set(from.subarray(top*right,end*right),(y+top)*right);
        }else for(let j=top;j<end;j++){
          const row=j*src.width;
          to.set(from.subarray(row+left,row+right),(y+j)*this.width+x+left);
        }
        return;
      }
      const map=this.columns;
      if(scale!==1&&(this.zoom!==scale||this.sourceWidth!==src.width)){
        for(let i=0;i<map.length;i++)map[i]=min(src.width-1,floor((i+.5)/scale));
        this.zoom=scale;this.sourceWidth=src.width;
      }
      for(let j=top;j<end;j++){
        const row=(y+j)*this.width+x,base=(scale===1?j:min(last-1,floor((j+.5)/scale)))*src.width;
        if(scale===1&&opacity===1){
          for(let i=left;i<right;i++){
            const col=from[base+i];
            if(!col)continue;
            to[row+i]=alpha(col)===255?col:over(to[row+i],col,alpha(col));
          }
          continue;
        }
        for(let i=left;i<right;i++){
          const col=from[base+(scale===1?i:map[i])];
          if(!col)continue;
          to[row+i]=opacity===1&&alpha(col)===255?col:over(to[row+i],col,alpha(col)*opacity);
        }
      }
    }
  }
  function create(){
    const colors=new Map(),glyphs=new Map();
    const brush=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    function parse(str){
      let value=colors.get(str);
      if(value!==undefined)return value;
      if(str==='#fff')return 0xffffffff;
      if(str.startsWith('rgba(')){
        const [r,g,b,a]=str.slice(5,-1).split(',').map(Number);
        return pack(r,g,b,round(a*255));
      }
      const raw=parseInt(str.slice(1),16),rgb=str.length===9?raw>>>8:raw;
      value=pack(rgb>>>16,(rgb>>>8)&255,rgb&255,str.length===9?raw&255:255);
      if(colors.size>=2048)colors.clear();
      colors.set(str,value);
      return value;
    }
    function label(c,str,x,y,color,size){
      const key=size+'|'+color+'|'+str;
      let stamp=glyphs.get(key);
      if(!stamp){
        const font='bold '+size+'px "Segoe UI", sans-serif';
        brush.font=font;
        const width=min(c.width-10,ceil(brush.measureText(str).width)+6),height=ceil(size*2)+6;
        brush.canvas.width=width;brush.canvas.height=height;
        brush.font=font;brush.textAlign='center';brush.lineJoin='round';
        brush.lineWidth=2;brush.strokeStyle='#100d22';brush.fillStyle=color;
        const baseline=ceil(size*1.35)+2;
        brush.strokeText(str,width/2,baseline,width-5);brush.fillText(str,width/2,baseline,width-5);
        stamp={width,height,baseline,data:new Uint32Array(brush.getImageData(0,0,width,height).data.buffer)};
        if(glyphs.size>=256)glyphs.delete(glyphs.keys().next().value);
        glyphs.set(key,stamp);
      }
      const u=max(3,min(c.width-3-stamp.width,round(c.x+c.sx*x-stamp.width/2)));
      const v=max(0,min(c.bottom-stamp.height,round(c.y+c.sy*y)-stamp.baseline));
      c.blit(stamp,u-c.x,v-c.y);
    }
    return {layer:(w,h)=>new Surface(w,h,parse),parse,label};
  }
  return {create};
})();
