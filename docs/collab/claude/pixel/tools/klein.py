# 两段式：python klein.py jobs.json  -> k/<name>.png
import torch,json,sys,gc,time,os
from PIL import Image
torch.set_num_threads(4); M='models/k4'; J=[j for j in json.load(open(sys.argv[1])) if not os.path.exists(f"k/{j['name']}.png")]; t=time.time()
from diffusers import Flux2KleinPipeline
from transformers import AutoModelForCausalLM,AutoTokenizer,AutoConfig
E={}
if os.path.exists('k/emb.pt'): E=torch.load('k/emb.pt')
need=[j['p'] for j in J if j['p'] not in E]
if need:
    from transformers import Qwen3ForCausalLM
    te=Qwen3ForCausalLM.from_pretrained(M+'/text_encoder',torch_dtype=torch.bfloat16).eval(); te.model.layers=te.model.layers[:28]; te.lm_head=torch.nn.Identity(); gc.collect()
    p=Flux2KleinPipeline.from_pretrained(M,transformer=None,vae=None,text_encoder=te,torch_dtype=torch.bfloat16)
    with torch.no_grad():
        for q in need: E[q]=p.encode_prompt(prompt=q,device='cpu',max_sequence_length=512)[0]
    torch.save(E,'k/emb.pt'); del p,te; gc.collect(); print('enc',len(need),round(time.time()-t),flush=True)
p=Flux2KleinPipeline.from_pretrained(M,text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16); p.vae.to(torch.float32); p.set_progress_bar_config(disable=True)
lora=os.environ.get('LORA'); 
if lora: p.load_lora_weights('models/pxl',weight_name='pytorch_lora_weights.safetensors'); p.fuse_lora(lora_scale=float(lora)); print('lora',lora)
od,oe=p.vae.decode,p.vae.encode; p.vae.decode=lambda z,**k:od(z.float(),**k); p.vae.encode=lambda z,**k:oe(z.float(),**k)
for m in (p.transformer,):
    for q in m.parameters(): q.data=q.data.clone()
gc.collect(); print('load',round(time.time()-t),flush=True)
for j in J:
    t=time.time(); ref=[Image.open(r).convert('RGB') for r in j.get('ref',[])] or None
    cb=lambda pp,i,ts,k:(print(' ',j['name'],i+1,round(time.time()-t),flush=True),k)[1]
    with torch.no_grad(): im=p(image=ref,prompt_embeds=E[j['p']],width=j['w'],height=j['h'],num_inference_steps=j.get('steps',4),guidance_scale=1.0,generator=torch.Generator().manual_seed(j.get('seed',1)),callback_on_step_end=cb).images[0]
    im.save(f"k/{j['name']}.png"); print('DONE',j['name'],round(time.time()-t),flush=True)
print('ALLDONE',flush=True)
