# 队列式出图：jobs/*.json -> out/*.png。模型只加载一次。
import torch,json,glob,os,time,gc
from PIL import Image
from diffusers import StableDiffusionXLPipeline,StableDiffusionXLImg2ImgPipeline,EulerAncestralDiscreteScheduler
torch.set_num_threads(4); t=time.time()
p=StableDiffusionXLPipeline.from_single_file('models/am/animagine-xl-4.0-opt.safetensors',config='models/am',torch_dtype=torch.bfloat16)
p.scheduler=EulerAncestralDiscreteScheduler.from_config(p.scheduler.config)
p.unet.to(memory_format=torch.channels_last); p.vae.to(torch.float32); p.vae.enable_tiling(); p.set_progress_bar_config(disable=True)
i2i=StableDiffusionXLImg2ImgPipeline(**p.components); i2i.set_progress_bar_config(disable=True)
NEG="lowres, bad anatomy, bad hands, text, error, missing finger, extra digits, fewer digits, cropped, worst quality, low quality, low score, bad score, average score, signature, watermark, username, blurry"
print('loaded',round(time.time()-t),flush=True)
def dec(lat):
    with torch.no_grad(): x=p.vae.decode((lat.float()/p.vae.config.scaling_factor)).sample
    return p.image_processor.postprocess(x,output_type='pil')[0]
def chunks(tok,text):
    out=[];cur=[]
    for part in [x.strip() for x in text.split(',') if x.strip()]:
        ids=tok(part+',',add_special_tokens=False).input_ids
        if len(cur)+len(ids)>75: out.append(cur);cur=[]
        cur+=ids[:75]
    out.append(cur); return out
@torch.no_grad()
def enc(text,n=None):
    es=[]
    for tok,te in ((p.tokenizer,p.text_encoder),(p.tokenizer_2,p.text_encoder_2)):
        cs=chunks(tok,text); 
        while n and len(cs)<n: cs.append([])
        hs=[]
        for k,c in enumerate(cs):
            ids=[49406]+c+[49407]+[49407 if tok is p.tokenizer else 0]*(75-len(c))
            o=te(torch.tensor([ids]),output_hidden_states=True); hs.append(o.hidden_states[-2])
            if k==0: pooled=o[0]
        es.append(torch.cat(hs,1))
    m=min(e.shape[1] for e in es); return torch.cat([e[:,:m] for e in es],-1),pooled
def pair(a,b):
    n=max(len(chunks(t,x)) for t in (p.tokenizer,p.tokenizer_2) for x in (a,b))
    pe,pp=enc(a,n);ne,np_=enc(b,n); return dict(prompt_embeds=pe,pooled_prompt_embeds=pp,negative_prompt_embeds=ne,negative_pooled_prompt_embeds=np_)
while not os.path.exists('STOP'):
    js=sorted(glob.glob('jobs/*.json'))
    if not js: time.sleep(.5); continue
    f=js[0]; j=json.load(open(f)); n=os.path.basename(f)[:-5]; t=time.time()
    try:
        cb=lambda pp,i,ts,kw:(print(n,'step',i+1,round(time.time()-t),flush=True) if i%4==0 else None,kw)[1]
        kw=dict(**pair(j['p'],NEG+', '+j.get('n','')),guidance_scale=j.get('cfg',5),num_inference_steps=j.get('steps',26),generator=torch.Generator().manual_seed(j.get('seed',1)),output_type='latent',callback_on_step_end=cb)
        if 'init' in j:
            im=Image.open(j['init']).convert('RGB').resize((j['w'],j['h']),Image.LANCZOS)
            with torch.no_grad(): z=p.vae.encode(p.image_processor.preprocess(im).float()).latent_dist.mean*p.vae.config.scaling_factor
            
            if 'mask' in j:
                import numpy as np
                M=torch.from_numpy(np.array(Image.open(j['mask']).convert('L').resize((j['w']//8,j['h']//8),Image.LANCZOS),dtype='float32')/255)[None,None]
                nz=torch.randn(z.shape,generator=torch.Generator().manual_seed(j['seed']+99)); old=cb
                def cb2(pp,i,ts,k):
                    k=old(pp,i,ts,k); sg=pp.scheduler.sigmas[pp.scheduler.step_index].float(); L=k['latents']; k['latents']=(M*L.float()+(1-M)*(z.float()+sg*nz)).to(L.dtype); return k
                kw['callback_on_step_end']=cb2
            lat=i2i(image=z.to(torch.bfloat16),strength=j['str'],**kw).images
        else: lat=p(width=j['w'],height=j['h'],**kw).images
        dec(lat).save(f'out/{n}.png'); print('DONE',n,round(time.time()-t),flush=True)
    except Exception as e: import traceback; traceback.print_exc()
    os.remove(f); gc.collect()
