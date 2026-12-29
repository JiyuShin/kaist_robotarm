export const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uPhase;
uniform vec4 uRing;  // x: 테 두께, y: 세기, z: 사운드 웨이브 정도(0~1), w: 밝아짐(인사이트)
uniform vec4 uPulse; // x: 펄스 위상(0..1), y: 펄스 세기, z: 목소리 반응(0..1), w: 로봇이 말하는 소리 크기(0..1)
uniform vec4 uCap;   // 큰 캡슐: 중심 x,y(px), 반폭, 반높이
uniform float uCapMix; // 0 구 ~ 1 캡슐
uniform vec2 uHor;   // x: 지평선 화면 정도(0..1), y: 깨어나며 밝아짐(0..1)
uniform float uSoft; // 0 선명 ~ 1 흐리고 밝은 띠가 넓음 (Waiting)
uniform vec4 uTone; // rgb 팔레트 색, a 적용(0 원래 테 ~ 1 그 색의 밝은 띠)
uniform float uListen; // 리스닝일 때 하단 끝에 맺히는 그라디언트(0~1)
uniform float uLip;    // 0 보통 띠 ~ 1 더 얕은 보이스 입력 빛
uniform vec4 uBlob;  // x: 중심 x(0..1), y: 위쪽 끝 y(0..1), z: 반지름(화면 폭 비율), w: 일렁임 정도
uniform vec4 uBlob3; // 세 번째 구 (방향대로 다시 볼 때)
uniform vec4 uBlob2; // 두 번째 구: x, y, z 같은 뜻, w: 존재(0..1). 갈라질 때 쓴다
uniform vec4 uL[9]; uniform vec4 uK[9];
uniform vec4 uP[10];  // 캡슐 버튼: 중심 x,y(px), 반폭, 반높이
uniform vec4 uPS[10]; // 캡슐 버튼: 종류(0 오른쪽 빛, 2 왼쪽 빛, 3 테두리형, 4 테두리형 파랑), 보임(0..1), 씨앗, 생성 하이라이트(0..1)

// ── 노이즈 ──
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}
float gnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
const mat2 ROT=mat2(.8,.6,-.6,.8);
float fbm3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*gnoise(p);p=ROT*p*1.9;a*=.5;}return v;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}

// ── 색 (선형 공간) ──
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 srgb(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
// 테의 띠: 0 = 맨 바깥(주황) → 분홍 → 밝은 분홍 → 파랑 → 1 = 안쪽 남색
vec3 rim(float t){
  float s=uSoft;
  vec3 O=lin(vec3(1.,.47,.29)), P=lin(vec3(.97,.66,.82)), W=lin(vec3(.96,.84,.9)), B=lin(vec3(.27,.52,.8)), N=lin(vec3(.13,.16,.27));
  vec3 c=mix(O,P,smoothstep(0.,.06+.06*s,t));
  c=mix(c,W,smoothstep(.06+.02*s,.15+.08*s,t));
  c=mix(c,B,smoothstep(.17+.28*s,.45+.45*s,t));
  return mix(c,N,smoothstep(.5+.45*s,1.2+.4*s,t));
}
vec3 glowA(float t){ // 가운데 캡슐: 복숭아·분홍 → 파랑
  vec3 C=lin(vec3(1.,.72,.62)),P=lin(vec3(.95,.6,.82)),B=lin(vec3(.33,.55,.9));
  return mix(mix(C,P,smoothstep(0.,.45,t)),B,smoothstep(.45,1.,t));}
vec3 violet(float t){vec3 P=lin(vec3(.92,.58,.86)),L=lin(vec3(.62,.5,.95)),R=lin(vec3(.35,.45,.9));
  return mix(mix(P,L,smoothstep(0.,.5,t)),R,smoothstep(.5,1.,t));}
vec3 cool(float t){vec3 L=lin(vec3(.55,.72,1.)),R=lin(vec3(.3,.52,.88)),B=lin(vec3(.2,.3,.6));
  return mix(mix(L,R,smoothstep(0.,.5,t)),B,smoothstep(.5,1.,t));}
// 밝기 결은 유지하고 색조만 팔레트로 바꾼다. 어두운 색도 띠에서는 빛으로 읽히게 한다
vec3 hueTint(vec3 c){
  float a=uTone.a; if(a<.001) return c;
  vec3 tone=lin(uTone.rgb);
  float mx=max(tone.r,max(tone.g,tone.b));
  vec3 hue=tone/max(mx,.001);
  float l=max(c.r,max(c.g,c.b));
  return mix(c,hue*max(l,.16),a);
}

// 구 하나까지의 거리 (바깥 +, 안쪽 -). 낮은 주파수의 물결만 겹쳐 매끈하게 일렁인다
float blobDist(vec2 px,vec3 b,float m,float seed,float ph){
  float W=uRes.x,H=uRes.y;
  float R0=b.z*W;
  vec2 c0=vec2(b.x*W,b.y*H+R0);
  vec2 dv=px-c0; float ang=atan(dv.y,dv.x);
  vec2 dir=vec2(cos(ang),sin(ang));       // 각도 대신 방향으로 노이즈를 읽어 이음매가 없다
  float k=sin(2.*ang+ph*.31+seed)*.03+sin(3.*ang-ph*.23+1.+seed)*.022+sin(4.*ang+ph*.17+2.)*.01
         +gnoise(dir*1.1+vec2(ph*.11,-ph*.08)+seed)*.06+gnoise(dir*2.+ph*.25)*.012*uPulse.z;
  return (length(dv)-R0*(1.+m*k))/H;
}
// 부드러운 합집합: 두 구가 가까우면 끈적하게 이어진다 (gooey)
float sdRound(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}

void main(){
  float W=uRes.x,H=uRes.y,M=min(W,H);
  vec2 px=vec2(gl_FragCoord.x,H-gl_FragCoord.y);
  vec2 uv=px/M;
  float ph=uPhase;

  // 바탕: 거의 검은 남색, 아래로 갈수록 조금 푸르게
  vec3 col=mix(lin(vec3(.098,.11,.135)),lin(vec3(.11,.125,.18)),px.y/H);
  float hz=uHor.x, wk=uHor.y;
  float hb=.5+.5*sin(uTime*1.15-1.57); hb=hb*hb*(3.-2.*hb);  // 지평선의 숨: 약 5.5초에 한 번, 크게 밝아졌다 돌아온다
  vec3 sky=mix(lin(vec3(.055,.06,.095)),lin(vec3(.16,.19,.32)),smoothstep(.05,.62,px.y/H));
  col=mix(col,sky*(.9+.16*hb+.5*wk),hz);                   // 하늘도 함께 숨 쉰다

  // ── 펄스 ──
  float pp=uPulse.x, amt=uPulse.y;
  float env=.5-.5*cos(6.2831853*pp);            // 부드럽게 차오르고 부드럽게 가라앉는다
  env=env*env*(3.-2.*env);
  float voice=uPulse.z*.25*(.5+.5*gnoise(vec2(uTime*.45,1.7)));   // 듣는 중: 아주 느린 밝기 흔들림
  float beat=env+voice+uPulse.w*1.4;   // 로봇이 말할 때: 테가 말소리에 맞춰 밝아졌다 가라앉는다

  // ── 큰 원호 (테) ──
  // ── 블롭: 큰 구. 두 번째 구가 있으면 끈적하게 갈라지고 이어진다 ──
  float m=uBlob.w*.2;
  float d1=blobDist(px,uBlob.xyz,m,0.,ph);
  float d2=blobDist(px,uBlob2.xyz,m,3.7,ph)+(1.-uBlob2.w)*3.;
  float d=smin(d1,d2,.11*uBlob2.w+.001);
  float d3=blobDist(px,uBlob3.xyz,m,7.1,ph)+(1.-uBlob3.w)*3.;
  d=smin(d,d3,.11*uBlob3.w+.001);
  // 사운드 웨이브: 거의 일직선인 거대한 블롭의 테두리 일부가 소리처럼 출렁인다 (양 끝은 잔잔)
  float xn=px.x/W;
  float taper=pow(sin(3.1415927*clamp(xn,0.,1.)),1.6);
  float sw=(.2+.8*taper)*(.045*sin(xn*3.4+uTime*.32)+.022*sin(xn*5.7-uTime*.45+1.3)+.008*sin(xn*9.-uTime*.6));   // 크고 느린 굴곡
  d+=uRing.z*sw;
  // 구 → 큰 캡슐: 키워드를 두르는 캡슐 모양으로 바뀐다 (가장자리는 아주 살짝만 일렁임)
  if(uCapMix>.001){
    vec2 cp=px-uCap.xy;
    float dc=sdRound(cp,uCap.zw,uCap.w)/H;          // 반듯한 캡슐
    float cm=smoothstep(0.,1.,uCapMix);
    d=mix(d,dc,cm);
  }
  float band=uRing.x*1.55*(1.+.5*uSoft)*mix(1.,.42,uCapMix)*mix(1.,.2,hz);   // 지평선에서는 흰 띠를 얇게
  float bw=.0015+.02*uSoft;
  float inside=smoothstep(bw,-bw,d);  // 경계 (Waiting에서는 흐리게)
  // 원 안의 흐름장: 도메인 워핑으로 색 띠가 안쪽에서 천천히 밀려들고 빠져나간다
  vec2 fq=uv*.6+vec2(ph*.035,-ph*.028);
  vec2 wq=vec2(gnoise(fq*1.2+ph*.05),gnoise(fq*1.2+vec2(5.2,1.3)-ph*.045));
  float fl=fbm3(fq+1.7*wq);
  float fl2=fbm3(fq*1.4-1.2*wq+vec2(3.1,7.7)+ph*.03);
  float tb=-d/band;
  float t=clamp(tb+(fl*.75+fl2*.25)*smoothstep(.15,.7,tb),0.,2.);  // 테 근처는 또렷하게, 안쪽만 흐른다
  vec3 rc=hueTint(rim(t));   // 카운트 톤은 테의 주색만 바꾼다
  float ia=inside*smoothstep(2.,.6,t)*uRing.y*(1.-.35*hz);
  col=mix(col,rc,clamp(ia*(1.-hz*.28*(1.-hb)),0.,1.));
  // 깊은 안쪽: 남색 위로 파랑·자주 그라디언트가 일렁인다
  vec3 deep=mix(lin(vec3(.13,.16,.29)),lin(vec3(.24,.36,.62)),smoothstep(-.3,.3,fl));
  deep=mix(deep,lin(vec3(.42,.28,.44)),smoothstep(-.15,.35,fl2)*.7);
  col=mix(col,deep,inside*smoothstep(.5,1.4,t)*.9);
  // 바깥: 주황 테 끝이 얇게 번진다
  float oa=(1.-inside)*(exp(-max(d,0.)/(.005+.025*uSoft))*.9+exp(-max(d,0.)/(.05+.05*uSoft))*.16)*uRing.y*(1.+amt*.45*beat)*(1.-hz*.28*(1.-hb));
  col=mix(col,lin(vec3(1.,.5,.32)),clamp(oa,0.,1.));
  // 지평선 위의 대기: 복숭아 → 분홍 → 라벤더로 위로 번지고, 숨 쉬듯 높이와 밝기가 오르내린다
  if(hz>.001){
    float od=max(d,0.);
    float hgt=.09+.06*hb+.12*wk;
    vec3 ac=mix(lin(vec3(1.,.62,.45)),lin(vec3(.93,.58,.72)),smoothstep(0.,.05,od));
    ac=mix(ac,lin(vec3(.42,.45,.78)),smoothstep(.04,.22,od));
    float at=exp(-od/hgt)*(1.-inside);
    col=mix(col,ac,clamp(at*hz*(.32+.32*hb+.45*wk),0.,1.));
    // 지평선 아래는 어둡게 가라앉는다
    col=mix(col,lin(vec3(.04,.045,.075)),inside*hz*smoothstep(-.02,.26,-d)*(.85-.3*wk));   // 아래는 부드럽게 어두워진다
  }
  // 펄스 파동: 테에서 출발해 안쪽으로 번진다
  // 테 자체의 발광
  // 글로우: 테 주변이 천천히 밝아졌다 어두워진다 (형태·두께는 그대로)
  col+=hueTint(rim(.1))*(exp(-abs(d)/(.01+.04*uSoft))*(.18+.12*uSoft)+exp(-abs(d)/.06)*.1*amt*beat)*uRing.y*(1.+amt*.5*beat);

  // ── 아래쪽 자주빛 ──
  vec2 bq=(px-vec2(.52*W,1.04*H))/vec2(.42*W,.26*H);
  float bl=exp(-dot(bq,bq)*1.4)*(.5+.08*sin(ph*.4));
  col=mix(col,lin(vec3(.34,.23,.32)),bl*.8);

  // 리스닝: 맨 아래 끝에 살구 → 분홍 → 파랑 빛이 얇게 맺힌다
  if(uListen>.001){
    float up=1.-px.y/H;
    float pool=exp(-up*up*mix(10.,80.,uLip));
    float lip=exp(-up*up*mix(36.,180.,uLip));
    float x=px.x/W;
    vec3 peach=hueTint(lin(vec3(1.,.55,.4))), pink=hueTint(lin(vec3(1.,.74,.86))), blue=hueTint(lin(vec3(.5,.68,1.)));
    vec3 g=mix(peach,pink,smoothstep(.05,.38,x));
    g=mix(g,blue,smoothstep(.42,.7,x));
    float side=smoothstep(0.,.06,x)*(1.-smoothstep(.94,1.,x));
    col+=g*uListen*side*(pool*.7+lip*1.35)*(.94+.06*sin(uTime*1.2));
  }

  // ── 화면 가장자리의 옅은 빛 ──

  // ── 빛 덩어리 (가운데 캡슐 / 사람들이 보는 곳 / 묶음) ──
  for(int i=0;i<9;i++){
    vec4 L=uL[i]; vec4 K=uK[i];
    if(K.y<.01) continue;
    vec2 c=(px-vec2(L.x*W,L.y*H))/H/vec2(L.z,L.w);
    vec2 w=vec2(fbm3(c*.8+float(i)*4.1+ph*.12),fbm3(c*.8-float(i)*2.7-ph*.1));
    float cap=K.z; float isCap=step(.01,cap); float fi=float(i);
    c-=isCap*vec2(.07*sin(ph*.19+fi)+.03*sin(ph*.43),.05*cos(ph*.23+fi*1.7));
    cap*=1.+.16*sin(ph*.37)+.07*sin(ph*.71+1.3);
    c.y+=isCap*(.10*sin(c.x*1.9+ph*.55)+.05*sin(c.x*3.7-ph*.8));
    c.y*=1.+isCap*(.12*sin(ph*.29+c.x*1.2));
    c.x*=1.+isCap*(.06*cos(ph*.33));
    float haze=K.w;   // 1이면 떠 있는 빛 블롭을 크게 흐린다
    c+=w*mix(.08,.3,isCap)*(1.-haze);
    float r=length(vec2(c.x-clamp(c.x,-cap,cap),c.y));
    float tt=clamp(r,0.,1.);
    float al=K.y*mix(exp(-r*r*2.6)*smoothstep(1.25,.2,r),exp(-r*r*.055)*.5,haze);
    vec3 pale=lin(vec3(1.,.953,.996));   // #FFF3FE, 떠 있는 미니 블롭
    vec3 lc=pale;
    if(K.x<5.5){
      if(K.x<.5) lc=glowA(tt);
      else if(K.x<1.5) lc=violet(tt);
      else if(K.x<2.5) lc=cool(tt);
      else if(K.x<3.5) lc=rim(.04+tt*.5);          // 테두리 색 전체
      else if(K.x<4.5) lc=mix(rim(0.),rim(.07),tt); // 테두리의 주황
      else lc=mix(rim(.48),rim(.72),tt);            // 테두리의 파랑
    }
    col+=lc*al*(K.x>5.5?.28:.42);         // 미니 블롭은 거의 흰 색이라 약하게 쌓는다
  }

  // 인사이트: 유일하게 밝아지는 화면
  col=mix(col,col*1.35+lin(vec3(.03,.035,.06)),uRing.w*.6);

  // ── 캡슐 버튼: 끝에 고인 빛이 천천히 일렁이고, 테두리에 얇은 하이라이트와 바깥 글로우 ──
  vec3 PEACH=lin(vec3(1.,.74,.58)),PNK=lin(vec3(.98,.72,.88)),BLU=lin(vec3(.12,.42,.95)),NAV=lin(vec3(.035,.04,.1));
  for(int i=0;i<10;i++){
    vec4 P=uP[i]; vec4 S=uPS[i];
    if(S.y<.01) continue;
    vec2 lp=px-P.xy; float hw=P.z, hh=P.w;
    float sd=sdRound(lp,vec2(hw,hh),hh);
    if(sd>hh*2.) continue;
    float a=S.y;
    float br=1.+.06*sin(uTime*1.1+S.z*3.);
    if(S.x>4.5){
      // 밝은 채움: 흰색 → 연분홍, 은은한 글로우
      float tx=clamp(lp.x/hw*.5+.5,0.,1.);
      vec3 lf=mix(lin(vec3(1.,.98,.99)),lin(vec3(.96,.83,.9)),smoothstep(.1,1.,tx));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,lf,fa);
      col+=PNK*exp(-max(sd,0.)/(hh*.45))*.18*a*br;
    } else if(S.x>2.5){
      // 테두리형: 어두운 몸통 + 그라디언트 링
      float tx=clamp(lp.x/hw*.5+.5,0.,1.);
      vec3 rc=S.x>3.5? mix(mix(PNK,lin(vec3(.8,.75,.95)),smoothstep(.2,.6,tx)),BLU,smoothstep(.55,1.,tx))
                     : mix(mix(lin(vec3(.42,.44,.54)),PNK,smoothstep(.2,.7,tx)),lin(vec3(1.,.55,.36)),smoothstep(.65,1.,tx));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,lin(vec3(.1,.11,.155)),fa);
      col=mix(col,rc,exp(-abs(sd+1.2)/1.1)*a*.95);
      col+=rc*exp(-max(sd,0.)/(hh*.4))*.14*a*smoothstep(-hw,hw,lp.x)*br;
    } else {
      float xl=S.x>1.5? -lp.x : lp.x;   // 2 = 왼쪽 끝에 빛
      // 빛의 형태: 오른쪽 끝의 둥근 모양을 그대로 왼쪽으로 옮긴 곡선들 ")))" 을 따라 색 띠가 겹친다
      float cx=hw-hh;                                             // 오른쪽 반원의 중심
      float arcX=cx+sqrt(max(hh*hh-lp.y*lp.y,0.));                // 이 높이에서 오른쪽 끝의 x
      float n=fbm3(lp/hh*.5+vec2(uTime*.14+S.z,uTime*.09));
      // 0 = 오른쪽 끝 → 1 = 끝에서 '캡슐 높이 2.5배' 떨어진 곳 (짧은 캡슐은 캡슐 길이).
      // 길이 비율로 재면 긴 캡슐일수록 밝은 띠가 넓어져 글자 끝이 흰빛·분홍 위에 놓인다 → 끝에만 고이게
      float u=(arcX-xl)/min(2.*hw,5.*hh)/br+n*.06+(abs(lp.y)/hh)*.04;
      vec3 ORG=lin(vec3(1.,.56,.36)),WHT=lin(vec3(1.,.93,.95)),PK=lin(vec3(1.,.72,.88)),DBL=lin(vec3(.06,.42,.78)),BOD=lin(vec3(.025,.03,.07));
      // 레퍼런스처럼: 끝 주황 → 흰빛 → 분홍 → 파랑, 그리고 가장 넓은 어두운 몸통 (왼쪽 절반 이상)
      vec3 au=ORG;
      // 경계를 아주 넓게 겹쳐 색끼리 흐릿하게 번진다
      au=mix(au,WHT,smoothstep(-.02,.09,u));
      au=mix(au,PK,smoothstep(.02,.2,u));
      au=mix(au,DBL,smoothstep(.1,.36,u));
      au=mix(au,BOD,smoothstep(.24,.62,u));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,au,fa);
      float side=smoothstep(-hw*.3,hw,xl);
      col+=mix(lin(vec3(.22,.24,.36)),PNK,side)*exp(-abs(sd+.9)/1.)*.32*a;           // 테두리 하이라이트
      col+=mix(BLU,PNK,.55)*exp(-max(sd,0.)/(hh*.45))*.3*a*side*(1.-fa)*br;           // 바깥 글로우
    }
    // 생성 하이라이트: 점에서 캡슐로 자라는 동안 빛나는 테두리 (스케치의 초록 테두리 자리)
    float hl=S.w*a;
    col+=mix(PNK,PEACH,.45)*(exp(-abs(sd+1.)/1.4)*.95+exp(-max(sd,0.)/(hh*.55))*.35)*hl;
  }

  col=col/(1.+col*.25);                 // 부드러운 톤 매핑
  col=srgb(col);
  float g=ign(gl_FragCoord.xy+fract(uTime*7.31)*vec2(113.,71.))-.5;
  col+=g*.03;
  gl_FragColor=vec4(col,1.);
}`;

export const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
