import json,sys
Q=", anime key visual, official art, detailed background, cinematic lighting, depth of field, masterpiece, high score, great score, absurdres"
LEA="1girl, solo, mature female, long blonde hair, single braid, braid over shoulder, amber eyes, green beret, white feather on hat, teal cloak, gold brooch, white shirt, brown leather corset vest, belt pouch, brown fingerless gloves"
ELLA="1girl, solo, mature female, copper red hair, high ponytail, teal hair ribbon, amber eyes, brass goggles on head, teal neckerchief, white shirt, rolled up sleeves, brown leather apron, brown gloves, blacksmith"
N="nsfw, revealing clothes, cleavage, child, loli, modern, gun, sketch, monochrome, flat color, simple background, multiple views"
def job(name,p,seed=1,w=832,h=1216,steps=26,**k): json.dump(dict(p=p+", safe"+Q,n=k.pop('n',N),seed=seed,w=w,h=h,steps=steps,**k),open(f'jobs/{name}.json.tmp','w')); import os; os.rename(f'jobs/{name}.json.tmp',f'jobs/{name}.json')
if __name__=='__main__':
    job('a1_lea',LEA+", holding a longsword with golden wing crossguard, looking at viewer, smile, standing on old stone bridge, wind, cloak billowing, medieval fantasy town with red roofs, windmill, wheat field, river, blue sky, cumulonimbus cloud, sunlight, petals",11)
    job('a2_ella',ELLA+", inside blacksmith workshop, hammering a glowing sword on an anvil, sparks, forge fire, warm rim light, open door with daylight, focused, smile",12)
