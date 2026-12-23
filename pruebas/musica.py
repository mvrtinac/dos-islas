# Música de fondo original de Dos islas: flauta suave, ocarina y colchón de vientos sobre olas.
# Uso: python3 musica.py salida.wav  (luego: ffmpeg -i salida.wav -b:a 112k mar.mp3)
import numpy as np,wave,sys
SR=44100; BPM=60; b=60/BPM; N=int(64*b*SR); L=np.zeros(N);R=np.zeros(N); rng=np.random.default_rng(11)
f=lambda m:440*2**((m-69)/12)
def add(x,t,pan,g):
    i=(int(t*SR)+np.arange(len(x)))%N   # la cola da la vuelta: loop sin corte
    np.add.at(L,i,x*g*np.cos(pan*np.pi/2)); np.add.at(R,i,x*g*np.sin(pan*np.pi/2))
def soplo(n,m,ancho):                   # aire: ruido angosto alrededor de la nota
    X=np.fft.rfft(rng.normal(size=n)); q=np.fft.rfftfreq(n,1/SR); X*=np.exp(-((q-f(m)*1.5)/(f(m)*ancho))**2); x=np.fft.irfft(X,n); return x/x.std()
def viento(m,d,arm,ataque,aire,vib):
    n=int((d+.9)*SR); t=np.arange(n)/SR
    env=np.clip(t/ataque,0,1); env=env*env*(3-2*env)*np.where(t>d,np.exp(-(t-d)*5),1)*np.clip((d+.9-t)/.1,0,1)
    v=vib*np.clip((t-.6)/1.2,0,1)*np.sin(2*np.pi*4.6*t+rng.uniform(0,6)); fase=2*np.pi*f(m)*np.cumsum(1+v)/SR
    x=sum(a*np.sin((k+1)*fase) for k,a in enumerate(arm)); return (x*(1+12*v)+aire*soplo(n,m,.8))*env
flauta=lambda m,d:viento(m,d,[1,.22,.07,.02],.22,.045,.0035)
ocarina=lambda m,d:viento(m,d,[1,.05,.03],.16,.03,.0025)
grave=lambda m,d:viento(m,d,[1,.3,.1,.04],1.3,.05,.0015)
C=[48,55,64,71];Am=[45,52,60,67];F=[41,53,60,69];G=[43,55,62,69];Em=[40,52,59,67];Dm=[50,57,65,72]
for i,c in enumerate([C,Am,F,G, C,Em,F,G, Am,Em,F,C, Dm,F,G,C]):
    for m,p,g in zip(c,(.5,.3,.7,.45),(.05,.05,.038,.026)): add(grave(m,4.1*b),i*4*b-.4,p,g)
def eco(x,t,p,g):
    add(x,t,p,g)
    for k in range(1,5): add(x,t+.41*k,.5+(.32 if k%2 else -.32),g*.34*.58**(k-1))
# (compás en tiempos, nota, duración): frases cortas y mucho silencio
for q,m,d in [(1,76,2.6),(4,79,1.7),(6,76,1.6),(8,72,3.2),(17,79,1.8),(19,76,.9),(20,74,3),(24,72,1.6),(26,74,3.2),
              (33,76,1.6),(35,79,.9),(36,79,2.6),(40,77,1.7),(42,76,1.5),(44,72,3),(49,74,1.7),(51,77,.9),(52,76,2.6),(56,74,2.7),(60,72,3)]:
    eco(flauta(m,d*b),q*b+rng.uniform(0,.04),.4,.085)
for q,m,d in [(12.5,83,1),(14,79,1.6),(29,81,.9),(30,79,1.8),(46,79,1.6),(47.8,83,.9),(62.5,84,1.3)]:
    eco(ocarina(m,d*b),q*b,.68,.034)
for ch,s in((L,1),(R,2)):               # olas lentas, periódicas
    X=np.fft.rfft(np.random.default_rng(s).normal(size=N)); q=np.fft.rfftfreq(N,1/SR); X*=(q>110)/(1+(q/380)**2); x=np.fft.irfft(X,N); x/=x.std()
    t=np.arange(N)/N; ch+=x*(.3+.7*(.5-.5*np.cos(2*np.pi*(6*t+.05*s)))**1.6)*.014
st=np.stack([L,R],1); st*=.6/abs(st).max(); H=SR//2
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR)
w.writeframes((np.concatenate([st[-H:],st,st[:H]])*32767).astype('<i2').tobytes()); w.close()
P=np.abs(np.fft.rfft(st.sum(1)))**2; q=np.fft.rfftfreq(N,1/SR)
print('dur',N/SR,'rms',np.sqrt((st**2).mean()).round(3),'por cuarto',[round(float(np.sqrt((x**2).mean())),3) for x in np.array_split(st,4)],'cierre',abs(st[0]-st[-1]).max().round(4),'energía <200/200-1k/1k-4k/>4k',[round(float(P[(q>=a)&(q<z)].sum()/P.sum()),4) for a,z in((0,200),(200,1000),(1000,4000),(4000,22050))])
