"""Train on the original landmark sequences in the two WLASL100 skeleton archives."""
import io,json,sys,zipfile
import cv2,numpy as np,torch
from torch import nn

torch.set_num_threads(2)
torch.manual_seed(12)
samples={}
def read(path):
    data=[]
    with zipfile.ZipFile(path) as z:
        for name in sorted(z.namelist()):
            if not name.endswith('.npy') or 'aug' in name: continue
            label=name.split('/')[-2]
            p=np.load(io.BytesIO(z.read(name)))[:,:,:2].copy()
            valid=(p[:,33,0]!=0)|(p[:,54,0]!=0)
            if valid.sum()<3: continue
            p=p[valid]
            quality=np.count_nonzero(p[:,[33,54],0])/len(p)+min(len(p),40)/80
            if quality>samples.get(label,(0,))[0]:
                samples[label]=(quality,(p[np.linspace(0,len(p)-1,24).astype(int)][:,[0,7,8,11,12,13,14,15,16,*range(33,75)]]*1000).round().astype(int).tolist())
            center=p[:,11:13].mean(1,keepdims=True)
            scale=np.maximum(.08,p[:,11:12,0:1]-p[:,12:13,0:1])
            parts=[(p[:,[0,13,14,15,16]]-center)/scale]
            for i in [33,54]:
                hand=p[:,i:i+21]
                rel=hand-hand[:,:1]
                size=np.maximum(.02,np.linalg.norm(rel,axis=2).max(1)[:,None,None])
                parts.extend([np.where(hand[:,:1,0:1]!=0,(hand[:,:1]-center)/scale,0),rel/size])
            x=np.concatenate(parts,1).clip(-2,2).reshape(len(p),98)
            data.append((label,cv2.resize(x,(98,16)),name.split('/')[-1]))
    return data

train=read(sys.argv[1])
words=sorted(samples)
assert len(words)==100,len(words)
json.dump([samples[w][1] for w in words],open('public/examples.json','w'),separators=(',',':'))
json.dump(words,open('public/words.json','w'))
ids={i for _,_,i in train}
val=[row for row in read(sys.argv[2]) if row[2] not in ids]
def tensors(rows):
    return torch.tensor(np.stack([x for _,x,_ in rows]),dtype=torch.float32),torch.tensor([words.index(w) for w,_,_ in rows])
x,y=tensors(train)
a,b=tensors(val)
print(x.shape,a.shape)
gru=nn.GRU(98,128,batch_first=True)
head=nn.Linear(128,100)
opt=torch.optim.AdamW([*gru.parameters(),*head.parameters()],lr=.004)
best=-1
for epoch in range(100):
    for i in torch.randperm(len(x)).split(64):
        u=x[i]
        t=torch.arange(16)[None,:]
        t=(t+torch.randint(-2,3,(len(i),1))+torch.randint(-1,2,(len(i),16))).clamp(0,15).sort().values
        u=u[torch.arange(len(i))[:,None],t]
        u=u*(1+.09*torch.randn(len(i),1,1))+.035*torch.randn_like(u)
        h=gru(u)[0].mean(1)
        loss=nn.functional.cross_entropy(head(nn.functional.dropout(h,.25)),y[i])
        opt.zero_grad()
        loss.backward()
        opt.step()
    with torch.no_grad():
        scores=head(gru(a)[0].mean(1))
        hits=(scores.argmax(1)==b).sum().item()
        if hits>best:
            best=hits
            print(epoch,hits,len(b),(scores.topk(3).indices==b[:,None]).any(1).sum().item())
            with open('public/model.bin','wb') as f:
                for p in [*gru.parameters(),*head.parameters()]: p.numpy().tofile(f)
            json.dump([a[0].tolist(),scores[0].tolist()],open('/tmp/parity.json','w'))
