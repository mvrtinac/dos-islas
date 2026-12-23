import numpy as np,wave,sys
SR=44100; BPM=75; b=60/BPM; bars=16; N=int(round(bars*4*b*SR)); L=np.zeros(N);R=np.zeros(N); rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def add(x,t,pan,g):
    i=(int(t*SR)+np.arange(len(x)))%N   # la cola da la vuelta: loop sin corte
    np.add.at(L,i,x*g*np.cos(pan*np.pi/2)); np.add.at(R,i,x*g*np.sin(pan*np.pi/2))
def uke(m,d=1.9):
    p=int(round(SR/f(m)-.5)); n=int(d*SR); buf=rng.uniform(-1,1,p)
    for _ in range(4): buf=(buf+np.roll(buf,1))/2
    buf-=buf.mean(); buf/=abs(buf).max(); out=np.empty(n)
    for k in range(0,n,p):
        e=min(p,n-k); out[k:k+e]=buf[:e]; buf=.996*(.5*buf+.5*np.roll(buf,1))
    return out*np.minimum(1,np.arange(n)/90)*np.linspace(1,0,n)**.6
def caja(m,d=2.6):
    t=np.arange(int(d*SR))/SR; w=2*np.pi*f(m)*t
    return (np.sin(w)*np.exp(-2.2*t)+.28*np.sin(2*w)*np.exp(-4*t)+.12*np.sin(4.01*w)*np.exp(-9*t))*np.minimum(1,t/.004)
def pad(m,d):
    t=np.arange(int(d*SR))/SR; e=np.sin(np.pi*np.clip(t/d,0,1))**.8
    return (np.sin(2*np.pi*f(m)*t)+.5*np.sin(2*np.pi*f(m)*1.003*t))*e
C=[60,64,67,71];Am=[57,64,67,72];F=[53,60,64,69];G=[55,62,67,71];Em=[52,59,67,71];Dm=[50,62,65,69]
prog=[C,Am,F,G, C,Em,F,G, Am,Em,F,C, Dm,G,F,G]
pat=[(0,0),(.5,2),(1,1),(1.5,3),(2,0),(2.5,2),(3,3),(3.5,1)]
for i,c in enumerate(prog):
    for q,k in pat: add(uke(c[k]),(i*4+q)*b+rng.uniform(0,.012),.38,.20*rng.uniform(.8,1))
    for m in c[:3]: add(pad(m,4*b*1.25),i*4*b,.5,.022)
mel=[(0,79,0),(1,76,1),(2.5,74,0),(4,72,0),(6,76,0),(8,77,0),(9,76,0),(10,72,0),(12,74,0),(14,71,0),
(16,79,0),(17.5,81,0),(18.5,79,0),(20,76,0),(22,74,0),(24,72,0),(25.5,74,0),(26.5,76,0),(28,74,0),
(32,84,0),(33.5,81,0),(35,79,0),(36,76,0),(38,79,0),(40,81,0),(41.5,79,0),(42.5,77,0),(44,76,0),
(48,77,0),(49.5,76,0),(50.5,74,0),(52,71,0),(54,74,0),(56,72,0),(57.5,76,0),(60,74,0)]
for q,m,_ in mel: add(caja(m),q*b,.62,.13); add(caja(m),(q+.75)*b,.3,.03)
# olas: ruido filtrado en frecuencia (periódico, así también cierra)
for ch,s in((L,1),(R,2)):
    X=np.fft.rfft(np.random.default_rng(s).normal(size=N)); fr=np.fft.rfftfreq(N,1/SR); X*=(fr>120)/(1+(fr/420)**2); x=np.fft.irfft(X,N); x/=x.std()
    t=np.arange(N)/N; ch+=x*(.35+.65*(.5-.5*np.cos(2*np.pi*(6*t+.06*s)))**1.6)*.016
H=SR//2
m=max(abs(L).max(),abs(R).max()); st=np.stack([L,R],1)/m*.7
w=wave.open('mar.wav','wb'); w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.concatenate([st[-H:],st,st[:H]])*32767).astype('<i2').tobytes());w.close()
print('dur',N/SR,'rms',np.sqrt((st**2).mean()),'salto en el cierre',abs(st[0]-st[-1]).max(),'salto típico',np.abs(np.diff(st,axis=0)).max())
for i in range(0,16,4): s=st[i*N//16:(i+4)*N//16]; print('tramo',i,round(float(np.sqrt((s**2).mean())),3))
