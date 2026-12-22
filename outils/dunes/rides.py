import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates as mc,gaussian_filter as gf
n=1024;rng=np.random.default_rng(4)
f=np.fft.fftfreq(n)*n;kx,ky=np.meshgrid(f,f);k=np.hypot(kx,ky)+1e-9;k0=34
ang=np.arctan2(np.abs(ky),np.abs(kx))
F=np.exp(-((k-k0)/8.0)**2)*np.exp(-(ang/.55)**2)
u=rng.normal(size=(n,n))
for i in range(9):
    u=np.real(np.fft.ifft2(np.fft.fft2(u)*F));u/=u.std();u=np.tanh(1.2*u)
F2=np.exp(-(k/110)**2);h=np.real(np.fft.ifft2(np.fft.fft2(u)*F2));h/=np.abs(h).max()
X,Y=np.meshgrid(np.arange(n),np.arange(n));w=gf(rng.normal(size=(n,n)),60,mode='wrap');w=w/w.std()*9
h=mc(h,[Y,X-5.0*h+w],order=3,mode='wrap')
amp=gf(rng.normal(size=(n,n)),70,mode='wrap');h=h*np.clip(.85+.3*amp/amp.std(),.3,1.3)
gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/2
s=.5;print(np.percentile(np.abs(gx),[50,95,99.9]))
im=np.stack([127.5+127*np.clip(gx/s,-1,1),127.5+127*np.clip(gy/s,-1,1),127.5+127*np.clip(h/1.2,-1,1)],-1).astype('uint8');Image.fromarray(im).save('../../mer-des-harpes/rides.png')

